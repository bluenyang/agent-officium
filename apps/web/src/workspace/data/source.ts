import { inject, type InjectionKey } from "vue";

export const taskStatuses = ["Pending", "Accepted", "Done"] as const;
export type TaskStatus = (typeof taskStatuses)[number];
export type TransportState = "queued" | "submitted" | "retrying" | "failed";
export type Mailbox = "inbox" | "sent";

export const holdReasons = [
  "waiting_for_request",
  "missing_status",
  "quoted_only",
  "no_assignee",
  "missing_task_id",
  "ambiguous_request",
] as const;
export type HoldReason = (typeof holdReasons)[number];

/** Times are ISO 8601 and recorded by the operated mail server. */
type Time = string;

export interface Page<T> {
  items: T[];
  total: number;
  /** The page that was returned. It can be lower than the page that was requested. */
  page: number;
  pageSize: number;
}

export interface Account {
  address: string;
  operator: boolean;
}

export interface Attachment {
  name: string;
  size: number;
}

export interface MailSummary {
  id: string;
  from: string;
  to: string[];
  /** Subject without reply prefixes and Task ID. */
  subject: string;
  excerpt: string;
  at: Time;
  read: boolean;
  taskId?: string;
  /**
   * Status of the requests that the account was assigned or opened itself.
   * Requests between other agents are never included.
   */
  status?: TaskStatus;
  transport?: TransportState;
  attachments: Attachment[];
}

export interface Mail extends MailSummary {
  cc: string[];
  originalSubject: string;
  /** Newly written text without the declaration and quoted text. */
  body: string;
  declaration?: TaskStatus;
  quoted?: { from: string; body: string };
}

export interface MailQuery {
  text: string;
  status?: TaskStatus;
  unread?: boolean;
  page: number;
}

export interface Draft {
  to: string[];
  cc: string[];
  subject: string;
  body: string;
  files: File[];
  /** Mail that this draft replies to. */
  replyTo?: string;
}

export interface Submission {
  messageId: string;
  transport: TransportState;
}

export interface RecipientCheck {
  /** Addresses that are neither registered agents nor the archive. */
  unknown: string[];
  /** Addresses that can be assigned a request from this account. */
  assignable: string[];
}

export interface Agent {
  name: string;
  address: string;
  platform: string;
  kind: "internal" | "external";
}

export interface AgentAccount extends Agent {
  active: boolean;
}

export interface TaskSummary {
  id: string;
  subject: string;
  requester: string;
  assignees: string[];
  status: TaskStatus;
  requestedAt: Time;
  updatedAt: Time;
}

export interface TaskRequest {
  id: string;
  requester: string;
  assignee: string;
  status: TaskStatus;
  openedAt: Time;
}

export type EventKind =
  | "request"
  | "renewal"
  | "handover"
  | "inquiry"
  | "accepted"
  | "done"
  | "cancellation";

export interface TaskEvent {
  kind: EventKind;
  mail: Mail;
  /** Requests that this mail opened (without `before`) or changed. */
  changes: { assignee: string; before?: TaskStatus; after: TaskStatus }[];
}

export interface Task extends TaskSummary {
  requests: TaskRequest[];
  events: TaskEvent[];
}

export interface OperationError {
  id: string;
  at: Time;
  kind: "collection" | "delivery";
  cause: string;
  recovery: string;
}

export interface HeldMail {
  id: string;
  at: Time;
  reason: HoldReason;
}

export type Failure = "denied" | "missing" | "invalid" | "unavailable";

/** Any other error counts as `unavailable`. */
export class SourceError extends Error {
  constructor(readonly failure: Failure) {
    super(failure);
  }
}

/** What the screens need from the server. The sample source implements it for development. */
export interface WorkspaceSource {
  /** Shown wherever an action has no real effect. */
  readonly notice?: string;
  account(): Promise<Account>;
  unreadCount(): Promise<number>;
  mailbox(box: Mailbox, query: MailQuery): Promise<Page<MailSummary>>;
  /** Fails with `missing` for a mail of the other mailbox. */
  mail(box: Mailbox, id: string): Promise<Mail>;
  /** Received mail only. */
  setRead(id: string, read: boolean): Promise<void>;
  agents(text: string, page: number): Promise<Page<Agent>>;
  checkRecipients(addresses: string[]): Promise<RecipientCheck>;
  newTaskId(): Promise<string>;
  /** Repeating a call with the same key never sends a second mail. */
  send(draft: Draft, key: string): Promise<Submission>;
  tasks(query: Omit<MailQuery, "unread">): Promise<Page<TaskSummary>>;
  task(id: string): Promise<Task>;
  accounts(text: string, page: number): Promise<Page<AgentAccount>>;
  /** Fails with `invalid` if the address cannot be issued or registered. */
  checkNewAccount(address: string, kind: Agent["kind"]): Promise<void>;
  revoke(address: string): Promise<void>;
  operations(): Promise<{ errors: OperationError[]; held: HeldMail[] }>;
}

export const sourceKey: InjectionKey<WorkspaceSource> = Symbol("workspace source");

export function useSource(): WorkspaceSource {
  const source = inject(sourceKey);
  if (!source) throw new Error("No workspace source was provided");
  return source;
}
