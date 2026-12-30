// @vitest-environment jsdom
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import type { Component } from "vue";
import { createMemoryHistory } from "vue-router";
import ComposeView from "./ComposeView.vue";
import MailboxView from "./MailboxView.vue";
import { sampleSource } from "../data/sample";
import { sourceKey, type WorkspaceSource } from "../data/source";
import { createWorkspaceRouter } from "../router";

enableAutoUnmount(afterEach);

async function open(
  view: Component,
  path: string,
  changes: Partial<WorkspaceSource>,
  box?: string,
) {
  const router = createWorkspaceRouter(createMemoryHistory());
  await router.push(path);
  document.body.innerHTML = '<main id="main"></main>';
  const page = mount(view, {
    props: { account: { address: "planner@example.com", operator: true }, box },
    global: {
      plugins: [router],
      provide: { [sourceKey as symbol]: { ...sampleSource({ operator: true }), ...changes } },
    },
    attachTo: "#main",
  });
  await flushPromises();
  return page;
}
const button = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>("button")]
    .filter((item) => item.textContent?.trim() === name)
    .at(-1)!;

it("retries a failed list with the same filters and keeps the focus on the page", async () => {
  const mailbox = vi
    .fn(sampleSource({ operator: true }).mailbox)
    .mockRejectedValueOnce(new TypeError("Offline"))
    .mockRejectedValueOnce(new TypeError("Offline"));
  const page = await open(MailboxView, "/mail/inbox?status=Done", { mailbox }, "inbox");
  const retry = button("다시 시도");
  retry.focus();
  retry.click();
  await flushPromises();
  expect(mailbox).toHaveBeenCalledTimes(2);
  expect(document.activeElement).toBe(retry);
  retry.click();
  await flushPromises();
  expect(mailbox.mock.calls[2]).toEqual(mailbox.mock.calls[0]);
  expect(mailbox.mock.calls[2]?.[1]).toMatchObject({ status: "Done" });
  expect(page.findAll(".ao-results > li")).toHaveLength(2);
  expect(document.activeElement).toBe(page.get("h1").element);
});

it("sends once per activation and keeps the key until the draft changes", async () => {
  const failures: ((error: Error) => void)[] = [];
  const send = vi.fn(() => new Promise<never>((_, reject) => failures.push(reject)));
  const page = await open(ComposeView, "/mail/compose?to=worker@example.com", {
    send,
    checkRecipients: async (addresses) => ({ unknown: [], assignable: addresses }),
  });
  const review = async () => {
    await page.get("form").trigger("submit");
    await flushPromises();
  };
  const submit = async () => {
    button("보내기").click();
    button("보내기").click();
    await flushPromises();
  };
  const fail = async () => {
    failures.pop()?.(new TypeError("Offline"));
    await flushPromises();
    expect(document.body.textContent).toContain("중복으로 발송되지 않습니다");
  };
  await page.get("[name=subject]").setValue("Report");
  await page.get("[name=body]").setValue("Please check page 3.");
  await review();
  await submit();
  expect(send).toHaveBeenCalledTimes(1);
  await fail();
  await submit();
  await fail();
  button("계속 작성").click();
  await flushPromises();
  await page.get("[name=body]").setValue("Please check page 4.");
  await review();
  await submit();

  const keys = (send.mock.calls as unknown as [unknown, string][]).map(([, key]) => key);
  expect(keys).toHaveLength(3);
  expect(keys[1]).toBe(keys[0]);
  expect(keys[2]).not.toBe(keys[0]);
});

it("drops an open confirmation when the draft changes to another mail", async () => {
  const page = await open(ComposeView, "/mail/compose?to=analyst@example.com", {});
  await page.get("[name=subject]").setValue("Report");
  await page.get("[name=body]").setValue("Please check page 3.");
  await page.get("form").trigger("submit");
  await flushPromises();
  expect(document.querySelector("[role=dialog]")).not.toBeNull();
  await page.vm.$router.push("/mail/compose?to=writer@example.com");
  await flushPromises();
  expect(document.querySelector("[role=dialog]")).toBeNull();
  expect(page.get<HTMLInputElement>("[name=to]").element.value).toBe("writer@example.com");
  expect(page.get<HTMLTextAreaElement>("[name=body]").element.value).toBe("");
});
