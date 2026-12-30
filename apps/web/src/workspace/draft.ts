import type { TaskStatus } from "./data/source";

export const taskIdPattern = /^T-[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
const taskIdInSubject = /\[\s*T-[0-9A-Z]{26}\s*\]/i;
const declarationLine = /^\(Status: (Pending|Accepted|Done)\)$/;

export interface DraftForm {
  kind: "task" | "general";
  to: string;
  cc: string;
  taskId: string;
  subject: string;
  body: string;
}

export type DraftField = "to" | "cc" | "taskId" | "subject" | "body";
export type DraftProblem =
  | "required"
  | "address"
  | "taskId"
  | "subjectHasId"
  | "signature"
  | "declarationMissing"
  | "declarationPosition"
  | "declarationNotPending"
  | "bodyOnlyDeclaration";

/** Splits a recipient field. The same address in another letter case counts once. */
export function parseAddresses(value: string) {
  const items = value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
  const keys = items.map((item) => item.toLowerCase());
  return items.filter((_item, index) => keys.indexOf(keys[index] ?? "") === index);
}

const atom = "[a-z0-9!#$%&'*+/=?^_`{|}~-]+";
const label = "[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?";
const addressPattern = new RegExp(`^(?=.{1,64}@)${atom}(\\.${atom})*@(${label}\\.)+${label}$`, "i");

/** Lengths follow RFC 5321. The mail server makes the final decision. */
export const isAddress = (value: string) => value.length <= 254 && addressPattern.test(value);

// Below such a mark it is unclear whether a declaration belongs to this mail.
// It is a signature delimiter or a line such as "-----Original Message-----".
const boundary = /^(--|-{2,}\s*[^\s|-][^|]*-{2,})$/;

/** Reads the declaration on the last line of newly written text. Quoted lines never count. */
export function readDeclaration(body: string) {
  const lines = body.trimEnd().split(/\r?\n/);
  const status = declarationLine.exec(lines.at(-1) ?? "")?.[1] as TaskStatus | undefined;
  const written = (status ? lines.slice(0, -1) : lines).filter(
    (line) => line.trim() && !line.trimStart().startsWith(">"),
  );
  return {
    status,
    signed: lines.some((line) => boundary.test(line.trim())),
    hasText: written.some((line) => !declarationLine.test(line.trim())),
    misplaced: written.some((line) => declarationLine.test(line.trim())),
  };
}

export function checkDraft(form: DraftForm, reply: boolean) {
  const problems: Partial<Record<DraftField, DraftProblem>> = {};
  const to = parseAddresses(form.to);
  if (!to.length) problems.to = "required";
  else if (!to.every(isAddress)) problems.to = "address";
  if (!parseAddresses(form.cc).every(isAddress)) problems.cc = "address";
  if (form.kind === "task" && !taskIdPattern.test(form.taskId.trim())) problems.taskId = "taskId";
  if (!form.subject.trim()) problems.subject = "required";
  else if (taskIdInSubject.test(form.subject)) problems.subject = "subjectHasId";

  const { status, signed, hasText, misplaced } = readDeclaration(form.body);
  if (!form.body.trim()) problems.body = "required";
  else if (form.kind === "task") {
    if (signed) problems.body = "signature";
    else if (misplaced) problems.body = "declarationPosition";
    else if (reply && !status) problems.body = "declarationMissing";
    else if (!hasText) problems.body = "bodyOnlyDeclaration";
    else if (!reply && status && status !== "Pending") problems.body = "declarationNotPending";
  }
  return problems;
}

/** The exact subject and body that will be sent. */
export function finishDraft(form: DraftForm, reply: boolean) {
  const subject = form.subject.trim();
  const body = form.body.trimEnd();
  if (form.kind === "general") return { subject: `${reply ? "Re: " : ""}${subject}`, body };
  return {
    subject: `${reply ? "Re: " : ""}[${form.taskId.trim()}] ${subject}`,
    // A new request has no other valid declaration. A reply always states its own.
    body: reply || readDeclaration(body).status ? body : `${body}\n\n(Status: Pending)`,
  };
}

/** `crypto.randomUUID` is unavailable on plain HTTP addresses. */
export function newSendKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
