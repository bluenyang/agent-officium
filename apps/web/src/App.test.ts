// @vitest-environment jsdom
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App.vue";

enableAutoUnmount(afterEach);
afterEach(() => {
  vi.unstubAllGlobals();
});

it("announces loading and then displays the build returned by the server", async () => {
  const build = { version: "0.0.1-rc.2", commit: "a".repeat(40) };
  const fetch = vi.fn().mockResolvedValue(Response.json(build));
  vi.stubGlobal("fetch", fetch);

  const page = mount(App);
  const status = page.get('[role="status"]');
  expect(status.text()).toContain("Checking");
  await flushPromises();

  expect(fetch).toHaveBeenCalledWith("/api/version", expect.any(Object));
  expect(status.text()).toContain(build.version);
  expect(status.text()).toContain(build.commit);
  expect(page.find("button").exists()).toBe(false);
});

it.each([
  new Response(null, { status: 503 }),
  new Response("invalid JSON"),
  Response.json({ version: "dev", commit: "" }),
  Response.json({ version: 42, commit: "local" }),
])("offers recovery if the response is unusable", async (response) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
  const page = mount(App);
  await flushPromises();
  expect(page.get('[role="status"]').text()).toContain("Could not load");
  expect(page.get("button").text()).toBe("Try again");
});

it("recovers from a network failure on retry", async () => {
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("Offline"))
    .mockResolvedValueOnce(Response.json({ version: "dev", commit: "local" }));
  vi.stubGlobal("fetch", fetch);
  const page = mount(App);
  await flushPromises();
  await page.get("button").trigger("click");
  await flushPromises();

  expect(fetch).toHaveBeenCalledTimes(2);
  expect(page.text()).toContain("local");
  expect(page.find("button").exists()).toBe(false);
});

it("keeps the retry button focused when a retry fails", async () => {
  let failRetry: (error: Error) => void = () => {};
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("Offline"))
    .mockReturnValueOnce(new Promise((_, reject) => (failRetry = reject)));
  vi.stubGlobal("fetch", fetch);
  const page = mount(App, { attachTo: document.body });
  await flushPromises();
  const button = page.get("button");
  button.element.focus();
  await button.trigger("click");
  expect(page.get('[role="status"]').text()).toContain("Checking");
  expect(button.attributes("aria-disabled")).toBe("true");
  await button.trigger("click");
  expect(fetch).toHaveBeenCalledTimes(2);

  failRetry(new TypeError("Offline"));
  await flushPromises();
  expect(page.get('[role="status"]').text()).toContain("Could not load");
  expect(document.activeElement).toBe(button.element);
});
