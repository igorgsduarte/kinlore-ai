import { fileURLToPath, URL } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const aiUrl = process.env.KINLORE_AI_URL ?? "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    // M-1: the web app calls apps/ai directly (docs/ARCHITECTURE.md section 2.2).
    proxy: { "/v1": aiUrl },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test-setup.ts"],
    // Playwright runs the *.spec.ts files in e2e/. Vitest runs the *.test.ts files there,
    // for example the fixture check of the @demo test (e2e/demo/fake-llm.test.ts).
    exclude: ["e2e/**/*.spec.ts", "node_modules/**"],
  },
});
