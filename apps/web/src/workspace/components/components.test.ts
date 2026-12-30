// @vitest-environment jsdom
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import AppButton from "./AppButton.vue";
import MailContent from "./MailContent.vue";
import StatusBadge from "./StatusBadge.vue";
import TaskIdLine from "./TaskIdLine.vue";
import TransportLabel from "./TransportLabel.vue";
import type { Mail } from "../data/source";

enableAutoUnmount(afterEach);
afterEach(() => vi.unstubAllGlobals());

const id = "T-01JQ3V6KZ8J2NP4Q5X9C7H1MAB";

it.each(["Pending", "Accepted", "Done"] as const)("shows %s as text without an icon", (status) => {
  const badge = mount(StatusBadge, { props: { status } });
  expect(badge.text()).toBe(status);
  // Done also covers failure and cancellation, so nothing may suggest success.
  expect(badge.element.children).toHaveLength(0);
});

it.each([
  ["queued", "대기"],
  ["submitted", "제출됨"],
  ["retrying", "재시도 중"],
  ["failed", "실패"],
] as const)("names the transport state %s", (state, label) => {
  const transport = mount(TransportLabel, { props: { state } });
  expect(transport.text()).toBe(label);
  expect(transport.find(".ao-badge").exists()).toBe(false);
});

it("copies the full Task ID", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const line = mount(TaskIdLine, { props: { id } });
  await line.get("button").trigger("click");
  await flushPromises();
  expect(writeText).toHaveBeenCalledWith(id);
  expect(line.get('[role="status"]').text()).toBe("복사했습니다.");
});

it("selects the Task ID for manual copying if the clipboard is unavailable", async () => {
  vi.stubGlobal("navigator", {});
  const line = mount(TaskIdLine, { props: { id }, attachTo: document.body });
  await line.get("button").trigger("click");
  await flushPromises();
  expect(line.get('[role="status"]').text()).toContain("직접 복사");
  expect(getSelection()?.toString()).toBe(id);
});

it("shows markup in a mail as text", () => {
  const text = '<img src="x" onerror="alert(1)"><b>bold</b>';
  const mail: Mail = {
    id: "m1",
    from: "worker@example.com",
    to: ["planner@example.com"],
    cc: [],
    subject: text,
    originalSubject: text,
    body: text,
    excerpt: text,
    at: "2026-12-30T09:00:00+09:00",
    read: true,
    attachments: [{ name: text, size: 1 }],
    quoted: { from: "planner@example.com", body: text },
  };
  const content = mount(MailContent, { props: { mail } });
  expect(content.find("img, b").exists()).toBe(false);
  expect(content.text().split(text).length - 1).toBeGreaterThanOrEqual(4);
});

it("ignores a busy button without removing it from the keyboard order", async () => {
  const button = mount(AppButton, {
    props: { type: "submit", busy: true },
    slots: { default: "Send" },
  });
  await button.trigger("click");
  expect(button.emitted("click")).toBeUndefined();
  expect(button.attributes("aria-disabled")).toBe("true");
  expect(button.attributes("disabled")).toBeUndefined();
});
