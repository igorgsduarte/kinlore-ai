import { defineConfig } from "@playwright/test";

import { baseUrl } from "./e2e/demo/stack";

// The @demo acceptance test of docs/PRD.md section 7 runs against the compose stack.
// Run it with `pnpm --filter @kinlore/web e2e:demo`. See e2e/demo/stack.ts for the environment variables.
export default defineConfig({
  testDir: "e2e/demo",
  // The *.test.ts files in e2e/demo are Vitest tests (for example the fixture check).
  testMatch: "**/*.spec.ts",
  grep: /@demo/,
  globalSetup: "./e2e/demo/global-setup.ts",
  // The demo steps share the state of one stack. Run them in order.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  timeout: 60_000,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: baseUrl(), trace: "retain-on-failure" },
});
