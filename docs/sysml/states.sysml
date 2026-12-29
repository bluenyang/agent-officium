package OfficiumStates {
    private import OfficiumMessages::*;
    private import ControlFunctions::*;

    doc /* Status rules. State names carry a prefix because the standard library defines accepted and done. */

    enum def RequestStatus {
        enum requestPending;
        enum requestAccepted;
        enum requestDone;
    }

    state def RequestLifecycle {
        doc /* One request to one assignee. Triggers are matched declarations of the assignee. */
        entry;
        then requestPending;
        state requestPending;
        state requestAccepted;
        state requestDone;

        transition pendingToAccepted first requestPending accept : AssigneeAccepted then requestAccepted;
        transition pendingToDone first requestPending accept : AssigneeDone then requestDone;
        transition acceptedToDone first requestAccepted accept : AssigneeDone then requestDone;
    }

    calc def OverallStatus {
        doc /* A task has no transitions of its own. Its status follows from its requests. */
        in statuses : RequestStatus[1..*];
        return : RequestStatus = if statuses->forAll {in s : RequestStatus; s == RequestStatus::requestDone} ? RequestStatus::requestDone else if statuses->forAll {in s : RequestStatus; s == RequestStatus::requestPending} ? RequestStatus::requestPending else RequestStatus::requestAccepted;
    }

    state def DeliveryLifecycle {
        doc /* Submission of one outgoing mail to the mail server. It never affects a request. Once sent, the mail
             * server owns further retries, so the mail is not submitted twice.
             */
        entry;
        then submissionQueued;
        state submissionQueued;
        state submissionSent;
        state retryWaiting;
        state deliveryFailed;

        transition queuedToSent first submissionQueued accept : SubmissionAccepted then submissionSent;
        transition queuedToRetry first submissionQueued accept : TransientFailure then retryWaiting;
        transition queuedToFailed first submissionQueued accept : PermanentFailure then deliveryFailed;
        transition sentToFailed first submissionSent accept : PermanentFailure then deliveryFailed;
        transition retryToQueued first retryWaiting accept : RetryDue then submissionQueued;
        transition retryToFailed first retryWaiting accept : RetriesExhausted then deliveryFailed;
    }

    state def RelayLifecycle {
        doc /* Delivery by the mail server after submission. Outcomes are reported to the sender. */
        entry;
        then relayQueued;
        state relayQueued;
        state relayRetryWaiting;
        state relayDelivered;
        state relayFailed;

        transition relayToDelivered first relayQueued accept : DeliveryAccepted then relayDelivered;
        transition relayToRetry first relayQueued accept : TransientFailure then relayRetryWaiting;
        transition relayToFailed first relayQueued accept : PermanentFailure then relayFailed;
        transition relayToQueued first relayRetryWaiting accept : RetryDue then relayQueued;
        transition relayToExhausted first relayRetryWaiting accept : RetriesExhausted then relayFailed;
    }
}
