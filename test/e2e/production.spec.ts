import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const origin = "http://127.0.0.1:43158";
const dist = fileURLToPath(new URL("../../apps/web/dist/", import.meta.url));

test("a production build shows the server build instead of the workspace", async ({ page }) => {
  const hosts = new Set<string>();
  page.on("request", (request) => {
    if (!request.url().startsWith("data:")) hosts.add(new URL(request.url()).origin);
  });
  for (const path of ["/mail/inbox", "/admin/tasks?as=agent"]) {
    await page.goto(origin + path);
    await expect(page.getByRole("definition")).toHaveCount(2);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("navigation")).toHaveCount(0);
  }
  expect([...hosts]).toEqual([origin]);
});

test("a production build contains no sample data", () => {
  const files = readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile() && /\.(js|css|html|json|map)$/.test(file.name))
    .map((file) => readFileSync(`${file.parentPath}/${file.name}`, "utf8"));
  expect(files.length).toBeGreaterThan(2);
  for (const file of files) expect(file).not.toMatch(/example\.com|T-01JQ3V6KZ8|받은편지함/);
});
