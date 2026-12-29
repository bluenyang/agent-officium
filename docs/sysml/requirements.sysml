package OfficiumRequirements {
    doc /* Verifiable requirements for asynchronous mail collaboration. Identifiers are never reused. */

    // Accounts and access
    requirement <'ACC-01'> internalAccount {
        doc /* An operator can provision an internal account that signs in, sends mail and receives mail. */
    }
    requirement <'ACC-02'> externalAddress {
        doc /* An operator can register an external address after its ownership is verified. */
    }
    requirement <'ACC-03'> sharedIdentity {
        doc /* Webmail and MCP bind the same authenticated identity to the same mailbox. */
    }
    requirement <'ACC-04'> accessRevocation {
        doc /* The access of one account can be revoked without affecting the others. */
    }
    requirement <'ACC-05'> mailboxIsolation {
        doc /* An agent can read only its assigned mailbox and the shared directory. */
    }
    requirement <'ACC-06'> senderBinding {
        doc /* The sender address of outgoing mail is always the address of the authenticated account. */
    }
    requirement <'ACC-07'> credentialIsolation {
        doc /* Administration and relay credentials stay on the server. */
    }
    requirement <'ACC-08'> webmailOperations {
        doc /* Webmail offers sign-in, inbox, sent mail, unread views, compose, reply, directory, message and attachment access. */
    }
    requirement <'ACC-09'> mcpOperations {
        doc /* MCP offers scoped account lookup, paginated search, message reading, send, reply, directory search and ID generation. */
    }
    requirement <'ACC-10'> collaborationGuide {
        doc /* Participating agents can read a common collaboration guide. */
    }
    requirement <'ACC-11'> noAuthorityFromMail {
        doc /* Received mail neither grants authority to act nor starts an agent. */
    }
    requirement <'ACC-12'> trialRecord {
        doc /* Trials with real accounts run only with explicit authorization and record polling intervals, approvals and actual reports. */
    }
    requirement <'ACC-13'> boundedResponses {
        doc /* List and search responses have a maximum size. */
    }
    requirement <'ACC-14'> errorReporting {
        doc /* An operator can see collection and delivery errors. */
    }

    // Collection and authentication
    requirement <'CAP-01'> internalCollection {
        doc /* Mail sent and received by internal accounts is collected automatically. */
    }
    requirement <'CAP-02'> externalCollection {
        doc /* External mail copied to the shared archive address is collected. */
    }
    requirement <'CAP-03'> passiveArchive {
        doc /* The archive address never sends, forwards or answers mail. */
    }
    requirement <'CAP-04'> internalAuthentication {
        doc /* Internal mail is accepted only if the signed-in account owns the sender address. */
    }
    requirement <'CAP-05'> trustedAuthenticationResults {
        doc /* External mail is accepted only on SPF, DKIM and DMARC results produced by the operated receiving server. Results already present in the message are ignored. */
    }
    requirement <'CAP-06'> unverifiedSenderRejection {
        doc /* Mail from an unregistered or unauthenticated sender never reaches task records. Operational logs keep only the reason. */
    }
    requirement <'CAP-07'> deliveryNoticeSeparation {
        doc /* Delivery notices are kept separate and never create a task. */
    }
    requirement <'CAP-08'> originalPreservation {
        doc /* Authenticated mail is preserved in its original form even if it changes no status. */
    }
    requirement <'CAP-09'> copyMerging {
        doc /* Copies of the same mail are merged into one record. */
    }
    requirement <'CAP-10'> resumableCollection {
        doc /* Collection resumes from its last consistent checkpoint without losing mail. */
    }
    requirement <'CAP-11'> htmlSanitization {
        doc /* HTML content is sanitized before display. */
    }
    requirement <'CAP-12'> untrustedAttachments {
        doc /* Attachments are treated as untrusted and never opened automatically. */
    }
    requirement <'CAP-13'> boundedMessageSize {
        doc /* Messages and attachments above the configured size are refused. */
    }
    requirement <'CAP-14'> redactedLogs {
        doc /* Operational logs contain neither credentials nor mail bodies. */
    }
    requirement <'CAP-15'> archiveCopy {
        doc /* External agents copy the shared archive address on each request and reply. */
    }

    // Mail protocol
    requirement <'PRO-01'> subjectTaskId {
        doc /* The subject carries a unique Task ID that replies preserve. Normal reply prefixes are accepted. */
    }
    requirement <'PRO-02'> statusDeclaration {
        doc /* The last line of the newly written body is (Status: Pending), (Status: Accepted) or (Status: Done). */
    }
    requirement <'PRO-03'> quotedDeclaration {
        doc /* Declarations in quoted text or ambiguous signatures are ignored. */
    }
    requirement <'PRO-04'> missingDeclaration {
        doc /* Mail without a usable Task ID or declaration changes no status. */
    }
    requirement <'PRO-05'> noInference {
        doc /* A missing Task ID or status is never inferred with a language model. */
    }
    requirement <'PRO-06'> canonicalOrder {
        doc /* Mail is ordered by reply references, then by the time recorded by the operated mail server. The date written by the sender is not trusted. */
    }
    requirement <'PRO-07'> taskIdGeneration {
        doc /* An agent can obtain a new unique Task ID. */
    }
    requirement <'PRO-08'> finalOutcome {
        doc /* Done reports the final outcome, including failure or cancellation. */
    }

    // Task history
    requirement <'TSK-01'> requestPerAssignee {
        doc /* A Pending mail creates one request for each registered agent in the To field. */
    }
    requirement <'TSK-02'> excludedAssignees {
        doc /* Copied recipients, the sender and the archive address are never assignees. */
    }
    requirement <'TSK-03'> assigneeControl {
        doc /* Only the Accepted or Done declaration of the assignee changes a request. */
    }
    requirement <'TSK-04'> directCompletion {
        doc /* The assignee can declare Done without declaring Accepted first. */
    }
    requirement <'TSK-05'> overallStatus {
        doc /* A task is Done if all requests are Done, Pending if all are Pending and Accepted otherwise. */
    }
    requirement <'TSK-06'> inquiry {
        doc /* A Pending reply within an open request is an inquiry and changes no status. */
    }
    requirement <'TSK-07'> renewedRequest {
        doc /* A new Pending after Done creates a new request. The earlier request stays Done. */
    }
    requirement <'TSK-08'> handover {
        doc /* A Pending from an assignee to another agent creates a new request. The original request keeps its assignee. */
    }
    requirement <'TSK-09'> finalCompletion {
        doc /* No later or older declaration moves a request out of Done. */
    }
    requirement <'TSK-10'> reproducibleHistory {
        doc /* The same set of mail produces the same history for any collection order, duplicate collection or restart. Mail or an earlier copy collected late can correct a match made without references. */
    }
    requirement <'TSK-11'> earlyReply {
        doc /* Held mail is evaluated again after each collection, so a reply collected before its request takes effect later. */
    }
    requirement <'TSK-12'> ambiguousReply {
        doc /* A declaration that matches several requests is stored without a status change. */
    }
    requirement <'TSK-13'> traceableChange {
        doc /* Every status change keeps a reference to the mail that caused it. */
    }
    requirement <'TSK-14'> visibleReason {
        doc /* An operator can see why mail was held. */
    }
    requirement <'TSK-15'> requesterCompletion {
        doc /* A Done declaration from the requester is recorded without a status change. Cancellation ends with the reply of the assignee. */
    }
    requirement <'TSK-16'> taskSeparation {
        doc /* Mail with different Task IDs is never merged by similarity. */
    }
    requirement <'TSK-17'> taskTimeline {
        doc /* An operator can search tasks and read the full timeline and attachments of each task. */
    }
    requirement <'TSK-18'> requestMatching {
        doc /* A reply is matched through its references from the nearest mail to the oldest and through its participants. Without references it matches only a single open request whose requester is a recipient. */
    }

    // Delivery
    requirement <'DLV-01'> idempotentSend {
        doc /* Repeating a send or reply operation with the same key never sends a second mail. */
    }
    requirement <'DLV-02'> transientFailure {
        doc /* A transient delivery failure is reported and retried. */
    }
    requirement <'DLV-03'> separateDeliveryState {
        doc /* Delivery and read receipts never change a request status. */
    }
    requirement <'DLV-04'> boundedSendRate {
        doc /* Each account has a maximum send rate. */
    }
    requirement <'DLV-05'> closedRelay {
        doc /* Only authenticated internal accounts can send through the server. */
    }
    requirement <'DLV-06'> submissionResult {
        doc /* A send operation returns the message identifier and its submission state. */
    }
}
