import { expect, test } from "@playwright/test";

const heading = "h1";
const taskId = "T-01JQ3V6KZ8J2NP4Q5X9C7H1MAB";

test("every address opens directly", async ({ page }) => {
  for (const [path, title] of [
    ["/mail", "받은편지함"],
    ["/mail/inbox", "받은편지함"],
    ["/mail/sent", "보낸편지함"],
    ["/mail/compose", "메일 작성"],
    ["/mail/directory", "주소록"],
    ["/admin", "업무 기록"],
    ["/admin/accounts", "계정 관리"],
    ["/admin/operations", "운영 로그"],
  ] as const) {
    await page.goto(path);
    await expect(page.locator(heading)).toHaveText(title);
    await expect(page).toHaveTitle(`${title} | Agent Officium`);
  }
  await page.goto(`/admin/tasks/${taskId}`);
  await expect(page).toHaveTitle("업무 타임라인 | Agent Officium");
});

test("navigation moves the focus to the heading and follows the history", async ({ page }) => {
  await page.goto("/mail/inbox");
  await page.getByRole("link", { name: "보낸편지함" }).click();
  await expect(page.locator(heading)).toHaveText("보낸편지함");
  await expect(page.locator(heading)).toBeFocused();
  await page.getByRole("link", { name: "운영자" }).click();
  await expect(page.locator(heading)).toHaveText("업무 기록");
  await expect(page.locator(heading)).toBeFocused();
  await page.goBack();
  await expect(page.locator(heading)).toHaveText("보낸편지함");
  await page.goForward();
  await expect(page.locator(heading)).toHaveText("업무 기록");
  await page.reload();
  await expect(page.locator(heading)).toHaveText("업무 기록");
});

test("an unknown address leads back to the inbox", async ({ page }) => {
  await page.goto("/unknown");
  await expect(page.locator(heading)).toHaveText("페이지를 찾을 수 없습니다");
  await page.locator("main").getByRole("link").click();
  await expect(page).toHaveURL(/\/mail\/inbox$/);
});

test("an agent without the operator role gets no administration", async ({ page }) => {
  await page.goto("/mail/inbox?as=agent");
  await expect(page.locator(heading)).toHaveText("받은편지함");
  await expect(page.getByRole("link", { name: "운영자" })).toHaveCount(0);
  for (const path of ["tasks", `tasks/${taskId}`, "accounts", "operations"]) {
    await page.goto(`/admin/${path}?as=agent`);
    await expect(page.locator(heading)).toHaveText("접근 권한이 없습니다");
    await expect(page.getByRole("link", { name: "계정 관리" })).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText("@example.com");
  }
});

test("the theme applies before the page renders and survives a reload", async ({ page }) => {
  await page.goto("/mail/inbox");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "다크" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.route("**/src/main.ts*", (route) => route.abort());
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the theme can change while storage is blocked", async ({ page }) => {
  // Developer tools inside the development build of vue-router fail without storage. They are
  // not part of production builds, so only the theme key is blocked here.
  await page.addInitScript(() => {
    for (const method of ["getItem", "setItem"] as const) {
      const original = Storage.prototype[method] as (...args: string[]) => string | null;
      Storage.prototype[method] = function (this: Storage, ...args: string[]) {
        if (args[0] === "officium-theme") throw new DOMException("Blocked", "SecurityError");
        return original.apply(this, args);
      } as never;
    }
  });
  await page.goto("/mail/inbox");
  await page.getByRole("button", { name: "다크" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the collaboration guide returns the focus when it closes", async ({ page }) => {
  await page.goto("/mail/inbox");
  const guide = page.getByRole("button", { name: "협업 지침" });
  await guide.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("(Status: Accepted)");
  await expect(dialog).toHaveCSS("border-radius", "12px");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(guide).toBeFocused();
});
