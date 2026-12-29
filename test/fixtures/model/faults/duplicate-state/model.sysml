package Probe {
    attribute def Accepted;
    attribute def Done;

    requirement def <'AT-05'> LinkReplies {
        doc /* Link the acceptance and completion to the same request. */
        subject tracker : TaskTracker;
    }

    port def MailPort;
    part def TaskTracker {
        port mail : MailPort;
        exhibit state request : RequestState;
    }

    state def RequestState {
        entry;
        then requestPending;
        state requestPending;
        state requestAccepted;
        state requestDone; state requestDone;
        transition pending_accepted first requestPending accept : Accepted then requestAccepted;
        transition pending_done first requestPending accept : Done then requestDone;
        transition accepted_done first requestAccepted accept : Done then requestDone;
    }

    part officium {
        part tracker : TaskTracker;
    }
    requirement linkReplies : LinkReplies;
    satisfy linkReplies  by officium.tracker;

    verification def VerifyLinkReplies {
        subject tracker : TaskTracker;
        objective {
            verify linkReplies;
        }
    }
}
