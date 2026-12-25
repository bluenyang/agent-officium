"""Exercise the same binary shipped to staging."""
import json
import os
import socket
import subprocess
import time
import unittest
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


class RuntimeTest(unittest.TestCase):
    def test_embedded_server(self):
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            address = f"127.0.0.1:{sock.getsockname()[1]}"
        env = dict(os.environ, LISTEN_ADDR=address, ALLOWED_CIDR="127.0.0.1/32")
        command = ["bin/officium"]
        server = subprocess.Popen(command, env=env)
        try:
            base = "http://" + address
            for _ in range(100):
                if server.poll() is not None:
                    self.fail("Server exited during startup")
                try:
                    with urlopen(base + "/readyz", timeout=1) as response:
                        self.assertEqual(json.load(response), {"status": "ready"})
                    break
                except URLError:
                    time.sleep(0.05)
            else:
                self.fail("Readiness timeout")
            subprocess.run(command + ["healthcheck"], env=env, check=True)
            self.assertNotEqual(subprocess.run(command, env=env, timeout=5).returncode, 0)
            with urlopen(base + "/", timeout=2) as response:
                self.assertIn(b"Agent Officium", response.read())
            with urlopen(base + "/api/version", timeout=2) as response:
                self.assertEqual(json.load(response), {"version": "dev", "commit": os.environ["COMMIT"]})
            for route in ["/api/missing", "/assets/missing.js"]:
                with self.assertRaises(HTTPError) as error:
                    urlopen(base + route, timeout=2)
                with error.exception as response:
                    self.assertEqual(response.code, 404)
        finally:
            server.terminate()
            server.wait(timeout=12)
        self.assertEqual(server.returncode, 0)
