"""Check that requirements, responsible parts and verification cases are fully linked."""

import json
from pathlib import Path
import re
import sys

from model_json import MODELS, ROOT, Model

IDENTIFIER = re.compile(r"(ACC|CAP|PRO|TSK|DLV)-\d\d")
CASE = re.compile(r"(AT|MV)-\d\d")
TRIALS = {"AT-11", "AT-12"}
# Several parts or cases may cover one requirement, so the recorded links reveal a single missing one.
LINKS = ROOT / "test/fixtures/model/links.json"


def acceptance_table():
    text = (ROOT / "docs/REQUIREMENTS.md").read_text()
    return dict(re.findall(r"^\| (AT-\d\d) \| (.+?) \|$", text, re.M))


def read_links(rows):
    return {identifier: sorted(row["parts"]) + sorted(row["cases"]) for identifier, row in sorted(rows.items())}


def trace(directory=MODELS, scenarios=ROOT / "test/fixtures/model/scenarios"):
    """Return requirement rows and a list of problems."""
    model = Model(directory)
    problems = []
    rows = {}
    identifiers = {}
    for element in model.of_type("RequirementUsage"):
        identifier = element.get("declaredShortName")
        if not element.get("declaredName"):
            continue  # Unnamed usages are references inside objectives.
        name = element["declaredName"]
        if not identifier or not IDENTIFIER.fullmatch(identifier):
            problems.append(f"{name} has no valid identifier")
            continue
        if identifier in rows:
            problems.append(f"{identifier} is used more than once")
        text = model.documentation(element)
        if not text:
            problems.append(f"{identifier} has no description")
        rows[identifier] = {"text": text, "parts": [], "cases": []}
        identifiers[element["@id"]] = identifier

    for element in model.of_type("SatisfyRequirementUsage"):
        target = model.subsetted(element)
        identifier = identifiers.get(target["@id"]) if target else None
        path = [model.get(link["chainingFeature"]) for link in model.owned(element, "FeatureChaining")]
        if identifier is None or not path:
            problems.append("A satisfy link has no requirement or part")
            continue
        rows[identifier]["parts"].append(path[-1]["declaredName"])

    cases = {}
    for element in model.of_type("VerificationCaseUsage"):
        identifier = element.get("declaredShortName") or ""
        if not CASE.fullmatch(identifier):
            problems.append(f"{element.get('declaredName')} has no valid case identifier")
            continue
        if identifier in cases:
            problems.append(f"{identifier} is defined more than once")
        kinds = [model.get(typing["type"])["declaredName"] for typing in model.owned(element, "FeatureTyping")]
        cases[identifier] = {"text": model.documentation(element), "kind": kinds[0] if kinds else None}
        linked = set()
        for membership in model.owned(element, "RequirementVerificationMembership"):
            for reference in membership["ownedRelatedElement"]:
                target = model.subsetted(model.get(reference))
                requirement = identifiers.get(target["@id"]) if target else None
                if requirement is None:
                    problems.append(f"{identifier} verifies something that is not a requirement")
                    continue
                rows[requirement]["cases"].append(identifier)
                linked.add(requirement)
        if not linked:
            problems.append(f"{identifier} verifies no requirement")

    for identifier, row in rows.items():
        if not row["parts"]:
            problems.append(f"{identifier} has no responsible part")
        if not row["cases"]:
            problems.append(f"{identifier} has no verification case")

    links = read_links(rows)
    recorded = json.loads(LINKS.read_text())
    for identifier in sorted(recorded.keys() | links.keys()):
        before, after = set(recorded.get(identifier, [])), set(links.get(identifier, []))
        problems += [f"{identifier} lost its link to {name}" for name in sorted(before - after)]
        problems += [f"{identifier} has an unrecorded link to {name}" for name in sorted(after - before)]

    expected = acceptance_table()
    if len(expected) != 12:
        problems.append("docs/REQUIREMENTS.md does not list 12 acceptance cases")
    for identifier in sorted(expected.keys() | {case for case in cases if case.startswith("AT-")}):
        if identifier not in cases:
            problems.append(f"{identifier} is missing from the model")
        elif cases[identifier]["text"] != expected.get(identifier):
            problems.append(f"{identifier} differs from docs/REQUIREMENTS.md")
        elif cases[identifier]["kind"] != ("AuthorizedTrial" if identifier in TRIALS else "AutomatedCase"):
            problems.append(f"{identifier} has the wrong kind of verification")

    for path in sorted(Path(scenarios).glob("*.json")):
        for identifier in json.loads(path.read_text())["requirements"]:
            if identifier not in rows:
                problems.append(f"{path.name} refers to unknown requirement {identifier}")
    return rows, problems


def main():
    rows, problems = trace()
    if sys.argv[1:] == ["--table"]:
        print("| Requirement | Condition | Responsible | Verified by |\n| --- | --- | --- | --- |")
        for identifier, row in sorted(rows.items()):
            print(f"| {identifier} | {row['text']} | {', '.join(row['parts'])} | {', '.join(row['cases'])} |")
    if sys.argv[1:] == ["--record"]:
        LINKS.write_text(json.dumps(read_links(rows), indent=2) + "\n")
        print("Recorded links. Review the difference.")
        return
    for problem in problems:
        print(problem, file=sys.stderr)
    if problems:
        sys.exit(1)
    print(f"Traced {len(rows)} requirements.", file=sys.stderr)


if __name__ == "__main__":
    main()
