"""Verify the compiled snapshot and switch the user service to it."""

import errno
import http.client
import ipaddress
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time


STAGING = Path(".loctx/staging").resolve()
CURRENT = STAGING / "current"
SERVICE = "agent-officium.service"


def read_address(config):
    settings = {}
    for line in config.read_text().splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        key, _, value = line.partition("=")
        if key not in ("LISTEN_ADDR", "ALLOWED_CIDR") or key in settings:
            raise ValueError(f"Unexpected or duplicate setting in {config}")
        settings[key] = value
    host, _, port = settings.get("LISTEN_ADDR", "").partition(":")
    address = ipaddress.IPv4Address(host)
    network = ipaddress.IPv4Network(settings.get("ALLOWED_CIDR", ""))
    if not network.prefixlen or address.is_unspecified or address not in network:
        raise ValueError("Choose a specific local address inside the allowed subnet")
    if not port.isdecimal() or not 1 <= int(port) <= 65535:
        raise ValueError("Invalid staging port")
    return host, int(port)


def systemctl(*args):
    return subprocess.check_output(
        ["systemctl", "--user", *args, SERVICE], text=True
    ).strip()


def render_unit():
    template = Path(__file__).with_name("stage.service.in").read_text()
    return template.replace("@CURRENT@", str(CURRENT).replace("%", "%%"))


def install_service():
    home = Path(os.environ.get("XDG_CONFIG_HOME", Path.home() / ".config"))
    unit = home / "systemd/user" / SERVICE
    content = render_unit()
    unit.parent.mkdir(parents=True, exist_ok=True)
    if unit.exists():
        if unit.read_text() != content:
            raise RuntimeError(f"Existing unit differs, inspect {unit} before deploying")
    else:
        with unit.open("x") as stream:
            stream.write(content)
    subprocess.run(["systemctl", "--user", "daemon-reload"], check=True)


def check_binding(address, previous):
    with socket.socket() as listener:
        # Ignore TIME_WAIT left by a stopped release. Active listeners still conflict.
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            listener.bind(address)
        except OSError as error:
            if error.errno != errno.EADDRINUSE or previous is None:
                raise
            pid = systemctl("show", "--property=MainPID", "--value")
            if (
                pid == "0"
                or read_address(previous / "stage.env") != address
                or not Path(f"/proc/{pid}/exe").samefile(previous / "officium")
            ):
                raise


def wait_ready(address, sha, process=None):
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        if process is not None and process.poll() is not None:
            raise RuntimeError("Candidate stopped during preflight")
        connection = http.client.HTTPConnection(*address, timeout=1)
        try:
            connection.request("GET", "/readyz")
            response = connection.getresponse()
            if response.status == 200 and json.load(response).get("status") == "ready":
                connection.request("GET", "/api/version")
                version = connection.getresponse()
                if version.status == 200 and json.load(version).get("commit") == sha:
                    return
        except (OSError, http.client.HTTPException):
            pass
        finally:
            connection.close()
        time.sleep(0.3)
    raise TimeoutError(f"Expected a ready server for {sha} at {address}")


def probe(candidate):
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        host, port = listener.getsockname()
    env = dict(os.environ, LISTEN_ADDR=f"{host}:{port}", ALLOWED_CIDR="127.0.0.1/32")
    with subprocess.Popen([candidate / "officium"], env=env) as process:
        try:
            wait_ready((host, port), candidate.parent.name, process)
        finally:
            if process.poll() is None:
                process.terminate()


def activate(release):
    pending = STAGING / "pending"
    pending.unlink(missing_ok=True)
    pending.symlink_to(release)
    pending.replace(CURRENT)
    systemctl("restart")
    wait_ready(read_address(release / "stage.env"), release.parent.name)


def persist():
    """Start at boot. A failure here leaves the verified release running."""
    systemctl("enable")
    linger = subprocess.run(
        ["loginctl", "show-user", str(os.getuid()), "--property=Linger", "--value"],
        capture_output=True,
        text=True,
    )
    if linger.returncode != 0:
        print("Could not check whether staging persists after logout", file=sys.stderr)
    elif linger.stdout.strip() != "yes":
        print("Lingering is off, staging stops when you log out", file=sys.stderr)


def deploy(binary):
    previous = CURRENT.resolve(strict=True) if CURRENT.is_symlink() else None
    candidate = Path(tempfile.mkdtemp(prefix="release.", dir=binary.parents[2]))
    try:
        shutil.copy2(binary, candidate / "officium")
        config = candidate / "stage.env"
        shutil.copyfile(STAGING / "stage.env", config)
        address = read_address(config)
        check_binding(address, previous)
        probe(candidate)
        install_service()
        try:
            activate(candidate)
        except (Exception, KeyboardInterrupt):
            if previous is not None:
                print("Restoring previous release", file=sys.stderr)
                activate(previous)
            else:
                systemctl("stop")
                CURRENT.unlink(missing_ok=True)
            raise
    finally:
        if CURRENT.resolve() != candidate.resolve():
            shutil.rmtree(candidate)
    print(f"Serving {candidate.parent.name} on http://{address[0]}:{address[1]}")
    persist()


if __name__ == "__main__":
    try:
        deploy(Path(sys.argv[1]).resolve())
    except (ValueError, RuntimeError, OSError, subprocess.CalledProcessError) as error:
        sys.exit(f"Staging failed: {error}")
