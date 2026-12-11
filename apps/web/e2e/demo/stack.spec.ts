import { expect, test } from "@playwright/test";

// Placeholder for docs/PRD.md section 7. Later subtasks add the demo steps in their own spec files.
test("the compose stack serves the Kinlore web app", { tag: "@demo" }, async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status(), "GET / on the compose stack must return the web app").toBe(200);
  await expect(page).toHaveTitle("Kinlore");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
