"""Read the SysML models through the pinned toolkit's JSON export."""

import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / "docs/sysml"
TOOL = ROOT / ".loctx/bin/sysmlv2"
LIBRARY = ROOT / ".loctx/sysml-library/current"


def run_tool(command, directory, *arguments):
    files = sorted(Path(directory).rglob("*.sysml"))
    result = subprocess.run(
        [TOOL, command, *files, "--lib", f"{LIBRARY}/", *arguments],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise RuntimeError(result.stderr)
    return result.stdout


class Model:
    def __init__(self, directory=MODELS):
        exported = json.loads(run_tool("convert", directory, "--to", "compact-json"))
        self.elements = {element["@id"]: element for element in exported}

    def of_type(self, kind):
        return [element for element in self.elements.values() if element["@type"] == kind]

    def get(self, reference):
        return self.elements.get(reference["@id"]) if reference else None

    def owned(self, element, kind=None):
        """Yield all elements below element, optionally of one type."""
        for key in ("ownedRelationship", "ownedRelatedElement"):
            for reference in element.get(key) or []:
                child = self.elements[reference["@id"]]
                if kind is None or child["@type"] == kind:
                    yield child
                yield from self.owned(child, kind)

    def direct(self, element, kind):
        """Return members owned directly by element."""
        members = []
        for reference in element.get("ownedRelationship") or []:
            relation = self.elements[reference["@id"]]
            for member in relation.get("ownedRelatedElement") or []:
                member = self.elements[member["@id"]]
                if member["@type"] == kind:
                    members.append(member)
        return members

    def documentation(self, element):
        return " ".join(" ".join(doc["body"].split()) for doc in self.direct(element, "Documentation"))

    def subsetted(self, element):
        """Return the feature that element refers to directly."""
        for reference in element.get("ownedRelationship") or []:
            relation = self.elements[reference["@id"]]
            if relation["@type"] == "ReferenceSubsetting":
                return self.get(relation["referencedFeature"])
        return None
