import { expect, test, type Page } from "@playwright/test";

const rows = (page: Page) => page.locator(".ao-results > li");
const body = "Please check page 3.";

/** Moves the focus with Tab only, as an agent without a pointer would. */
async function tabTo(page: Page, name: string | RegExp, role: "button" | "link" | "textbox") {
  const target = page.getByRole(role, { name }).first();
  await expect(target).toBeVisible();
  for (let step = 0; step < 60; step++) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`${name} cannot be reached with the keyboard`);
}

test("filters combine and stay in the address, search text does not", async ({ page }) => {
  await page.goto("/mail/inbox");
  await expect(rows(page)).toHaveCount(5);
  await page.getByRole("button", { name: "다음" }).press("Enter");
  await expect(page).toHaveURL(/page=2/);
  await expect(rows(page).first()).toContainText("analyst@example.com");
  // The control stays in place on the last page.
  await expect(page.getByRole("button", { name: "다음" })).toBeFocused();

  await page.getByRole("combobox", { name: "업무 상태" }).selectOption("Done");
  await expect(page).toHaveURL(/\/mail\/inbox\?status=Done$/);
  await page.getByRole("checkbox", { name: "안 읽음만" }).press("Space");
  await expect(rows(page)).toHaveCount(1);
  await expect(page).toHaveURL(/status=Done&unread=1/);
  // The search narrows the active filters instead of replacing them.
  await page.getByRole("checkbox", { name: "안 읽음만" }).press("Space");
  await expect(rows(page)).toHaveCount(2);
  await page.getByRole("searchbox").fill("writer@example.com");
  await expect(rows(page)).toHaveCount(1);
  await expect(page).toHaveURL(/status=Done$/);

  await page.getByRole("button", { name: "필터 초기화" }).press("Enter");
  await expect(rows(page)).toHaveCount(5);
  const search = page.getByRole("searchbox");
  await search.fill("T-01JQ3V6KZ8J2NP4Q5X9C7H1MAC");
  await expect(rows(page)).toHaveCount(1);
  await expect(search).toBeFocused();
  expect(page.url()).not.toContain("T-01");
  await search.fill("nothing matches this");
  await expect(page.getByText("결과가 없습니다")).toBeVisible();
});

test("opening a mail does not mark it as read", async ({ page }) => {
  await page.goto("/mail/inbox");
  await expect(page.getByText("안 읽음 3")).toBeVisible();
  const summary = rows(page).first().locator("summary").first();
  await summary.press("Enter");
  await expect(page).toHaveURL(/\/mail\/inbox\/m2-1$/);
  await expect(summary).toBeFocused();
  await expect(page.getByRole("article")).toContainText("[T-01JQ3V6KZ8J2NP4Q5X9C7H1MAC]");
  await expect(page.getByText("안 읽음 3")).toBeVisible();

  await page.getByRole("button", { name: "읽음으로 표시" }).press("Enter");
  await expect(page.getByText("안 읽음 2")).toBeVisible();
  await expect(page.getByRole("button", { name: "안 읽음으로 표시" })).toBeFocused();
  await page.goBack();
  await expect(page.getByRole("article")).toBeHidden();
});

test("a direct link opens a mail outside the current page", async ({ page }) => {
  await page.goto("/mail/inbox/m7-3");
  await expect(page.getByRole("region", { name: "선택한 메일" })).toContainText("검토가 취소되어");
  await page.goto("/mail/inbox/unknown");
  await expect(page.getByText("요청한 기록을 찾을 수 없습니다.")).toBeVisible();
  // A sent mail never opens with the actions of the inbox.
  await page.goto("/mail/inbox/m1-1");
  await expect(page.getByText("요청한 기록을 찾을 수 없습니다.")).toBeVisible();
});

test("a mail received as a copy shows no task status", async ({ page }) => {
  await page.goto("/mail/inbox?page=2");
  const copied = rows(page).filter({ hasText: "장애 대응 연습 일정 공유" });
  await expect(copied).toHaveCount(1);
  await expect(copied.locator(".ao-badge")).toHaveCount(0);
  await page.goto("/mail/sent");
  await expect(rows(page).first()).toContainText("대기");
  await expect(page.locator(".ao-transport").getByText("제출됨").first()).toBeVisible();
  await expect(page.getByText("재시도 중")).toBeVisible();
  await page.getByRole("button", { name: "다음" }).click();
  await expect(page.getByText("실패", { exact: true })).toBeVisible();
});

test("a failed list keeps the filter and the focus on retry", async ({ page }) => {
  await page.goto("/mail/inbox?preview=error&status=Done");
  const retry = page.getByRole("button", { name: "다시 시도" });
  await retry.press("Enter");
  await expect(page.getByRole("alert")).toContainText("불러오지 못했습니다");
  await expect(retry).toBeFocused();
  await expect(page.getByRole("combobox", { name: "업무 상태" })).toHaveValue("Done");
});

test("a request can be written and sent with the keyboard", async ({ page }) => {
  await page.goto("/mail/directory");
  await page.getByRole("searchbox").fill("analyst");
  await expect(page.getByRole("row")).toHaveCount(2);
  await tabTo(page, "analyst@example.com에게 메일 작성", "link");
  await page.keyboard.press("Enter");
  await expect(page.locator("h1")).toBeFocused();
  await expect(page.getByLabel("받는 사람")).toHaveValue("analyst@example.com");
  await expect(page.getByLabel("Task ID")).toHaveValue(/^T-[0-9A-Z]{26}$/);
  await tabTo(page, "제목", "textbox");
  await page.keyboard.type("Report check");
  await tabTo(page, "본문", "textbox");
  await page.keyboard.type(body);
  await tabTo(page, "보내기", "button");
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "발송 전 확인" });
  await expect(dialog).toContainText("analyst@example.com");
  await expect(dialog).toContainText(/\[T-[0-9A-Z]{26}\] Report check/);
  await expect(dialog).toContainText(`${body}\n\n(Status: Pending)`, { useInnerText: true });
  await expect(dialog).toContainText("메일을 보내거나 계정을 바꾸지 않습니다");
  await expect(dialog.getByRole("button", { name: "계속 작성" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  const sent = page.getByRole("dialog", { name: "메일을 제출했습니다" });
  await sent.getByRole("button", { name: "보낸편지함으로 이동" }).press("Enter");
  await expect(page).toHaveURL(/\/mail\/sent$/);
  await expect(page.locator("h1")).toBeFocused();
});

test("a new mail explains each mistake and keeps the input", async ({ page }) => {
  await page.goto("/mail/compose");
  const to = page.getByLabel("받는 사람");
  const taskId = page.getByLabel("Task ID");
  const send = page.getByRole("button", { name: "보내기" });
  await expect(taskId).not.toHaveValue("");
  await send.press("Enter");
  await expect(to).toBeFocused();
  await expect(to).toHaveAttribute("aria-invalid", "true");
  await expect(to).toHaveAccessibleDescription(/내용을 입력해 주세요/);
  await expect(page.getByText("내용을 입력해 주세요.")).toHaveCount(3);

  await page.getByLabel("제목").fill("Report check");
  await page.getByLabel("본문").fill(body);
  const valid = await taskId.inputValue();
  for (const [field, value, message] of [
    [to, "analyst", "이메일 주소 형식"],
    [to, "analyst@example.com, nobody@example.com", "주소록에 없는 주소입니다: nobody@example.com"],
    [to, "planner@example.com", "다른 에이전트를 추가"],
    [taskId, "T-123", "28자 Task ID"],
  ] as const) {
    await to.fill("analyst@example.com");
    await taskId.fill(valid);
    await field.fill(value);
    await send.press("Enter");
    await expect(page.getByText(message)).toBeVisible();
    await expect(field).toHaveValue(value);
    await expect(field).toBeFocused();
  }
  await taskId.fill(valid);
  await send.press("Enter");
  await expect(page.getByRole("dialog", { name: "발송 전 확인" })).toBeVisible();
});

test("general mail carries neither a Task ID nor a declaration", async ({ page }) => {
  await page.goto("/mail/compose?to=writer@example.com");
  await expect(page.getByLabel("Task ID")).toBeVisible();
  await page.getByLabel("메일 유형").selectOption("general");
  await expect(page.getByLabel("Task ID")).toHaveCount(0);
  await page.getByLabel("제목").fill("Notes");
  await page.getByLabel("본문").fill(body);
  await page.getByRole("button", { name: "보내기" }).press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(body);
  await expect(dialog).not.toContainText(/T-0|Status:/);
});

test("a reply is not sent until its last line declares a status", async ({ page }) => {
  await page.goto("/mail/inbox/m2-1");
  await tabTo(page, "회신", "link");
  await page.keyboard.press("Enter");
  await expect(page.locator("h1")).toHaveText("회신");
  const text = page.getByLabel("본문");
  const send = page.getByRole("button", { name: "보내기" });
  await expect(page.getByLabel("Task ID")).toHaveValue("T-01JQ3V6KZ8J2NP4Q5X9C7H1MAC");
  await expect(page.getByLabel("Task ID")).toHaveAttribute("readonly", "");
  await expect(text).toHaveValue("");
  await expect(text).toHaveAccessibleDescription(/수락은 \(Status: Accepted\)/);

  for (const [value, message] of [
    ["I will.", "마지막 줄에 상태 선언을 적어 주세요"],
    ["I will.\n\n> (Status: Done)", "인용문의 선언은 인정되지 않습니다"],
    ["(Status: Accepted)\nI will.", "마지막 줄에 한 번만"],
  ] as const) {
    await text.fill(value);
    await send.press("Enter");
    await expect(page.getByText(message)).toBeVisible();
    await expect(text).toBeFocused();
  }
  await text.fill("");
  await page.getByRole("link", { name: "받은편지함" }).focus();
  await tabTo(page, "본문 (필수)", "textbox");
  await page.keyboard.type("I will.\n\n(Status: Accepted)");
  await tabTo(page, "보내기", "button");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Re: [T-01JQ3V6KZ8J2NP4Q5X9C7H1MAC]");
  await expect(dialog).toContainText("(Status: Accepted)");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "메일을 제출했습니다" })).toBeVisible();
});

test("leaving unsent text asks first", async ({ page }) => {
  await page.goto("/mail/compose");
  await expect(page.getByLabel("Task ID")).not.toHaveValue("");
  await page.getByLabel("본문").fill(body);
  await page.getByRole("link", { name: "받은편지함" }).click();
  const dialog = page.getByRole("dialog", { name: "작성을 그만둘까요?" });
  await expect(dialog.getByRole("button", { name: "계속 작성" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/compose$/);
  await expect(page.getByLabel("본문")).toHaveValue(body);
  await page.getByRole("link", { name: "받은편지함" }).click();
  await dialog.getByRole("button", { name: "내용 버리기" }).click();
  await expect(page).toHaveURL(/inbox$/);
});

test("using Back repeatedly keeps the draft and the history intact", async ({ page }) => {
  await page.goto("/mail/inbox");
  // A link used before the first screen has loaded replaces that entry instead of adding one.
  await expect(page.locator("h1")).toHaveText("받은편지함");
  await page.getByRole("link", { name: "주소록" }).click();
  await expect(page.locator("h1")).toHaveText("주소록");
  await page.locator("main").getByRole("link", { name: "메일 작성" }).first().click();
  await expect(page.getByLabel("Task ID")).not.toHaveValue("");
  await page.getByLabel("본문").fill(body);
  const dialog = page.getByRole("dialog", { name: "작성을 그만둘까요?" });
  await page.goBack();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/compose$/);
  await page.goBack();
  await expect(page).toHaveURL(/compose$/);
  await dialog.getByRole("button", { name: "계속 작성" }).click();
  await expect(page.getByLabel("본문")).toHaveValue(body);
  await page.goBack();
  await dialog.getByRole("button", { name: "내용 버리기" }).click();
  await expect(page).toHaveURL(/\/mail\/directory$/);
  await expect(page.locator("h1")).toHaveText("주소록");
  await expect(page.locator("h1")).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/\/mail\/inbox$/);
});

test("the skip link does not count as leaving", async ({ page }) => {
  await page.goto("/mail/compose");
  await expect(page.getByLabel("Task ID")).not.toHaveValue("");
  await page.getByLabel("본문").fill(body);
  await page.getByRole("link", { name: "본문으로 건너뛰기" }).press("Enter");
  await expect(page).toHaveURL(/#main$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByLabel("본문")).toHaveValue(body);
});

test("long unbroken input stays inside the phone layout", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/mail/compose?to=Analyst@Example.com");
  await expect(page.getByLabel("Task ID")).not.toHaveValue("");
  await page.getByLabel("제목").fill("a".repeat(600));
  await page.getByLabel("본문").fill(`${"b".repeat(2000)}\n${"Text\n".repeat(200)}`);
  await page.getByRole("button", { name: "보내기" }).press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (const element of [dialog, page.locator("html")]) {
    expect(await element.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
  }
  await dialog.getByRole("button", { name: "보내기" }).click();
  await expect(page.getByText("메일을 제출했습니다")).toBeVisible();
});

test("attachments can be added and removed", async ({ page }) => {
  await page.goto("/mail/compose");
  const input = page.getByLabel("파일 첨부");
  await input.setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("x"),
  });
  await page.getByRole("button", { name: "notes.txt 제거" }).press("Enter");
  await expect(page.getByRole("button", { name: "notes.txt 제거" })).toHaveCount(0);
  await expect(input).toBeFocused();
});

test("form controls keep the design system styles", async ({ page }) => {
  await page.goto("/mail/compose");
  for (const field of [
    page.getByLabel("제목"),
    page.getByLabel("본문"),
    page.getByLabel("받는 사람"),
  ]) {
    await expect(field).toHaveCSS("border-radius", "8px");
    await expect(field).toHaveCSS("font-size", "16px");
    expect((await field.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await field.focus();
    await expect(field).toHaveCSS("outline-style", "solid");
    await expect(field).toHaveCSS("outline-width", "3px");
    await expect(field).toHaveCSS("outline-color", "rgb(99, 55, 196)");
  }
  await expect(page.getByText("제목 (필수)")).toHaveCSS("font-weight", "700");
  await page.getByRole("button", { name: "보내기" }).click();
  await expect(page.getByLabel("본문")).toHaveCSS("border-color", "rgb(174, 35, 57)");
});
