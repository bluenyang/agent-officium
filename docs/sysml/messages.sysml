package OfficiumMessages {
    private import ScalarValues::*;
    private import SequenceFunctions::*;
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
        attribute quotedDeclaration : Declaration[0..1] {
            doc /* Declaration found only in quoted text. */
        }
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
    item def CollectionCheckpoint;
    item def AccountChange;
    item def AccountResult;
    item def RecordChange {
        doc /* One consistent write. History changes and the checkpoint of their mail are stored together. */
        item histories : TaskHistory[0..*];
        item checkpoint : CollectionCheckpoint[0..1];
    }
    item def RecordSet {
        item checkpoint : CollectionCheckpoint[0..1];
    }

    item def AssigneeAccepted;
    item def AssigneeDone;
    item def SubmissionAccepted;
    item def DeliveryAccepted;
    item def TransientFailure;
    item def PermanentFailure;
    item def RetryDue;
    item def RetriesExhausted;

    action def CollectInternalMail {
        doc /* Read sent and received mail of an internal account. */
        in item mail : StoredMail;
        out item record : MailRecord;
        attribute isDeliveryNotice : Boolean;
        attribute accountOwnsSender : Boolean;

        first start;
        then action resumeFromCheckpoint;
        then decide;
        if isDeliveryNotice then keepNotice;
        else compareAccount;
        action keepNotice;
        action compareAccount;
        then decide;
        if accountOwnsSender then keepRecord;
        else rejectMail;
        action keepRecord;
        action rejectMail;
        first keepNotice then done;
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

    action def DeriveHistories {
        doc /* Derive every task history from all verified mail. Delivery notices are kept elsewhere. Repeat after
             * each collection. */
        in item collected : MailRecord[1..*];
        out item histories : TaskHistory[0..*];

        first start;
        then action mergeCopies {
            doc /* Keep the copy with the earliest receivedAt. The content breaks a tie. */
            out item merged : MailRecord[1..*];
        }
        then action orderMail {
            doc /* Place each mail after the mail it refers to. Order the rest by receivedAt and then by messageId.
                 * Mail in a circle of references is ordered the same way as one group.
                 */
            out item sequence : MailRecord[1..*] ordered;
        }
        then for current : MailRecord in orderMail.sequence {
            action evaluateCurrent : EvaluateMail {
                doc /* The input is the current mail. The pinned toolkit cannot resolve a loop variable in a binding. */
            }
        }
        then action summarize {
            doc /* Apply OverallStatus to each task that has at least one request. */
        }
        then done;
    }

    action def EvaluateMail {
        doc /* Evaluate one mail against the requests that earlier mail opened under the same Task ID. */
        in item mail : MailRecord;
        attribute hasTaskId : Boolean = notEmpty(mail.taskId);
        attribute hasDeclaration : Boolean = notEmpty(mail.declaration);
        attribute quotesDeclaration : Boolean = notEmpty(mail.quotedDeclaration);
        attribute declaresPending : Boolean = mail.declaration == Declaration::pendingDeclared;

        first start;
        then decide;
        if not hasTaskId then holdWithoutTaskId;
        if hasTaskId and not hasDeclaration and quotesDeclaration then holdQuotedDeclaration;
        if hasTaskId and not hasDeclaration and not quotesDeclaration then holdWithoutDeclaration;
        if hasTaskId and hasDeclaration and declaresPending then evaluatePending;
        if hasTaskId and hasDeclaration and not declaresPending then evaluateReply;

        action holdWithoutTaskId;
        action holdQuotedDeclaration;
        action holdWithoutDeclaration;
        action evaluatePending : EvaluatePending {
            in item mail = EvaluateMail::mail;
        }
        action evaluateReply : EvaluateReply {
            in item mail = EvaluateMail::mail;
        }

        first holdWithoutTaskId then done;
        first holdQuotedDeclaration then done;
        first holdWithoutDeclaration then done;
        first evaluatePending then done;
        first evaluateReply then done;
    }

    action def FindNearestRequest {
        doc /* Follow references breadth-first from the nearest mail and return the candidate requests linked to the
             * first linked mail. Linked mail is the mail that opened a request, its inquiries and declarations
             * matched to it. Skip other collected mail, whatever its Task ID or declaration, and continue with its
             * references. Stop at mail that is not collected. Rejected mail and delivery notices count as not
             * collected.
             */
        in item mail : MailRecord;
        in item candidates : RequestRecord[0..*];
        out item nearest : RequestRecord[0..*];
        out attribute reachedMissingMail : Boolean;
    }

    action def EvaluatePending {
        in item mail : MailRecord;

        first start;
        then action selectAssignees {
            doc /* Take registered To recipients. Exclude the sender and the archive. */
            out attribute assignees : String[0..*];
            attribute hasAssignee : Boolean;
        }
        then decide;
        if selectAssignees.hasAssignee then evaluateAssignees;
        else holdWithoutAssignee;
        action holdWithoutAssignee;
        action evaluateAssignees {
            for recipient : String in selectAssignees.assignees {
                action findRequest : FindNearestRequest {
                    doc /* Candidates are requests between the sender and this recipient in either direction. */
                    in item mail = EvaluatePending::mail;
                    attribute isOpen : Boolean;
                }
                then decide;
                if findRequest.reachedMissingMail then holdUntilRequest;
                if not findRequest.reachedMissingMail and findRequest.isOpen then recordInquiry;
                if not findRequest.reachedMissingMail and not findRequest.isOpen then openRequest;
                action holdUntilRequest;
                action recordInquiry {
                    doc /* Link the mail to the open request. */
                }
                action openRequest;
            }
        }
        first holdWithoutAssignee then done;
        first evaluateAssignees then done;
    }

    action def EvaluateReply {
        doc /* Evaluate Accepted or Done. */
        in item mail : MailRecord;
        attribute hasReferences : Boolean = notEmpty(mail.repliesTo);

        first start;
        then decide;
        if hasReferences then findReportedRequest;
        else findOpenRequests;

        action findReportedRequest : FindNearestRequest {
            doc /* Candidates are requests assigned to the sender whose requester is in To. */
            in item mail = EvaluateReply::mail;
        }
        then decide;
        if findReportedRequest.reachedMissingMail then holdUntilRequest;
        if not findReportedRequest.reachedMissingMail and size(findReportedRequest.nearest) == 1 then applyDeclaration;
        if not findReportedRequest.reachedMissingMail and size(findReportedRequest.nearest) > 1 then holdAmbiguous;
        if not findReportedRequest.reachedMissingMail and isEmpty(findReportedRequest.nearest) then findDelegatedRequest;

        action findDelegatedRequest : FindNearestRequest {
            doc /* Candidates are requests the sender opened for a To recipient. */
            in item mail = EvaluateReply::mail;
        }
        then decide;
        if findDelegatedRequest.reachedMissingMail then holdUntilRequest;
        if not findDelegatedRequest.reachedMissingMail and notEmpty(findDelegatedRequest.nearest) then recordRequesterDeclaration;
        if not findDelegatedRequest.reachedMissingMail and isEmpty(findDelegatedRequest.nearest) then findSenderRequest;

        action findSenderRequest : FindNearestRequest {
            doc /* Candidates are all requests in which the sender takes part. */
            in item mail = EvaluateReply::mail;
            attribute assignedCount : Natural {
                doc /* Requests in nearest that are assigned to the sender. */
            }
        }
        then decide;
        if findSenderRequest.assignedCount == 1 then applyDeclaration;
        if findSenderRequest.assignedCount > 1 then holdAmbiguous;
        if findSenderRequest.assignedCount == 0 and notEmpty(findSenderRequest.nearest) then recordRequesterDeclaration;
        if isEmpty(findSenderRequest.nearest) then holdUntilRequest;

        action findOpenRequests {
            doc /* Count open requests assigned to the sender whose requester is in To. */
            attribute matchCount : Natural;
            attribute senderRequestedRecipient : Boolean;
        }
        then decide;
        if findOpenRequests.matchCount == 1 then applyDeclaration;
        if findOpenRequests.matchCount > 1 then holdAmbiguous;
        if findOpenRequests.matchCount == 0 and findOpenRequests.senderRequestedRecipient then recordRequesterDeclaration;
        if findOpenRequests.matchCount == 0 and not findOpenRequests.senderRequestedRecipient then holdUntilRequest;

        action applyDeclaration {
            doc /* Link the mail and send the declaration to the RequestLifecycle of the request. Record it unchanged if no transition
                 * accepts it.
                 */
        }
        action holdAmbiguous;
        action recordRequesterDeclaration {
            doc /* Link the mail if it concerns exactly one request of the sender. */
        }
        action holdUntilRequest;

        first applyDeclaration then done;
        first holdAmbiguous then done;
        first recordRequesterDeclaration then done;
        first holdUntilRequest then done;
    }

    action def SendMail {
        doc /* Submit one mail. Delivery results never change a request. */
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
    dependency CollectInternalMail::keepNotice to deliveryNoticeSeparation;
    dependency CollectInternalMail::keepRecord to originalPreservation;
    dependency CollectExternalMail::resumeFromCheckpoint to resumableCollection;
    dependency CollectExternalMail::resumeFromCheckpoint to externalCollection;
    dependency CollectExternalMail::checkSender to trustedAuthenticationResults;
    dependency CollectExternalMail::rejectMail to unverifiedSenderRejection;
    dependency CollectExternalMail::keepNotice to deliveryNoticeSeparation;
    dependency DeriveHistories::mergeCopies to copyMerging;
    dependency DeriveHistories::orderMail to canonicalOrder;
    dependency DeriveHistories::orderMail to reproducibleHistory;
    dependency DeriveHistories::summarize to overallStatus;
    dependency EvaluateMail::holdWithoutTaskId to missingDeclaration;
    dependency EvaluateMail::holdWithoutDeclaration to missingDeclaration;
    dependency EvaluateMail::holdQuotedDeclaration to quotedDeclaration;
    dependency FindNearestRequest to requestMatching;
    dependency EvaluatePending::selectAssignees to requestPerAssignee;
    dependency EvaluatePending::selectAssignees to excludedAssignees;
    dependency EvaluatePending::evaluateAssignees to inquiry;
    dependency EvaluatePending::evaluateAssignees to renewedRequest;
    dependency EvaluatePending::evaluateAssignees to handover;
    dependency EvaluatePending::evaluateAssignees to earlyReply;
    dependency EvaluateReply::findReportedRequest to assigneeControl;
    dependency EvaluateReply::findOpenRequests to requestMatching;
    dependency EvaluateReply::applyDeclaration to directCompletion;
    dependency EvaluateReply::applyDeclaration to finalCompletion;
    dependency EvaluateReply::applyDeclaration to traceableChange;
    dependency EvaluateReply::holdAmbiguous to ambiguousReply;
    dependency EvaluateReply::holdAmbiguous to visibleReason;
    dependency EvaluateReply::recordRequesterDeclaration to requesterCompletion;
    dependency EvaluateReply::holdUntilRequest to earlyReply;
    dependency EvaluateReply::holdUntilRequest to visibleReason;
    dependency SendMail::checkSendRate to boundedSendRate;
    dependency SendMail::findIdempotencyKey to idempotentSend;
    dependency SendMail::recordSubmission to separateDeliveryState;
    dependency SendMail::returnOutcome to submissionResult;
}
