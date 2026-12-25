"""Exercise the staging switch in a temporary directory without a user service."""

from pathlib import Path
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


if __name__ == "__main__":
    unittest.main()
