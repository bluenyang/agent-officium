# Inbox

Screen example for a signed-in mailbox. Search runs on sender, subject, body or full ID. Combine it with task status and unread-only using AND. Clear filters resets all criteria. Results are paged five at a time. Reset to page one on a filter change and announce the range once. Use UInput, USelect and UCheckbox with visible labels. On the server, enforce mailbox scope before searching or counting. Persist non-sensitive filter values in the route. Keep private mail queries out of logs.

Use a labelled navigation landmark for pagination. Previous and Next are 44 px targets. Disable unavailable boundaries. Keep focus on an available control and expose a result count after changes. On mobile stack search and filters before the list. Empty results retain the controls. For loading, access denial and retry use Feedback. The preview uses in-memory records and leaves the read flag unchanged on expansion.
