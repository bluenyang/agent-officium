import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const screens = [
  "/mail/inbox/m1-4",
  "/mail/sent",
  "/mail/compose",
  "/mail/compose?reply=m2-1",
  "/mail/directory",
  "/admin/tasks",
  "/admin/tasks/T-01JQ3V6KZ8J2NP4Q5X9C7H1MAB",
  "/admin/accounts",
  "/admin/operations",
];

for (const theme of ["light", "dark"]) {
  for (const width of [1280, 360]) {
    test(`screens are accessible in the ${theme} theme at ${width}px`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 800 });
      await page.addInitScript((value) => localStorage.setItem("officium-theme", value), theme);
      for (const path of screens) {
        await page.goto(path);
        await expect(page.locator("main .ao-panel").first()).toBeVisible();
        await expect(page.getByText("불러오는 중입니다.")).toHaveCount(0);
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(
          violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)]),
          path,
        ).toEqual([]);
        const layout = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          // A checkbox or file input is measured by the label that activates it.
          small: [
            ...document.querySelectorAll<HTMLElement>(
              "a, button, input, select, textarea, summary",
            ),
          ]
            .map((element) => element.closest("label.ao-check, label.ao-btn") ?? element)
            .filter((element) => element.checkVisibility() && !element.matches(".ao-skip"))
            .filter((element) => {
              const { width, height } = element.getBoundingClientRect();
              return width < 44 || height < 44;
            })
            .map((element) => element.outerHTML.slice(0, 120)),
        }));
        expect(layout, path).toEqual({ overflow: 0, small: [] });
      }
    });
  }
}
