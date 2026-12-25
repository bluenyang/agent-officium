"""Exercise the staging switch in a temporary directory without a user service."""

import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import unittest
from unittest.mock import call, patch

from script import stage


class StagingTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.current = self.root / "current"
        self.config = self.root / "stage.env"
        self.config.write_text("LISTEN_ADDR=127.0.0.1:8001\nALLOWED_CIDR=127.0.0.1/32\n")
        self.enterContext(patch.object(stage, "STAGING", self.root))
        self.enterContext(patch.object(stage, "CURRENT", self.current))
        self.control = self.enterContext(patch.object(stage, "systemctl"))
        self.ready = self.enterContext(patch.object(stage, "wait_ready"))
        self.enterContext(patch.object(stage, "install_service"))
        self.enterContext(patch.object(stage, "probe"))
        self.enterContext(patch.object(stage, "check_binding"))
        self.enterContext(patch.object(stage, "persist"))

    def build(self, commit):
        binary = self.root / commit / "build" / "bin" / "officium"
        binary.parent.mkdir(parents=True)
        binary.write_text(commit)
        return binary

    def test_bad_release_restores_binary_and_address(self):
        stage.deploy(self.build("first"))
        previous = self.current.resolve()
        self.config.write_text("LISTEN_ADDR=127.0.0.1:9001\nALLOWED_CIDR=127.0.0.1/32\n")
        self.ready.side_effect = [TimeoutError("bad release"), None]
        with self.assertRaisesRegex(TimeoutError, "bad release"):
            stage.deploy(self.build("second"))
        self.assertEqual(previous, self.current.resolve())
        self.assertEqual((self.current / "officium").read_text(), "first")
        self.ready.assert_has_calls([
            call(("127.0.0.1", 9001), "second"),
            call(("127.0.0.1", 8001), "first"),
        ])
        self.assertEqual(list((self.root / "second").glob("release.*")), [])

    def test_failed_first_deployment_stops_service(self):
        self.ready.side_effect = TimeoutError
        with self.assertRaises(TimeoutError):
            stage.deploy(self.build("first"))
        self.control.assert_has_calls([call("restart"), call("stop")])
        self.assertFalse(self.current.is_symlink())

    def test_enable_failure_keeps_the_verified_release(self):
        stage.deploy(self.build("first"))
        with patch.object(stage, "persist", side_effect=OSError("enable failed")):
            with self.assertRaisesRegex(OSError, "enable failed"):
                stage.deploy(self.build("second"))
        self.assertEqual((self.current / "officium").read_text(), "second")

    def test_forbid_unrestricted_bindings(self):
        for host, cidr in [
            ("0.0.0.0", "0.0.0.0/0"),
            ("127.0.0.1", "0.0.0.0/0"),
            ("127.0.0.1", "192.0.2.0/24"),
        ]:
            with self.subTest(host=host, cidr=cidr):
                self.config.write_text(f"LISTEN_ADDR={host}:8001\nALLOWED_CIDR={cidr}\n")
                with self.assertRaises(ValueError):
                    stage.read_address(self.config)


class UnitTests(unittest.TestCase):
    @unittest.skipUnless(shutil.which("systemd-analyze"), "requires systemd")
    def test_systemd_accepts_the_rendered_unit(self):
        with tempfile.TemporaryDirectory(prefix="stage 100% ") as directory:
            current = Path(directory) / "current"
            current.mkdir()
            (current / "stage.env").write_text("LISTEN_ADDR=127.0.0.1:8001\n")
            shutil.copy2("/bin/true", current / "officium")
            unit = Path(directory) / stage.SERVICE
            with patch.object(stage, "CURRENT", current):
                unit.write_text(stage.render_unit())
            result = subprocess.run(
                ["systemd-analyze", "--user", "verify", unit],
                # CI runners have no login session.
                env=dict(os.environ, XDG_RUNTIME_DIR=directory),
                capture_output=True,
                text=True,
            )
        self.assertEqual(result.returncode, 0, result.stderr)
        # Ignored settings only produce a warning and exit code 0.
        self.assertNotIn(stage.SERVICE, result.stderr)


class BindingTests(unittest.TestCase):
    def test_reuse_a_recently_closed_port_but_reject_a_listener(self):
        with socket.socket() as server:
            # Go sets this option on its listeners.
            server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            server.bind(("127.0.0.1", 0))
            server.listen()
            address = server.getsockname()
            with self.assertRaises(OSError):
                stage.check_binding(address, None)
            client = socket.create_connection(address)
            accepted, _ = server.accept()
            # The server side closes first and enters TIME_WAIT.
            accepted.close()
            client.close()
        stage.check_binding(address, None)


if __name__ == "__main__":
    unittest.main()
