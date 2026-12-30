import { expect, it } from "vitest";
import { checkDraft, finishDraft, newSendKey, parseAddresses, type DraftForm } from "./draft";

const id = "T-01JQ3V6KZ8J2NP4Q5X9C7H1MAB";
const draft = (changes: Partial<DraftForm> = {}): DraftForm => ({
  kind: "task",
  to: "worker@example.com",
  cc: "",
  taskId: id,
  subject: "Check the report",
  body: "Please check page 3.",
  ...changes,
});

it("splits addresses and drops duplicates", () => {
  expect(parseAddresses(" a@example.com, b@example.com;\nA@Example.com ,")).toEqual([
    "a@example.com",
    "b@example.com",
  ]);
});

it("accepts a complete request and a complete reply", () => {
  expect(checkDraft(draft(), false)).toEqual({});
  expect(checkDraft(draft({ body: "I will.\n\n(Status: Accepted)\n" }), true)).toEqual({});
  expect(checkDraft(draft({ body: "I will.\r\n(Status: Accepted) \r\n\r\n" }), true)).toEqual({});
});

it.each([
  [{ to: "" }, { to: "required" }],
  [{ to: "worker" }, { to: "address" }],
  [{ to: ".worker@example.com" }, { to: "address" }],
  [{ to: "a..b@example.com" }, { to: "address" }],
  [{ to: "a:b@example.com" }, { to: "address" }],
  [{ to: "worker@host..com" }, { to: "address" }],
  [{ to: "worker@-bad.com" }, { to: "address" }],
  [{ to: `${"a".repeat(65)}@example.com` }, { to: "address" }],
  [{ cc: "a@example.com b@example.com" }, { cc: "address" }],
  [{ subject: "  " }, { subject: "required" }],
  [{ subject: `[${id}] Check` }, { subject: "subjectHasId" }],
  [{ taskId: "T-1" }, { taskId: "taskId" }],
  [{ taskId: id.replace("0", "8") }, { taskId: "taskId" }],
  [{ taskId: id.replace("Q", "U") }, { taskId: "taskId" }],
  [{ body: " \n" }, { body: "required" }],
  [{ body: "Please check.\n-- \nplanner" }, { body: "signature" }],
  [{ body: "Done.\n(Status: Done)" }, { body: "declarationNotPending" }],
] as const)("rejects a new request with %o", (changes, problems) => {
  expect(checkDraft(draft(changes), false)).toEqual(problems);
});

it.each([
  ["No declaration", "declarationMissing"],
  ["Text\n\n> (Status: Done)", "declarationMissing"],
  ["> Text\n> (Status: Done)", "declarationMissing"],
  ["Text\n(Status: done)", "declarationMissing"],
  ["Text (Status: Done)", "declarationMissing"],
  ["Text\n (Status: Done)", "declarationPosition"],
  ["Text\n(Status:Done)", "declarationMissing"],
  ["Text\n-- \n(Status: Done)", "signature"],
  ["Text\n-----Original Message----- \n(Status: Done)", "signature"],
  ["Text\n---------- Forwarded message ---------\n(Status: Done)", "signature"],
  ["Text\n(Status: Done)\n-- \nworker", "signature"],
  ["(Status: Done)\nMore text", "declarationPosition"],
  ["(Status: Accepted)\nText\n(Status: Done)", "declarationPosition"],
  ["(Status: Done)", "bodyOnlyDeclaration"],
])("rejects the reply %j", (body, problem) => {
  expect(checkDraft(draft({ body }), true)).toEqual({ body: problem });
});

it("accepts rules and tables made of dashes", () => {
  const body = "Text\n-----\n| a | b |\n--- | ---\n(Status: Done)";
  expect(checkDraft(draft({ body }), true)).toEqual({});
});

it("does not require a Task ID or declaration for general mail", () => {
  const form = draft({ kind: "general", taskId: "" });
  expect(checkDraft(form, false)).toEqual({});
  expect(finishDraft(form, false)).toEqual({ subject: form.subject, body: form.body });
  expect(finishDraft(form, true).subject).toBe(`Re: ${form.subject}`);
});

it("adds Pending to a new request once and never completes a reply", () => {
  const body = `${draft().body}\n\n(Status: Pending)`;
  expect(finishDraft(draft(), false)).toEqual({ subject: `[${id}] Check the report`, body });
  expect(finishDraft(draft({ body }), false).body).toBe(body);
  expect(finishDraft(draft({ body: "I will.\n(Status: Accepted)" }), true)).toEqual({
    subject: `Re: [${id}] Check the report`,
    body: "I will.\n(Status: Accepted)",
  });
});

it("creates a different key for each mail", () => {
  expect(newSendKey()).toMatch(/^[0-9a-f]{32}$/);
  expect(newSendKey()).not.toBe(newSendKey());
});
