"""Replay mail scenarios against the request transitions defined in the model.

The toolkit does not execute behavior, so EvaluateTask and EvaluateMail from
docs/sysml/messages.sysml are implemented here. Review both when changing either.
"""

import heapq
import itertools
import json
from pathlib import Path
import random
import sys

from model_json import MODELS, ROOT, Model

SCENARIOS = ROOT / "test/fixtures/model/scenarios"
ARCHIVE = "archive"
TRIGGERS = {"Accepted": "AssigneeAccepted", "Done": "AssigneeDone"}
PENDING, ACCEPTED, DONE = "requestPending", "requestAccepted", "requestDone"


def read_transitions(directory=MODELS):
    """Return {(source state, trigger): target state} of RequestLifecycle."""
    model = Model(directory)
    [lifecycle] = [e for e in model.of_type("StateDefinition") if e["declaredName"] == "RequestLifecycle"]
    transitions = {}
    for transition in model.direct(lifecycle, "TransitionUsage"):
        relations = [model.elements[r["@id"]] for r in transition["ownedRelationship"]]
        [source] = [model.get(r["memberElement"]) for r in relations if r["@type"] == "Membership"]
        [accept] = model.owned(transition, "AcceptActionUsage")
        [trigger] = [model.get(t["type"]) for t in model.owned(accept, "FeatureTyping")]
        [succession] = model.owned(transition, "SuccessionAsUsage")
        [target] = [model.get(s["referencedFeature"]) for s in model.owned(succession, "ReferenceSubsetting")]
        key = (source["declaredName"], trigger["declaredName"])
        if key in transitions:
            raise ValueError(f"More than one transition for {key}")
        transitions[key] = target["declaredName"]
    return transitions


def overall_status(statuses):
    if all(status == DONE for status in statuses):
        return DONE
    if all(status == PENDING for status in statuses):
        return PENDING
    return ACCEPTED


def merge_copies(collected):
    merged = {}
    for mail in collected:
        known = merged.get(mail["id"])
        if known is None or mail["receivedAt"] < known["receivedAt"]:
            merged[mail["id"]] = mail
    return merged


def order_mail(mails):
    """Place replies after the mail they refer to, then use server time and ID."""
    waiting = {id: {ref for ref in mail.get("repliesTo", []) if ref in mails and ref != id} for id, mail in mails.items()}
    ready = [(mails[id]["receivedAt"], id) for id, refs in waiting.items() if not refs]
    heapq.heapify(ready)
    ordered = []
    while waiting:
        if not ready:  # Forged circular references fall back to server time.
            ready = [min((mails[id]["receivedAt"], id) for id in waiting)]
        _, current = heapq.heappop(ready)
        if current not in waiting:
            continue
        del waiting[current]
        ordered.append(mails[current])
        for id, refs in waiting.items():
            if current in refs:
                refs.remove(current)
                if not refs:
                    heapq.heappush(ready, (mails[id]["receivedAt"], id))
    return ordered


MISSING = object()


def follow_references(mail, requests, known):
    """Return the requests containing the nearest mail replied to.

    Skip known mail outside these requests. Stop at mail that is not collected yet.
    """
    for reference in reversed(mail.get("repliesTo", [])):
        if reference not in known:
            return MISSING
        found = [r for r in requests if reference in r["thread"]]
        if found:
            return found
    return []


def evaluate_pending(mail, requests, known, agents):
    outcomes = set()
    opened = []
    for recipient in dict.fromkeys(mail["to"]):
        if recipient not in agents or recipient in (mail["sender"], ARCHIVE):
            continue
        pair = {mail["sender"], recipient}
        related = follow_references(mail, [r for r in requests if {r["requester"], r["assignee"]} == pair], known)
        if related is MISSING:
            outcomes.add("waiting_for_request")
        elif any(r["status"] != DONE for r in related):
            outcomes.add("inquiry")
            for request in related:
                request["thread"].add(mail["id"])
        else:
            outcomes.add("opened")
            opened.append({
                "openedBy": mail["id"],
                "requester": mail["sender"],
                "assignee": recipient,
                "status": PENDING,
                "changedBy": [],
                "thread": {mail["id"]},
            })
    requests.extend(opened)
    return sorted(outcomes) or ["no_assignee"]


def evaluate_reply(mail, requests, known, transitions):
    assigned = [r for r in requests if r["assignee"] == mail["sender"]]
    created = [r for r in requests if r["requester"] == mail["sender"]]
    if mail.get("repliesTo"):
        matches = follow_references(mail, assigned, known)
        own = follow_references(mail, created, known)
        if matches is MISSING:
            matches = []
        if own is MISSING:
            own = []
    else:
        matches = [r for r in assigned if r["status"] != DONE and r["requester"] in mail["to"]]
        own = [] if assigned else created
    if len(matches) > 1:
        return ["ambiguous_request"]
    if not matches:
        for request in own:
            request["thread"].add(mail["id"])
        return ["recorded"] if own else ["waiting_for_request"]
    [request] = matches
    request["thread"].add(mail["id"])
    target = transitions.get((request["status"], TRIGGERS[mail["declaration"]]))
    if target is None:
        return ["recorded"]
    request["status"] = target
    request["changedBy"].append(mail["id"])
    return ["changed"]


def evaluate_mail(mail, requests, known, agents, transitions):
    declaration = mail.get("declaration")
    if declaration is None:
        return ["quoted_only" if mail.get("quotedDeclaration") else "missing_status"]
    if declaration == "Pending":
        return evaluate_pending(mail, requests, known, agents)
    return evaluate_reply(mail, requests, known, transitions)


def evaluate(collected, agents, transitions):
    """Derive requests, task status and the outcome of each mail."""
    outcomes = {}
    tasks = {}
    for id, mail in merge_copies(collected).items():
        if mail.get("deliveryNotice"):
            outcomes[id] = ["notice"]
        elif mail["sender"] not in agents or not mail.get("authenticated", True):
            outcomes[id] = ["rejected"]
        elif not mail.get("taskId"):
            outcomes[id] = ["missing_task_id"]
        else:
            tasks.setdefault(mail["taskId"], {})[id] = mail
    result = {}
    for task, mails in tasks.items():
        requests = []
        for mail in order_mail(mails):
            outcomes[mail["id"]] = evaluate_mail(mail, requests, mails, agents, transitions)
        if requests:
            for request in requests:
                del request["thread"]
            requests.sort(key=lambda r: (r["openedBy"], r["assignee"]))
            result[task] = {"status": overall_status([r["status"] for r in requests]), "requests": requests}
    return {"tasks": result, "outcomes": outcomes}


def done_requests(result):
    return {
        (task, r["openedBy"], r["assignee"])
        for task, value in result["tasks"].items()
        for r in value["requests"]
        if r["status"] == DONE
    }


def collection_orders(mails):
    if len(mails) <= 6:
        yield from itertools.permutations(mails)
        return
    generator = random.Random(20261229)
    for _ in range(100):
        yield generator.sample(mails, len(mails))


def check_scenario(scenario, transitions):
    """Return problems found while collecting the mail in different orders."""
    agents = set(scenario["agents"])
    expected = scenario["expected"]
    problems = []
    reopened = False
    for order in collection_orders(scenario["mail"]):
        # Each mail arrives twice, for example from the sent folder and the archive.
        copies = [dict(mail, receivedAt=mail["receivedAt"] + 1000) for mail in order]
        done = set()
        for count in range(1, len(order) + 1):
            result = evaluate(copies[:count] + list(order[:count]), agents, transitions)
            reopened = reopened or not done <= done_requests(result)
            done = done_requests(result)
        if result != expected:
            names = [mail["id"] for mail in order]
            problems.append(f"order {names} gives {json.dumps(result, sort_keys=True)}")
            break
    if reopened != scenario.get("lateRequestCorrectsMatch", False):
        problems.append(f"completed request changed after late collection is {reopened}")
    return problems


def main():
    transitions = read_transitions()
    failed = False
    paths = sorted(SCENARIOS.glob("*.json"))
    for path in paths:
        for problem in check_scenario(json.loads(Path(path).read_text()), transitions):
            print(f"{path.name}: {problem}", file=sys.stderr)
            failed = True
    if failed or not paths:
        sys.exit("Scenario replay failed")
    print(f"Replayed {len(paths)} scenarios.")


if __name__ == "__main__":
    main()
