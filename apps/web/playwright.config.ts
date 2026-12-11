import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  // The @demo tests run against the compose stack. playwright.demo.config.ts runs them.
  testIgnore: "**/e2e/demo/**",
  grepInvert: /@demo/,
  use: { baseURL: "http://localhost:5173" },
  webServer: { command: "pnpm dev", url: "http://localhost:5173", reuseExistingServer: true },
});
