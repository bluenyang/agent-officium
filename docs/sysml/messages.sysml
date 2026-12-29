package OfficiumMessages {
    private import ScalarValues::*;
    private import OfficiumRequirements::*;

    doc /* Information exchanged and the steps that turn mail into history. */

    enum def Declaration {
        enum pendingDeclared;
        enum acceptedDeclared;
        enum doneDeclared;
    }

    enum def HoldReason {
        doc /* Reasons shown to the operator when mail changes no status. */
        enum missing_task_id;
        enum missing_status;
        enum quoted_only;
        enum no_assignee;
        enum waiting_for_request;
        enum ambiguous_request;
    }

    item def MailRecord {
        attribute messageId : String;
        attribute repliesTo : String[0..*] ordered;
        attribute receivedAt : Integer {
            doc /* Time recorded by the operated mail server. */
        }
        attribute senderAddress : String;
        attribute toAddresses : String[0..*];
        attribute copiedAddresses : String[0..*];
        attribute taskId : String[0..1];
        attribute declaration : Declaration[0..1];
        attribute holdReason : HoldReason[0..1];
    }
    item def StoredMail :> MailRecord {
        attribute contentReference : String;
        attribute isAuthenticated : Boolean;
    }
    item def RequestRecord {
        attribute taskId : String;
        attribute requester : String;
        attribute assignee : String;
        assert constraint assigneeIsNotRequester {
            requester != assignee
        }
        ref item openedBy : MailRecord;
        ref item changedBy : MailRecord[0..2] ordered;
    }
    item def TaskHistory {
        attribute taskId : String;
        item requests : RequestRecord[0..*];
        ref item timeline : MailRecord[0..*] ordered;
        ref item heldMail : MailRecord[0..*];
    }

    item def OutgoingMail {
        attribute idempotencyKey : String;
    }
    item def SubmissionOutcome;
    item def DeliveryOutcome;
    item def MailOperation;
    item def MailResult;
    item def OperatorCommand;
    item def OperatorReport;
    item def DirectoryQuery;
    item def DirectoryEntry;
    item def HistoryQuery;
    item def RecordChange;
    item def RecordSet;

    item def AssigneeAccepted;
    item def AssigneeDone;
    item def SubmissionAccepted;
    item def TransientFailure;
    item def PermanentFailure;
    item def RetryDue;
    item def RetriesExhausted;

    action def CollectInternalMail {
        doc /* Read sent and received mail of an internal account. */
        in item mail : StoredMail;
        out item record : MailRecord;
        attribute accountOwnsSender : Boolean;

        first start;
        then action resumeFromCheckpoint;
        then action compareAccount;
        then decide;
        if accountOwnsSender then keepRecord;
        else rejectMail;
        action keepRecord;
        action rejectMail;
        first keepRecord then done;
        first rejectMail then done;
    }

    action def CollectExternalMail {
        doc /* Read mail copied to the shared archive address. */
        in item mail : StoredMail;
        out item record : MailRecord;
        attribute isDeliveryNotice : Boolean;
        attribute isRegistered : Boolean;

        first start;
        then action resumeFromCheckpoint;
        then decide;
        if isDeliveryNotice then keepNotice;
        else checkSender;
        action keepNotice;
        action checkSender {
            doc /* Combine the directory with results of the operated receiving server only. */
        }
        then decide;
        if isRegistered and mail.isAuthenticated then keepRecord;
        else rejectMail;
        action keepRecord;
        action rejectMail;
        first keepNotice then done;
        first keepRecord then done;
        first rejectMail then done;
    }

    action def EvaluateTask {
        doc /* Derive the history of one Task ID from all of its stored mail. Repeat after each collection. */
        in item collected : MailRecord[1..*];
        out item history : TaskHistory;

        first start;
        then action mergeCopies;
        then action orderMail {
            doc /* Place each mail after the mail it replies to. Order the rest by receivedAt, then by messageId. */
        }
        then action evaluateEach : EvaluateMail;
        then action summarize {
            doc /* Apply OverallStatus to every request of the task. */
        }
        then done;
    }

    action def EvaluateMail {
        doc /* Evaluate one mail against the requests opened by earlier mail. The mail that opens a request, its
             * inquiries and matched declarations belong to that request. Follow references from the nearest
             * mail to the oldest, skip mail that belongs to no candidate request and stop at the first match.
             */
        in item mail : MailRecord;
        attribute hasDeclaration : Boolean;
        attribute repliesWithinOpenRequest : Boolean {
            doc /* True if the references lead to an open request between the sender and this recipient. */
        }
        attribute awaitsReferencedMail : Boolean {
            doc /* True if following the references reaches mail that is not collected yet. */
        }
        attribute hasAssignee : Boolean;
        attribute declaresPending : Boolean;
        attribute comesFromRequester : Boolean {
            doc /* The mail belongs to a request the sender opened and matches none assigned to the sender. */
        }
        attribute matchCount : Natural {
            doc /* Requests of the sender found through the references. Zero if awaitsReferencedMail. Without any
                 * reference, open requests assigned to the sender whose requester is a recipient.
                 */
        }

        first start;
        then decide;
        if not hasDeclaration then holdWithoutDeclaration;
        if hasDeclaration and declaresPending then selectAssignees;
        if hasDeclaration and not declaresPending then matchRequest;

        action holdWithoutDeclaration;

        action selectAssignees {
            doc /* Take registered To recipients. Exclude the sender and the archive. Repeat the decision for each. */
        }
        then decide;
        if not hasAssignee then holdWithoutAssignee;
        if hasAssignee and awaitsReferencedMail then holdUntilRequest;
        if hasAssignee and not awaitsReferencedMail and repliesWithinOpenRequest then recordInquiry;
        if hasAssignee and not awaitsReferencedMail and not repliesWithinOpenRequest then openRequest;
        action holdWithoutAssignee;
        action recordInquiry;
        action openRequest;

        action matchRequest;
        then decide;
        if matchCount == 1 then applyDeclaration;
        if matchCount > 1 then holdAmbiguous;
        if matchCount == 0 and comesFromRequester then recordRequesterDeclaration;
        if matchCount == 0 and not comesFromRequester then holdUntilRequest;
        action applyDeclaration {
            doc /* Send the declaration to RequestLifecycle. Record it unchanged if no transition accepts it. */
        }
        action holdAmbiguous;
        action recordRequesterDeclaration;
        action holdUntilRequest;

        first holdWithoutDeclaration then done;
        first holdWithoutAssignee then done;
        first recordInquiry then done;
        first openRequest then done;
        first applyDeclaration then done;
        first holdAmbiguous then done;
        first recordRequesterDeclaration then done;
        first holdUntilRequest then done;
    }

    action def SendMail {
        doc /* Submit one mail. Delivery results never reach EvaluateMail. */
        in item draft : OutgoingMail;
        out item outcome : SubmissionOutcome;
        attribute alreadySubmitted : Boolean;

        first start;
        then action checkSendRate;
        then action findIdempotencyKey;
        then decide;
        if alreadySubmitted then returnOutcome;
        else submitToMailServer;
        action submitToMailServer;
        then action recordSubmission;
        then returnOutcome;
        action returnOutcome;
        then done;
    }

    dependency CollectInternalMail::resumeFromCheckpoint to resumableCollection;
    dependency CollectInternalMail::resumeFromCheckpoint to internalCollection;
    dependency CollectInternalMail::compareAccount to internalAuthentication;
    dependency CollectInternalMail::keepRecord to originalPreservation;
    dependency CollectExternalMail::resumeFromCheckpoint to resumableCollection;
    dependency CollectExternalMail::resumeFromCheckpoint to externalCollection;
    dependency CollectExternalMail::checkSender to trustedAuthenticationResults;
    dependency CollectExternalMail::rejectMail to unverifiedSenderRejection;
    dependency CollectExternalMail::keepNotice to deliveryNoticeSeparation;
    dependency EvaluateTask::mergeCopies to copyMerging;
    dependency EvaluateTask::orderMail to canonicalOrder;
    dependency EvaluateTask::orderMail to reproducibleHistory;
    dependency EvaluateTask::summarize to overallStatus;
    dependency EvaluateMail::holdWithoutDeclaration to quotedDeclaration;
    dependency EvaluateMail::holdWithoutDeclaration to missingDeclaration;
    dependency EvaluateMail::selectAssignees to requestPerAssignee;
    dependency EvaluateMail::selectAssignees to excludedAssignees;
    dependency EvaluateMail::recordInquiry to inquiry;
    dependency EvaluateMail::openRequest to requestPerAssignee;
    dependency EvaluateMail::openRequest to renewedRequest;
    dependency EvaluateMail::openRequest to handover;
    dependency EvaluateMail::matchRequest to assigneeControl;
    dependency EvaluateMail::applyDeclaration to directCompletion;
    dependency EvaluateMail::applyDeclaration to finalCompletion;
    dependency EvaluateMail::applyDeclaration to traceableChange;
    dependency EvaluateMail::holdAmbiguous to ambiguousReply;
    dependency EvaluateMail::holdAmbiguous to visibleReason;
    dependency EvaluateMail::recordRequesterDeclaration to requesterCompletion;
    dependency EvaluateMail::holdUntilRequest to earlyReply;
    dependency EvaluateMail::holdUntilRequest to visibleReason;
    dependency SendMail::checkSendRate to boundedSendRate;
    dependency SendMail::findIdempotencyKey to idempotentSend;
    dependency SendMail::recordSubmission to separateDeliveryState;
    dependency SendMail::returnOutcome to submissionResult;
}
