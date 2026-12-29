package OfficiumVerification {
    private import OfficiumRequirements::*;
    private import OfficiumStructure::*;

    doc /* Planned evidence for each requirement. A case in this model has not been passed yet. */

    verification def AutomatedCase {
        doc /* Automate with isolated fixtures. */
        subject system = collaboration;
    }
    verification def AuthorizedTrial {
        doc /* Use real accounts only with explicit authorization. */
        subject system = collaboration;
    }

    // Acceptance cases from docs/REQUIREMENTS.md
    verification <'AT-01'> issueInternalAccount : AutomatedCase {
        doc /* Issue an internal account and verify login, sending and receipt. */
        objective {
            verify internalAccount;
        }
    }
    verification <'AT-02'> linkExternalMail : AutomatedCase {
        doc /* Link registered external mail copied to the archive to its sender and original. */
        objective {
            verify externalCollection;
            verify originalPreservation;
        }
    }
    verification <'AT-03'> excludeUnverifiedSenders : AutomatedCase {
        doc /* Exclude unregistered or unauthenticated senders from task state. */
        objective {
            verify trustedAuthenticationResults;
            verify unverifiedSenderRejection;
        }
    }
    verification <'AT-04'> createPendingRequest : AutomatedCase {
        doc /* Create a pending request from a valid first message. */
        objective {
            verify subjectTaskId;
            verify statusDeclaration;
            verify requestPerAssignee;
        }
    }
    verification <'AT-05'> linkAssigneeReplies : AutomatedCase {
        doc /* Link the assignee's acceptance and completion to the same request. */
        objective {
            verify assigneeControl;
            verify traceableChange;
        }
    }
    verification <'AT-06'> preserveMailWithoutStatus : AutomatedCase {
        doc /* Preserve mail with missing or quoted-only status without a transition. */
        objective {
            verify quotedDeclaration;
            verify missingDeclaration;
            verify originalPreservation;
        }
    }
    verification <'AT-07'> repeatCollection : AutomatedCase {
        doc /* Repeat ingestion and restart collection without duplication or regression. */
        objective {
            verify copyMerging;
            verify resumableCollection;
            verify finalCompletion;
            verify reproducibleHistory;
        }
    }
    verification <'AT-08'> denyCrossAccountAccess : AutomatedCase {
        doc /* Deny mailbox access and sender impersonation across accounts. */
        objective {
            verify mailboxIsolation;
            verify senderBinding;
        }
    }
    verification <'AT-09'> keepTaskOpen : AutomatedCase {
        doc /* Keep a multi-recipient task open while any required request is outstanding. */
        objective {
            verify overallStatus;
        }
    }
    verification <'AT-10'> retryDelivery : AutomatedCase {
        doc /* Report transient delivery failure and retry without duplicate sends. */
        objective {
            verify idempotentSend;
            verify transientFailure;
        }
    }
    verification <'AT-11'> exchangeRealMail : AuthorizedTrial {
        doc /* Observe real bidirectional internal and external mail with archived replies. */
        objective {
            verify archiveCopy;
            verify internalCollection;
            verify externalCollection;
        }
    }
    verification <'AT-12'> recordDelegatedWork : AuthorizedTrial {
        doc /* Record polling intervals, approvals and actual reports for delegated work. */
        objective {
            verify finalOutcome;
            verify trialRecord;
        }
    }

    // Requirements that the acceptance cases do not cover
    verification <'MV-01'> manageAccess : AutomatedCase {
        doc /* Bind one identity across interfaces, revoke a single account and keep server credentials private. */
        objective {
            verify sharedIdentity;
            verify accessRevocation;
            verify credentialIsolation;
        }
    }
    verification <'MV-02'> useProductSurfaces : AutomatedCase {
        doc /* Complete the documented webmail and MCP operations within response limits and read the collaboration guide. */
        objective {
            verify webmailOperations;
            verify mcpOperations;
            verify collaborationGuide;
            verify boundedResponses;
            verify taskIdGeneration;
        }
    }
    verification <'MV-03'> keepArchivePassive : AutomatedCase {
        doc /* Receive mail and delivery notices at the archive without sending mail or creating a task. */
        objective {
            verify passiveArchive;
            verify deliveryNoticeSeparation;
        }
    }
    verification <'MV-04'> handleUntrustedContent : AutomatedCase {
        doc /* Handle hostile content without execution, oversized data, leaked logs, granted authority or started agents. */
        objective {
            verify htmlSanitization;
            verify untrustedAttachments;
            verify boundedMessageSize;
            verify redactedLogs;
            verify noAuthorityFromMail;
        }
    }
    verification <'MV-05'> authenticateInternalSender : AutomatedCase {
        doc /* Refuse internal mail from an address of another account and external mail that carries its own authentication results. Log only the reason. */
        objective {
            verify unverifiedSenderRejection;
            verify trustedAuthenticationResults;
            verify internalAuthentication;
        }
    }
    verification <'MV-06'> interpretDeterministically : AutomatedCase {
        doc /* Read Task IDs behind reply prefixes and only the last new line as declaration. Ignore signatures, order mail by references and server time, separate Task IDs and infer nothing. */
        objective {
            verify missingDeclaration;
            verify quotedDeclaration;
            verify statusDeclaration;
            verify subjectTaskId;
            verify noInference;
            verify canonicalOrder;
            verify taskSeparation;
        }
    }
    verification <'MV-07'> separateParticipants : AutomatedCase {
        doc /* Distinguish assignees, copied recipients and inquiries. Accept Done without Accepted, ignore declarations of others and end a cancellation only with the reply of the assignee. */
        objective {
            verify assigneeControl;
            verify excludedAssignees;
            verify directCompletion;
            verify inquiry;
            verify requesterCompletion;
        }
    }
    verification <'MV-08'> renewAndHandOver : AutomatedCase {
        doc /* Open new requests for renewed or handed over work without changing earlier ones. */
        objective {
            verify renewedRequest;
            verify handover;
        }
    }
    verification <'MV-09'> deferUnclearReplies : AutomatedCase {
        doc /* Match replies by references and participants. Hold early or ambiguous replies with a visible reason and evaluate them again after the request arrives. */
        objective {
            verify requestMatching;
            verify earlyReply;
            verify ambiguousReply;
            verify visibleReason;
        }
    }
    verification <'MV-10'> limitDelivery : AutomatedCase {
        doc /* Keep delivery separate from status, return the message identifier and submission state, repeat operations with one key and restrict who can send and how often. */
        objective {
            verify idempotentSend;
            verify separateDeliveryState;
            verify boundedSendRate;
            verify closedRelay;
            verify submissionResult;
        }
    }
    verification <'MV-11'> readTimeline : AutomatedCase {
        doc /* Search tasks, read the complete timeline with attachments and see collection and delivery errors. */
        objective {
            verify errorReporting;
            verify taskTimeline;
        }
    }
    verification <'MV-12'> verifyExternalAddress : AutomatedCase {
        doc /* Refuse to register an external address before its ownership is verified. */
        objective {
            verify externalAddress;
        }
    }
    verification <'MV-13'> deriveSameHistory : AutomatedCase {
        doc /* Derive the same history for every collection order, keep Done against stale declarations and compute each combination of request statuses. */
        objective {
            verify reproducibleHistory;
            verify finalCompletion;
            verify overallStatus;
        }
    }
}
