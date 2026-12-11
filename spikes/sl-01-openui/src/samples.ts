// Fixed OpenUI Lang samples for the 01a render check. Written by hand, not by a model.
import assert from "node:assert/strict";

export interface Sample {
  name: string;
  source: string;
  check: (html: string, parserErrors: string[]) => void;
}

export const SAMPLES: Sample[] = [
  {
    name: "two asset cards in a list (happy path)",
    source: [
      "root = AssetList([c1, c2])",
      'c1 = AssetCard("kinlore://acme/prompt/code-review", "Code review", "prompt", "Checks a diff for bugs and style.")',
      'c2 = AssetCard("kinlore://acme/skill/release-notes", "Release notes", "skill")',
    ].join("\n"),
    check: (html, errors) => {
      assert.equal(errors.length, 0);
      assert.match(html, /<section data-component="AssetList">/);
      assert.match(html, /data-uri="kinlore:\/\/acme\/prompt\/code-review"/);
      assert.match(html, /<h3>Code review<\/h3>/);
      assert.match(html, /<p>Checks a diff for bugs and style.<\/p>/);
      assert.match(html, /<h3>Release notes<\/h3>/);
      assert.equal((html.match(/<article/g) ?? []).length, 2);
    },
  },
  {
    name: "HTML in a string prop is escaped, not rendered",
    source: [
      "root = AssetList([c1])",
      'c1 = AssetCard("kinlore://acme/prompt/x", "<img src=x onerror=alert(1)>", "prompt")',
    ].join("\n"),
    check: (html) => {
      assert.doesNotMatch(html, /<img/);
      assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    },
  },
  {
    name: "unknown component is not rendered",
    source: ["root = AssetList([c1])", 'c1 = Script("alert(1)")'].join("\n"),
    check: (html, errors) => {
      assert.doesNotMatch(html, /alert\(1\)/);
      assert.ok(errors.some((e) => e.startsWith("unknown-component")));
    },
  },
  {
    name: "uri outside kinlore:// (Zod startsWith rule)",
    source: [
      "root = AssetList([c1])",
      'c1 = AssetCard("https://evil.example/x", "Bad link", "prompt")',
    ].join("\n"),
    // FINDING (limit): the parser does not enforce JSON Schema "pattern" (Zod startsWith).
    // The bad URI reaches the component. The component must validate its props again.
    check: (html, errors) => {
      assert.equal(errors.length, 0);
      assert.match(html, /data-uri="https:\/\/evil.example\/x"/);
    },
  },
  {
    name: "title longer than max(200)",
    source: [
      "root = AssetList([c1])",
      `c1 = AssetCard("kinlore://acme/x/y", "${"x".repeat(500)}", "prompt")`,
    ].join("\n"),
    // FINDING (limit): the parser does not enforce "maxLength" (Zod max) either.
    check: (html, errors) => {
      assert.equal(errors.length, 0);
      assert.match(html, /<h3>x{500}<\/h3>/);
    },
  },
  {
    name: "type outside the enum",
    source: [
      "root = AssetList([c1])",
      'c1 = AssetCard("kinlore://acme/x/y", "Bad type", "virus")',
    ].join("\n"),
    // The parser enforces "enum": the card is dropped and a type-mismatch error is reported.
    check: (html, errors) => {
      assert.doesNotMatch(html, /<article/);
      assert.ok(errors.some((e) => e.startsWith("type-mismatch")));
    },
  },
  {
    name: "missing required prop",
    source: ["root = AssetList([c1])", 'c1 = AssetCard("kinlore://acme/prompt/x")'].join("\n"),
    check: (_html, errors) => {
      assert.ok(errors.some((e) => e.startsWith("missing-required")));
    },
  },
];
