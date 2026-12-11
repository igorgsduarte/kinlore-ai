import { describe, expect, it } from "vitest";

import { parseAction } from "./actions";

describe("parseAction", () => {
  it("accepts an allow-listed action with a valid payload", () => {
    expect(parseAction("open_asset", { uri: "kinlore://acme/prompt/review" })).toBeDefined();
  });

  it("rejects an unknown action", () => {
    expect(parseAction("delete_workspace", {})).toBeUndefined();
    expect(parseAction("__proto__", {})).toBeUndefined();
  });

  it("rejects an invalid payload", () => {
    expect(parseAction("open_asset", { uri: "https://evil.example" })).toBeUndefined();
  });
});
