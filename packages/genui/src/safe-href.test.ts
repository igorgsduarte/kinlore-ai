import { describe, expect, it } from "vitest";

import { safeHref } from "./safe-href";

describe("safeHref", () => {
  it.each(["https://kinlore.dev/docs", "/assets/prompt/code-review"])("allows %s", (href) => {
    expect(safeHref(href)).toBeDefined();
  });

  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "http://example.com",
    "data:text/html,<script>",
    "//evil.example",
    "/\\evil.example",
    "",
  ])("rejects %s", (href) => {
    expect(safeHref(href)).toBeUndefined();
  });
});
