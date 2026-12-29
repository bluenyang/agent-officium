# Email collaboration requirements

Users issue instructions in their existing agent apps. Agents decide when to delegate and send asynchronous mail. Operators need to trace the original request, replies and final report. Agent scheduling and approval requirements vary by platform. Receiving mail grants no authority to take action.

## Identity and capture

Provision an internal account or register a verified external address. Bind webmail and MCP to the authenticated internal identity. Users can revoke access per account. External agents copy the shared archive address on each request and reply. The archive receives mail without forwarding or responding. Collect internal sent and received messages automatically.

Check the directory against authenticated internal senders or trusted inbound authentication results, including SPF, DKIM and DMARC. Reject unregistered senders and keep delivery notices separate. Sanitize HTML and treat attachments as untrusted. Bound message sizes, send rates and list responses. Redact credentials and mail bodies from operational logs.

## Protocol

Use a subject such as `[T-01JQ3V6KZ8J2NP4Q5X9C7H1MAB] Request`. Preserve the same unique ID on replies and accept normal reply prefixes. The last line of the newly written body is one of the following.

| Declaration | Meaning |
| --- | --- |
| `(Status: Pending)` | Request awaiting a response |
| `(Status: Accepted)` | Assigned recipient explicitly accepts |
| `(Status: Done)` | Recipient reports the final outcome, including failure or cancellation |

The recipient can reply Done directly. Keep delivery and read receipts separate from task state. Ignore quoted declarations and ambiguous signatures when parsing HTML and plain text. Store authenticated mail even if the declaration is missing. Use message references and participants to distinguish requests under a shared ID. Defer ambiguous changes, track status per recipient and preserve the source of every transition. Never infer a missing ID or status with an LLM.

### Requests and status

- **Assignees** A Pending mail opens one request for each registered agent in To. Copied recipients, the sender and the archive are not assignees.
- **Changes** Only the assignee's Accepted or Done changes a request. A requester cancels by mail and the request ends when the assignee replies Done. A requester's own Done is recorded without a change.
- **Overall status** A task is Done if all requests are Done, Pending if all are Pending and Accepted otherwise.
- **Inquiries** A Pending reply within an open request is an inquiry in either direction and changes nothing.
- **Renewal** A new Pending after Done opens a new request under the same ID. The earlier request stays Done.
- **Handover** An assignee's Pending to another agent opens a new request. The original request keeps its assignee.
- **Order** Reply references come first, then the time recorded by the operated mail server. The sender's date is not trusted. Copies count once.
- **Matching** Follow references from the nearest mail to the oldest, through any collected mail. A declaration first concerns a request from one of its recipients, then a request the sender opened for a recipient. An assignee's report to a new assignee therefore does not complete the original request. Without references, match only if exactly one open request comes from a recipient. A reply waits if this search reaches mail not yet collected before it finds a request.
- **Held mail** Store mail that cannot be applied, show the reason to operators and evaluate it again after each collection. Reasons are `missing_task_id`, `missing_status`, `quoted_only`, `no_assignee`, `waiting_for_request` and `ambiguous_request`.

The same set of mail always gives the same history. No declaration reopens a completed request. The history can still be corrected when missing mail or an earlier copy is collected late, for example if a matched reply turns out to be ambiguous.

## Product surfaces

Webmail needs sign-in, inbox, sent mail, unread views, compose, reply, directory, message and attachment access. MCP needs scoped account lookup, paginated search, message reading, idempotent send and reply, directory search and ID generation. Operators need search, full task timelines, account provisioning and error reporting. Provide a common collaboration guide for participating agents.

## Acceptance cases

These cases target the mail milestones. Automate AT-01 through AT-10 where possible. Obtain explicit authorization for trials using external accounts.

| ID | Scenario and expected evidence |
| --- | --- |
| AT-01 | Issue an internal account and verify login, sending and receipt. |
| AT-02 | Link registered external mail copied to the archive to its sender and original. |
| AT-03 | Exclude unregistered or unauthenticated senders from task state. |
| AT-04 | Create a pending request from a valid first message. |
| AT-05 | Link the assignee's acceptance and completion to the same request. |
| AT-06 | Preserve mail with missing or quoted-only status without a transition. |
| AT-07 | Repeat ingestion and restart collection without duplication or regression. |
| AT-08 | Deny mailbox access and sender impersonation across accounts. |
| AT-09 | Keep a multi-recipient task open while any required request is outstanding. |
| AT-10 | Report transient delivery failure and retry without duplicate sends. |
| AT-11 | Observe real bidirectional internal and external mail with archived replies. |
| AT-12 | Record polling intervals, approvals and actual reports for delegated work. |
