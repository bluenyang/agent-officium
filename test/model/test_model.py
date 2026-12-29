"""Test that the model checks detect faults, not only that the current models pass."""

import itertools
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

import replay
import trace
from model_json import MODELS, ROOT, run_tool

FAULTS = ROOT / "test/fixtures/model/faults"
STATUSES = (replay.PENDING, replay.ACCEPTED, replay.DONE)


def check_models(directory):
    return subprocess.run(["bash", ROOT / "script/model.sh", directory], capture_output=True, text=True)


class ModelTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name)

    def change(self, file, old, new=""):
        """Copy the models and replace one unique text."""
        copy = self.directory / "models"
        shutil.rmtree(copy, ignore_errors=True)
        shutil.copytree(MODELS, copy)
        text = (copy / file).read_text()
        self.assertEqual(text.count(old), 1, old)
        (copy / file).write_text(text.replace(old, new))
        return copy

    def line(self, file, *parts):
        """Return the only line that contains all parts."""
        lines = (MODELS / file).read_text().splitlines(keepends=True)
        [line] = [line for line in lines if all(part in line for part in parts)]
        return line

    def replay_problems(self, directory):
        lifecycle = replay.read_lifecycle(directory)
        return [
            problem
            for path in sorted(replay.SCENARIOS.glob("*.json"))
            for problem in replay.check_scenario(json.loads(path.read_text()), lifecycle)
        ]


class ToolTest(ModelTest):
    def test_valid_model_passes(self):
        result = check_models(ROOT / "test/fixtures/model/valid")
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_faults_are_rejected(self):
        faults = sorted(FAULTS.iterdir())
        self.assertGreaterEqual(len(faults), 8)
        for fault in faults:
            with self.subTest(fault.name):
                rejected = check_models(fault).returncode != 0
                # Only the reference implementation rejects this one. Remove the exception when the toolkit does.
                self.assertEqual(rejected, fault.name != "verify-target")

    def test_missing_models_are_rejected(self):
        result = check_models(self.directory)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("No SysML models", result.stderr)

    def test_wrong_checksum_stops_installation(self):
        (self.directory / "script").mkdir()
        shutil.copy(ROOT / "script/tools.sh", self.directory / "script")
        stub = self.directory / "stub"
        stub.mkdir()
        (stub / "curl").write_text('#!/bin/sh\nwhile [ "$1" != -o ]; do shift; done\necho altered > "$2"\n')
        (stub / "curl").chmod(0o755)
        environment = dict(os.environ, PATH=f"{stub}:{os.environ['PATH']}")
        result = subprocess.run(
            ["bash", self.directory / "script/tools.sh"], capture_output=True, text=True, env=environment
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("FAILED", result.stdout)
        self.assertEqual(list((self.directory / ".loctx/bin").iterdir()), [])


class TraceTest(ModelTest):
    def assert_problem(self, directory, message):
        _, problems = trace.trace(directory)
        self.assertIn(message, problems)

    def test_models_are_traced(self):
        rows, problems = trace.trace()
        self.assertEqual(problems, [])
        self.assertTrue(rows)

    def test_missing_satisfy_link(self):
        line = self.line("structure.sysml", "satisfy", "ambiguousReply")
        self.assert_problem(self.change("structure.sysml", line), "TSK-12 has no responsible part")

    def test_missing_verify_link(self):
        line = self.line("verification.sysml", "verify", "boundedSendRate")
        self.assert_problem(self.change("verification.sysml", line), "DLV-04 has no verification case")

    def test_missing_shared_responsibility(self):
        line = self.line("structure.sysml", "satisfy sharedIdentity", "mcp")
        self.assert_problem(self.change("structure.sysml", line), "ACC-03 lost its link to mcp")

    def test_missing_acceptance_link(self):
        links = "verify archiveCopy;\n            verify internalCollection;\n            verify externalCollection;"
        directory = self.change("verification.sysml", links, links.replace("verify externalCollection;", ""))
        self.assert_problem(directory, "CAP-02 lost its link to AT-11")

    def test_missing_acceptance_case(self):
        self.assert_problem(self.change("verification.sysml", "<'AT-04'>"), "AT-04 is missing from the model")

    def test_changed_acceptance_case(self):
        directory = self.change("verification.sysml", "Create a pending request", "Create an accepted request")
        self.assert_problem(directory, "AT-04 differs from docs/REQUIREMENTS.md")


class ReplayTest(ModelTest):
    def test_scenarios_pass(self):
        self.assertEqual(self.replay_problems(MODELS), [])

    def test_each_transition_is_required(self):
        for name in ("pendingToAccepted", "pendingToDone", "acceptedToDone"):
            with self.subTest(name):
                line = self.line("states.sysml", f"transition {name} ")
                self.assertTrue(self.replay_problems(self.change("states.sysml", line)))

    def test_done_must_stay_final(self):
        line = self.line("states.sysml", "transition acceptedToDone ")
        reopen = "transition reopen first requestDone accept : AssigneeAccepted then requestAccepted;\n"
        self.assertTrue(self.replay_problems(self.change("states.sysml", line, line + reopen)))

    def test_request_must_start_pending(self):
        old = "then requestPending;\n        state requestPending;"
        directory = self.change("states.sysml", old, old.replace("then requestPending", "then requestAccepted"))
        self.assertTrue(self.replay_problems(directory))

    def test_overall_status_matches_model(self):
        for size in (1, 2, 3):
            for statuses in itertools.combinations_with_replacement(STATUSES, size):
                with self.subTest(statuses):
                    names = ", ".join(f"OfficiumStates::RequestStatus::{status}" for status in statuses)
                    output = run_tool("query", MODELS, f"OfficiumStates::OverallStatus(({names}))")
                    self.assertIn(replay.overall_status(statuses), output)
                    for other in set(STATUSES) - {replay.overall_status(statuses)}:
                        self.assertNotIn(other, output)


if __name__ == "__main__":
    unittest.main()
