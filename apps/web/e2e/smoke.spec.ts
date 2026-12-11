import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("library page loads without accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
