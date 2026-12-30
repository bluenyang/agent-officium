import { expect, test } from "@playwright/test";

test("renders the build served through the Vite proxy", async ({ page, request }) => {
  const result = await request.get("/api/version");
  expect(result.ok()).toBe(true);
  const { version, commit } = await result.json();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Agent Officium" })).toBeVisible();
  await expect(page.getByRole("definition")).toHaveText([version, commit]);
});

test("a keyboard user can recover after a failed request", async ({ page }) => {
  await page.route("**/api/version", (route) => route.fulfill({ status: 503 }), { times: 2 });
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("Could not load");
  await page.keyboard.press("Tab");
  const retry = page.getByRole("button", { name: "Try again" });
  await expect(retry).toBeFocused();
  const failedRetry = page.waitForResponse("**/api/version");
  await page.keyboard.press("Enter");
  await failedRetry;
  await expect(page.getByRole("status")).toContainText("Could not load");
  await expect(retry).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("definition")).toHaveCount(2);
  await expect(retry).toBeHidden();
});

test("a full Git SHA fits on a small screen", async ({ page }) => {
  const commit = "a".repeat(40);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.route("**/api/version", (route) =>
    route.fulfill({
      json: { version: "0.0.1-rc.1", commit },
    }),
  );
  await page.goto("/");
  const value = page.getByRole("definition").last();
  await expect(value).toHaveText(commit);
  expect(await value.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});

test("Nuxt UI controls keep the design system styles", async ({ page }) => {
  await page.route("**/api/version", (route) => route.fulfill({ status: 503 }));
  await page.goto("/");
  const retry = page.getByRole("button", { name: "Try again" });
  await expect(retry).toHaveCSS("border-radius", "8px");
  await expect(retry).toHaveCSS("font-weight", "700");
  await expect(retry).toHaveCSS("font-size", "14px");
  await expect(retry).toHaveCSS("background-color", "rgb(39, 77, 204)");
  expect((await retry.boundingBox())?.height).toBeGreaterThanOrEqual(44);
});
