"""Replay mail scenarios against the request transitions defined in the model.

The toolkit does not execute behavior, so DeriveHistories and EvaluateMail from
docs/sysml/messages.sysml are implemented here. Review both when changing either.
"""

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


def read_lifecycle(directory=MODELS):
    """Return the initial state and {(source state, trigger): target state} of RequestLifecycle."""
    model = Model(directory)
    [lifecycle] = [e for e in model.of_type("StateDefinition") if e["declaredName"] == "RequestLifecycle"]
    [initial] = [
        model.get(subsetting["referencedFeature"])["declaredName"]
        for succession in model.direct(lifecycle, "SuccessionAsUsage")
        for subsetting in model.owned(succession, "ReferenceSubsetting")
        if model.get(subsetting["referencedFeature"]).get("declaredName")
    ]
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
    return initial, transitions


def overall_status(statuses):
    if all(status == DONE for status in statuses):
        return DONE
    if all(status == PENDING for status in statuses):
        return PENDING
    return ACCEPTED


def merge_copies(collected):
    """Keep the earliest copy of each mail. Its content breaks a tie."""
    merged = {}
    for mail in sorted(collected, key=lambda m: (m["receivedAt"], json.dumps(m, sort_keys=True))):
        merged.setdefault(mail["id"], mail)
    return merged


def first_cycle(waiting, key):
    """Return one circle of references that waits for no mail outside it, in server time order."""

    def reach(start):
        reached, queue = set(), [start]
        for id in queue:
            new = waiting[id] - reached
            reached |= new
            queue.extend(new)
        return reached

    reachable = {id: reach(id) for id in waiting}
    closed = [id for id in waiting if all(id in reachable[other] for other in reachable[id])]
    return sorted(reachable[min(closed, key=key)], key=key)


def order_mail(mails):
    """Place replies after the mail they refer to, then use server time and ID."""

    def key(id):
        return mails[id]["receivedAt"], id

    waiting = {id: {ref for ref in mail.get("repliesTo", []) if ref in mails and ref != id} for id, mail in mails.items()}
    ordered = []
    while waiting:
        ready = [id for id, references in waiting.items() if not references]
        # Forged circular references fall back to server time.
        batch = [min(ready, key=key)] if ready else first_cycle(waiting, key)
        for id in batch:
            del waiting[id]
            ordered.append(mails[id])
        for references in waiting.values():
            references.difference_update(batch)
    return ordered


MISSING = object()


def find_nearest(mail, requests, mails):
    """Follow references breadth-first, nearest mail first, to the first mail linked to given requests.

    Skip other collected mail and continue with its references. Stop at mail that is not collected.
    """
    queue = list(reversed(mail.get("repliesTo", [])))
    visited = {mail["id"]}
    for reference in queue:
        if reference in visited:
            continue
        visited.add(reference)
        found = [request for request in requests if reference in request["linked"]]
        if found:
            return found
        if reference not in mails:
            return MISSING
        queue.extend(reversed(mails[reference].get("repliesTo", [])))
    return []


def evaluate_pending(mail, requests, mails, agents, initial):
    outcomes = set()
    opened = []
    for recipient in dict.fromkeys(mail["to"]):
        if recipient not in agents or recipient in (mail["sender"], ARCHIVE):
            continue
        pair = {mail["sender"], recipient}
        nearest = find_nearest(mail, [r for r in requests if {r["requester"], r["assignee"]} == pair], mails)
        if nearest is MISSING:
            outcomes.add("waiting_for_request")
            continue
        active = [request for request in nearest if request["status"] != DONE]
        if active:
            outcomes.add("inquiry")
            for request in active:
                request["linked"].append(mail["id"])
        else:
            outcomes.add("opened")
            opened.append({
                "openedBy": mail["id"],
                "requester": mail["sender"],
                "assignee": recipient,
                "status": initial,
                "changedBy": [],
                "linked": [mail["id"]],
            })
    requests.extend(opened)
    return sorted(outcomes) or ["no_assignee"]


def match_reply(mail, requests, mails):
    """Return requests assigned to the sender and requests the sender opened that the mail concerns."""
    sender, recipients = mail["sender"], mail["to"]
    reported = [r for r in requests if r["assignee"] == sender and r["requester"] in recipients]
    if not mail.get("repliesTo"):
        own = [r for r in requests if r["requester"] == sender and r["assignee"] in recipients]
        return [r for r in reported if r["status"] != DONE], own
    delegated = [r for r in requests if r["requester"] == sender and r["assignee"] in recipients]
    involved = [r for r in requests if sender in (r["requester"], r["assignee"])]
    for candidates in (reported, delegated, involved):
        nearest = find_nearest(mail, candidates, mails)
        if nearest is MISSING:
            return [], []
        if nearest:
            break
    return [r for r in nearest if r["assignee"] == sender], [r for r in nearest if r["requester"] == sender]


def evaluate_reply(mail, requests, mails, transitions):
    assigned, own = match_reply(mail, requests, mails)
    if len(assigned) > 1:
        return ["ambiguous_request"]
    if not assigned:
        if len(own) == 1:
            own[0]["linked"].append(mail["id"])
        return ["recorded"] if own else ["waiting_for_request"]
    [request] = assigned
    request["linked"].append(mail["id"])
    target = transitions.get((request["status"], TRIGGERS[mail["declaration"]]))
    if target is None:
        return ["recorded"]
    request["status"] = target
    request["changedBy"].append(mail["id"])
    return ["changed"]


def evaluate_mail(mail, tasks, mails, agents, lifecycle):
    initial, transitions = lifecycle
    if not mail.get("taskId"):
        return ["missing_task_id"]
    if not mail.get("declaration"):
        return ["quoted_only" if mail.get("quotedDeclaration") else "missing_status"]
    requests = tasks.setdefault(mail["taskId"], [])
    if mail["declaration"] == "Pending":
        return evaluate_pending(mail, requests, mails, agents, initial)
    return evaluate_reply(mail, requests, mails, transitions)


def evaluate(collected, agents, lifecycle):
    """Derive requests, task status and the outcome of each mail from all collected mail."""
    outcomes = {}
    accepted = []
    for mail in collected:
        if mail.get("deliveryNotice"):
            outcomes[mail["id"]] = ["notice"]  # Takes precedence over a rejected copy.
        elif mail["sender"] in agents and mail.get("authenticated", True):
            accepted.append(mail)
        else:
            outcomes.setdefault(mail["id"], ["rejected"])
    mails = merge_copies(accepted)
    tasks = {}
    for mail in order_mail(mails):
        outcomes[mail["id"]] = evaluate_mail(mail, tasks, mails, agents, lifecycle)
    result = {}
    for task, requests in tasks.items():
        if requests:
            for request in requests:
                del request["linked"]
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


def check_scenario(scenario, lifecycle):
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
            result = evaluate(copies[:count] + list(order[:count]), agents, lifecycle)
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
    lifecycle = read_lifecycle()
    failed = False
    paths = sorted(SCENARIOS.glob("*.json"))
    for path in paths:
        for problem in check_scenario(json.loads(path.read_text()), lifecycle):
            print(f"{path.name}: {problem}", file=sys.stderr)
            failed = True
    if failed or not paths:
        sys.exit("Scenario replay failed")
    print(f"Replayed {len(paths)} scenarios.")


if __name__ == "__main__":
    main()
