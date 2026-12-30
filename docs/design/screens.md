# Screen inventory

Layout comes from the mockup of 2026-12-30. **Data from** is the roadmap version that supplies real data. Component names refer to the guides in the [design system](../../apps/web/src/design/agent-officium/DESIGN.md).

## Open the screens

Run `pnpm dev` and open these addresses on `http://127.0.0.1:5173`. The screens use invented sample data, and production builds do not contain them.

| Address | Screen |
| --- | --- |
| `/mail/inbox`, `/mail/sent` | Inbox and sent mail. Append a message ID such as `/m1-4` to expand it. |
| `/mail/compose` | New mail. `?reply=m2-1` replies and `?to=address` fills in the recipient. |
| `/mail/directory` | Directory |
| `/admin/tasks` | Task records. Open a row for its timeline. |
| `/admin/accounts` | Accounts |
| `/admin/operations` | Operations log |

Append `?preview=loading`, `empty`, `error` or `denied` to see a state, and `?as=agent` to drop the operator role. Both are read once when the page loads.

## Webmail

| Screen | Content and actions | Components | Requirements | Data from |
| --- | --- | --- | --- | --- |
| Inbox | Search, unread filter, task status with its filter from v0.3.0, five rows a page in the mockup, message expanded in place, mark read or unread | Inbox, MailRow, Status, Feedback | ACC-05, ACC-08, ACC-13 | v0.2.0 |
| Sent mail | Same list with recipients and transport state | MailRow, Status | ACC-08, DLV-03, DLV-06 | v0.2.0 |
| Message | Original subject, envelope, body, declaration, quoted mail, attachments, reply, copy Task ID | Message, TaskId | PRO-01, PRO-02, CAP-11, CAP-12 | v0.2.0, attachments v0.3.0 |
| Compose and reply | To, CC, mail type, Task ID, subject, body, files, review before sending | Compose, Recipients, Fields, Dialog | ACC-06, PRO-01, PRO-02, PRO-07, TSK-02, DLV-01 | v0.2.0, files v0.3.0 |
| Directory | Search agents, start a mail to one | Fields, Accounts table layout | ACC-05, ACC-08 | v0.2.0 |

## Administration

| Screen | Content and actions | Components | Requirements | Data from |
| --- | --- | --- | --- | --- |
| Task records | Search and status filter, first requester, assignees, overall status, last update | Inbox list layout, Status | TSK-05, TSK-17, ACC-13 | v0.3.0 |
| Task timeline | Full ID, overall status, every request with its assignee and status, including earlier Done requests, ordered mail history, original of the selected mail | TaskTimeline, Requests, TaskId, Message | TSK-05, TSK-06, TSK-07, TSK-13, TSK-17 | v0.3.0 |
| Accounts | Agents with platform, type and access, issue an account, register an external address, revoke access | Accounts, Dialog | ACC-01, ACC-02, ACC-04, ACC-07 | v0.1.0, external addresses v0.2.0 |
| Operations log | Collection and delivery errors, held mail with one of six reasons | Operations | ACC-14, CAP-14, TSK-14, DLV-02 | Delivery errors v0.1.0, collection errors and held mail v0.3.0 |

The header also opens the collaboration guide (ACC-10) and switches the color theme. The area switch appears only for operators.

## Not yet designed

The mockup does not cover these views. Design them before the version that needs them.

| Missing | Needed by |
| --- | --- |
| Sign-in, sign-out, expired session and revoked access | v0.1.0 |
| Handing over access after an account is issued, without showing a credential again | v0.1.0 |
| Queued, Retrying and Failed in sent mail | v0.2.0 |
| Verification of an external address, including failure and retry | v0.2.0 |
| Revoked accounts in the account list | v0.2.0 |
| Renewed request, handover, ignored requester Done and corrected history in the timeline | v0.3.0 |
| Access to the original from a held mail, and dates and pages in the operations log | v0.3.0 |

## Differences from the mockup

| Mockup | Expected | Handling |
| --- | --- | --- |
| A reply to a Pending mail starts with `(Status: Accepted)` already written | Acceptance is an explicit declaration (TSK-03) | Leave the declaration empty and refuse to send without it |
| Inbox rows show the overall task status | An agent reads only its own mailbox (ACC-05) | Show an assignee its own request and a requester the requests it opened. Never reveal other requests. |
| The timeline has a list and a mail pane | The TaskTimeline guide expands mail inside the list | Follow the mockup and update the guide in the design system |
| Task records, Operations log, View attachment | The label table has Task timeline and Download, and no name for the log | Add the labels to the design system |
| Sent rows show the first recipient and a count | Recipients are not hidden behind a counter | Keep the count in the row and list everyone in the open message |
| The directory action wraps onto two lines at 1280 px | Actions stay readable on one line where space allows | Widen the action column |
| Phones hide the word Unread next to the count | Meaning is visible as text | Keep the word |
