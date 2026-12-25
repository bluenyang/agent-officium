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
