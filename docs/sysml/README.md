# System models

These textual SysML v2 models define the planned mail system. They trace [acceptance cases](../REQUIREMENTS.md) to requirements and responsible parts. They describe the design. The mail features are not implemented yet.

Read the files in this order.

| File | Content |
| --- | --- |
| [requirements.sysml](requirements.sysml) | Requirements with permanent identifiers |
| [structure.sysml](structure.sysml) | Parts, ports, connections and the part responsible for each requirement |
| [messages.sysml](messages.sysml) | Mail and request data, collection, evaluation and sending |
| [states.sysml](states.sysml) | Request, task and delivery status |
| [verification.sysml](verification.sysml) | Acceptance cases AT-01 to AT-12 and model cases MV |

Parts are logical responsibilities, not separate processes. The models leave out HTTP paths, database tables and MCP schemas.

## Checks

Run `bash script/tools.sh` once to install the pinned toolkit and standard library.

| Command | Check |
| --- | --- |
| `bash script/model.sh` | Format and strict validation. Included in `pnpm check`. |
| `python3 -B -m unittest discover -s test/model` | Trace links, mail scenarios and injected faults. Included in `pnpm test`. |
| `python3 -B test/model/trace.py --table` | Print requirements with their parts and cases. |
| `python3 -B test/model/trace.py --record` | Record intended link changes in `test/fixtures/model/links.json`. Review the difference. |
| `bash script/model-pilot.sh` | Validate with the OMG reference implementation. Needs Docker and downloads about 130 MB. Run before merging model changes. |

The toolkit does not execute behavior. [replay.py](../../test/model/replay.py) reads the request transitions from the model and implements the evaluation steps of `messages.sysml` separately. Compare both in review. [Scenarios](../../test/fixtures/model/scenarios/) list mail and the expected result.
