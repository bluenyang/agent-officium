package OfficiumStructure {
    private import OfficiumMessages::*;
    private import OfficiumRequirements::*;

    doc /* Logical responsibilities and boundaries. Parts inside the system are not separate processes. */

    port def MailAccessPort {
        in item operation : MailOperation;
        out item result : MailResult;
    }
    port def OperationsPort {
        in item command : OperatorCommand;
        out item report : OperatorReport;
    }
    port def MailStorePort {
        in item submission : OutgoingMail;
        out item stored : StoredMail;
        out item delivery : DeliveryOutcome;
    }
    port def AccountPort {
        doc /* Account provisioning, passed from the operator through the directory to the mail server. */
        in item change : AccountChange;
        out item result : AccountResult;
    }
    port def RecordStorePort {
        in item change : RecordChange;
        out item stored : RecordSet;
    }
    port def RelayPort {
        in item submission : OutgoingMail;
        out item outcome : DeliveryOutcome;
    }
    port def DirectoryPort {
        in item query : DirectoryQuery;
        out item found : DirectoryEntry;
    }
    port def InterpretationPort {
        in item records : MailRecord[0..*];
        in item checkpoint : CollectionCheckpoint {
            doc /* Position after these records. The tracker stores it together with the history. */
        }
    }
    port def HistoryPort {
        in item query : HistoryQuery;
        out item history : TaskHistory;
    }
    port def SendPort {
        in item draft : OutgoingMail;
        out item outcome : SubmissionOutcome;
    }

    part def Agent {
        doc /* Decides what to delegate and works outside this system. */
        port mail : ~MailAccessPort;
    }
    part def Operator {
        doc /* Provisions accounts and reads task records. */
        port operations : ~OperationsPort;
    }
    part def MailServer {
        doc /* Keeps accounts, original mail and attachments. Authenticates incoming mail. */
        port store : MailStorePort;
        port accounts : AccountPort;
        port relay : ~RelayPort;
        item relayQueue : OutgoingMail[0..*] {
            exhibit state relayLifecycle : OfficiumStates::RelayLifecycle;
        }
    }
    part def RecordDatabase {
        doc /* Keeps references, requests, status history and collection checkpoints. */
        port records : RecordStorePort;
    }
    part def SmtpRelay {
        doc /* Delivers outgoing mail to external servers. */
        port submission : RelayPort;
    }

    part def Webmail {
        doc /* Browser access to one mailbox. */
        port mail : MailAccessPort;
        port directory : ~DirectoryPort;
        port mailStore : ~MailStorePort;
        port outgoing : ~SendPort;
    }
    part def McpService {
        doc /* Authenticated MCP access to the same mailbox. */
        port mail : MailAccessPort;
        port directory : ~DirectoryPort;
        port mailStore : ~MailStorePort;
        port outgoing : ~SendPort;
    }
    part def Administration {
        doc /* Account management, task search and error reporting. */
        port operations : OperationsPort;
        port directory : ~DirectoryPort;
        port provisioning : ~AccountPort;
        port history : ~HistoryPort;
    }
    part def Directory {
        doc /* Agents, addresses, mailbox bindings and access rights. */
        port entries : DirectoryPort;
        port accounts : ~AccountPort;
        port provisioning : AccountPort;
        port records : ~RecordStorePort;
    }
    part def Collector {
        doc /* Authenticates, stores and merges incoming mail. */
        port mailStore : ~MailStorePort;
        port directory : ~DirectoryPort;
        port interpretation : ~InterpretationPort;
        port checkpoints : ~RecordStorePort {
            doc /* Read the last stored checkpoint. */
        }
    }
    part def ProtocolInterpreter {
        doc /* Reads the Task ID and declaration deterministically. */
        port incoming : InterpretationPort;
        port interpreted : ~InterpretationPort;
    }
    part def TaskTracker {
        doc /* Matches mail to requests and derives history. */
        port incoming : InterpretationPort;
        port history : HistoryPort;
        port records : ~RecordStorePort;
        item requests : RequestRecord[0..*] {
            exhibit state requestLifecycle : OfficiumStates::RequestLifecycle;
        }
    }
    part def MailSender {
        doc /* Submits mail for the authenticated account. */
        port outgoing : SendPort;
        port mailStore : ~MailStorePort;
        port records : ~RecordStorePort;
        item outbox : OutgoingMail[0..*] {
            exhibit state deliveryLifecycle : OfficiumStates::DeliveryLifecycle;
        }
    }

    part collaboration {
        part agents : Agent[1..*];
        part operator : Operator;
        part stalwart : MailServer;
        part database : RecordDatabase;
        part relay : SmtpRelay;

        part officium {
            part webmail : Webmail;
            part mcp : McpService;
            part administration : Administration;
            part directory : Directory;
            part collector : Collector;
            part interpreter : ProtocolInterpreter;
            part tracker : TaskTracker;
            part sender : MailSender;

            connect webmail.directory to directory.entries;
            connect mcp.directory to directory.entries;
            connect administration.directory to directory.entries;
            connect administration.provisioning to directory.provisioning;
            connect collector.directory to directory.entries;
            connect webmail.outgoing to sender.outgoing;
            connect mcp.outgoing to sender.outgoing;
            connect collector.interpretation to interpreter.incoming;
            connect interpreter.interpreted to tracker.incoming;
            connect administration.history to tracker.history;
        }

        connect agents.mail to officium.webmail.mail;
        connect agents.mail to officium.mcp.mail;
        connect operator.operations to officium.administration.operations;
        connect officium.webmail.mailStore to stalwart.store;
        connect officium.mcp.mailStore to stalwart.store;
        connect officium.collector.mailStore to stalwart.store;
        connect officium.sender.mailStore to stalwart.store;
        connect officium.directory.accounts to stalwart.accounts;
        connect officium.collector.checkpoints to database.records;
        connect officium.directory.records to database.records;
        connect officium.tracker.records to database.records;
        connect officium.sender.records to database.records;
        connect stalwart.relay to relay.submission;
    }

    satisfy sharedIdentity  by collaboration.officium.webmail;
    satisfy sharedIdentity  by collaboration.officium.mcp;
    satisfy webmailOperations  by collaboration.officium.webmail;
    satisfy htmlSanitization  by collaboration.officium.webmail;
    satisfy untrustedAttachments  by collaboration.officium.webmail;
    satisfy mcpOperations  by collaboration.officium.mcp;
    satisfy boundedResponses  by collaboration.officium.webmail;
    satisfy boundedResponses  by collaboration.officium.mcp;
    satisfy boundedResponses  by collaboration.officium.administration;
    satisfy taskIdGeneration  by collaboration.officium.mcp;
    satisfy taskIdGeneration  by collaboration.officium.webmail;
    satisfy submissionResult  by collaboration.officium.sender;
    satisfy collaborationGuide  by collaboration.officium.mcp;
    satisfy visibleReason  by collaboration.officium.administration;
    satisfy taskTimeline  by collaboration.officium.administration;
    satisfy internalAccount  by collaboration.officium.directory;
    satisfy internalAccount  by collaboration.stalwart;
    satisfy externalAddress  by collaboration.officium.directory;
    satisfy accessRevocation  by collaboration.officium.directory;
    satisfy mailboxIsolation  by collaboration.officium.webmail;
    satisfy mailboxIsolation  by collaboration.officium.mcp;
    satisfy credentialIsolation  by collaboration.officium;
    satisfy internalCollection  by collaboration.officium.collector;
    satisfy externalCollection  by collaboration.officium.collector;
    satisfy passiveArchive  by collaboration.stalwart;
    satisfy internalAuthentication  by collaboration.officium.collector;
    satisfy trustedAuthenticationResults  by collaboration.officium.collector;
    satisfy unverifiedSenderRejection  by collaboration.officium.collector;
    satisfy deliveryNoticeSeparation  by collaboration.officium.collector;
    satisfy copyMerging  by collaboration.officium.collector;
    satisfy resumableCollection  by collaboration.officium.collector;
    satisfy redactedLogs  by collaboration.officium;
    satisfy subjectTaskId  by collaboration.officium.interpreter;
    satisfy subjectTaskId  by collaboration.officium.sender;
    satisfy statusDeclaration  by collaboration.officium.interpreter;
    satisfy quotedDeclaration  by collaboration.officium.interpreter;
    satisfy missingDeclaration  by collaboration.officium.interpreter;
    satisfy missingDeclaration  by collaboration.officium.tracker;
    satisfy noInference  by collaboration.officium.interpreter;
    satisfy noAuthorityFromMail  by collaboration.officium;
    satisfy canonicalOrder  by collaboration.officium.tracker;
    satisfy requestPerAssignee  by collaboration.officium.tracker;
    satisfy excludedAssignees  by collaboration.officium.tracker;
    satisfy assigneeControl  by collaboration.officium.tracker;
    satisfy directCompletion  by collaboration.officium.tracker;
    satisfy overallStatus  by collaboration.officium.tracker;
    satisfy inquiry  by collaboration.officium.tracker;
    satisfy renewedRequest  by collaboration.officium.tracker;
    satisfy handover  by collaboration.officium.tracker;
    satisfy finalCompletion  by collaboration.officium.tracker;
    satisfy reproducibleHistory  by collaboration.officium.tracker;
    satisfy earlyReply  by collaboration.officium.tracker;
    satisfy ambiguousReply  by collaboration.officium.tracker;
    satisfy traceableChange  by collaboration.officium.tracker;
    satisfy requesterCompletion  by collaboration.officium.tracker;
    satisfy taskSeparation  by collaboration.officium.tracker;
    satisfy senderBinding  by collaboration.officium.sender;
    satisfy idempotentSend  by collaboration.officium.sender;
    satisfy transientFailure  by collaboration.officium.sender;
    satisfy transientFailure  by collaboration.stalwart;
    satisfy separateDeliveryState  by collaboration.officium.sender;
    satisfy separateDeliveryState  by collaboration.officium.tracker;
    satisfy boundedSendRate  by collaboration.officium.sender;
    satisfy originalPreservation  by collaboration.stalwart;
    satisfy boundedMessageSize  by collaboration.stalwart;
    satisfy closedRelay  by collaboration.stalwart;
    satisfy trialRecord  by collaboration.operator;
    satisfy requestMatching  by collaboration.officium.tracker;
    satisfy archiveCopy  by collaboration.agents;
    satisfy finalOutcome  by collaboration.agents;
    satisfy errorReporting  by collaboration.officium.administration;
}
