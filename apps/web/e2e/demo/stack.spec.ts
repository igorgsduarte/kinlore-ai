import { expect, test } from "@playwright/test";

// Smoke check of the compose stack for docs/PRD.md section 7. The demo steps are in their own spec files.
// No browser (SL-33, acceptance criterion 3): the check uses the Playwright `request` API.
test("the compose stack serves the Kinlore web app", { tag: "@demo" }, async ({ request }) => {
  const response = await request.get("/");
  expect(response.status(), "GET / on the compose stack must return the web app").toBe(200);
  expect(response.headers()["content-type"]).toContain("text/html");
  const html = await response.text();
  expect(html).toContain("<title>Kinlore</title>");
  // The Vite build loads the app as a JavaScript module.
  expect(html).toMatch(/<script[^>]+type="module"[^>]+src="[^"]+\.js"/);
});
