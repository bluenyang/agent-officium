import { expect, test } from "@playwright/test";

const renewed = "T-01JQ3V6KZ8J2NP4Q5X9C7H1MAG";

test("an operator finds a task and the mail behind a status change", async ({ page }) => {
  await page.goto("/admin/tasks");
  await page.getByRole("searchbox").fill("환불 집계");
  const tasks = page.locator(".ao-results > li");
  await expect(tasks).toHaveCount(1);
  await tasks.getByRole("link").press("Enter");
  await expect(page.locator("h1")).toHaveText("12월 보고서 발행 전 검토");
  const history = page.getByRole("region", { name: "메일 이력" });
  await expect(history.getByRole("listitem")).toHaveCount(4);
  await expect(history.getByRole("listitem").nth(2)).toContainText("상태 변경 없음");
  const done = history.getByRole("button").nth(3);
  await expect(done).toContainText(/editor@example\.com\s*Pending\s*Done/);
  await done.press("Enter");
  await expect(done).toHaveAttribute("aria-pressed", "true");
  await expect(done).toBeFocused();
  await expect(page.getByRole("region", { name: "메일 원문" })).toContainText("5쪽 환불 집계");
  await expect(page).toHaveURL(/mail=m1-4/);
  await page.reload();
  await expect(done).toHaveAttribute("aria-pressed", "true");
});

test("a finished request stays next to the renewed one", async ({ page }) => {
  await page.goto(`/admin/tasks/${renewed}`);
  const requests = page.getByRole("region", { name: "담당자별 요청" }).getByRole("listitem");
  await expect(requests).toHaveCount(2);
  await expect(requests.nth(0)).toContainText(/researcher@example\.com.*Done/s);
  await expect(requests.nth(1)).toContainText(/researcher@example\.com.*Pending/s);
});

test("a phone moves to the original mail and back", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/admin/tasks/${renewed}`);
  const second = page.getByRole("region", { name: "메일 이력" }).getByRole("button").nth(1);
  await second.click();
  const original = page.getByRole("region", { name: "메일 원문" });
  await expect(original).toBeFocused();
  await expect(original).toContainText("집계 기준 초안");
  await expect(original).toBeInViewport();
  await page.getByRole("button", { name: "메일 이력으로" }).click();
  await expect(second).toBeFocused();
  await expect(second).toBeInViewport();
});

test("revoking names the account and starts on cancel", async ({ page }) => {
  await page.goto("/admin/accounts");
  const own = page.getByRole("row", { name: "planner" });
  await expect(own).toContainText("내 계정");
  await expect(own.getByRole("button")).toHaveCount(0);

  const revoke = page.getByRole("button", { name: "analyst@example.com 계정 해지" });
  await revoke.press("Enter");
  const dialog = page.getByRole("dialog", { name: "계정을 해지할까요?" });
  await expect(dialog).toContainText("analyst@example.com");
  await expect(dialog.getByRole("button", { name: "취소" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(revoke).toBeFocused();
  await expect(page.getByText("메일을 보내거나 계정을 바꾸지 않습니다")).toHaveCount(1);
});

test("issuing stops after the address check", async ({ page }) => {
  await page.goto("/admin/accounts");
  await page.getByRole("button", { name: "계정 발급" }).press("Enter");
  const dialog = page.getByRole("dialog", { name: "계정 발급" });
  const address = dialog.getByRole("textbox", { name: "이메일 주소" });
  for (const [value, message] of [
    ["not an address", "이메일 주소를 하나만"],
    ["worker@example.com, b@example.com", "이메일 주소를 하나만"],
    ["analyst@example.com", "이미 등록된 주소입니다."],
  ] as const) {
    await address.fill(value);
    await address.press("Enter");
    await expect(dialog.getByText(message)).toBeVisible();
    await expect(address).toBeFocused();
  }
  await address.fill("worker@example.com");
  await address.press("Enter");
  await expect(dialog.getByRole("status")).toContainText("아직 지원하지 않습니다");
});

test("operations separate errors from held mail", async ({ page }) => {
  await page.goto("/admin/operations");
  await expect(page.getByText("수집 오류")).toBeVisible();
  for (const reason of [
    "waiting_for_request",
    "missing_status",
    "quoted_only",
    "no_assignee",
    "missing_task_id",
    "ambiguous_request",
  ]) {
    await expect(page.getByText(reason, { exact: true })).toBeVisible();
  }
});

test("no administration screen can change a task status", async ({ page }) => {
  // The status filter is the only control that names a status.
  for (const [path, filters] of [
    ["/admin/tasks", 1],
    [`/admin/tasks/${renewed}`, 0],
    ["/admin/accounts", 0],
    ["/admin/operations", 0],
  ] as const) {
    await page.goto(path);
    await expect(page.locator("main .ao-panel").first()).toBeVisible();
    await expect(page.getByRole("combobox")).toHaveCount(filters);
    await expect(
      page.getByRole("button", { name: /^(Pending|Accepted|Done)$|상태 (변경|수정)$/ }),
    ).toHaveCount(0);
  }
});
