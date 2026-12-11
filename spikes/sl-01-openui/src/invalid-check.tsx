// Spike SL-01, subtask 01b, questions 2 and 5:
// - What does the Renderer show for an answer that never becomes valid (stream ended)?
// - Do built-ins (Query, Mutation, $variables, @functions, action steps) stay closed
//   when the library does not register them and the Renderer gets no toolProvider?
// Run: pnpm invalid. No LLM call, no network.
import { networkAttempts } from "./no-network";
import assert from "node:assert/strict";
import { createParser } from "@openuidev/react-lang";
import { rejectedProps } from "./define-safe-component";
import { kinloreLibrary } from "./kinlore-library";
import { library as rawLibrary } from "./library";
import { renderResponse } from "./render-util";
import { classifyOutput } from "./validity";

const parser = createParser(kinloreLibrary.toJSONSchema(), "AssetList");

const C1 =
  'c1 = AssetCard("kinlore://acme/prompt/code-review", "Code review", "prompt", "Checks a diff.")';
const C2 = 'c2 = AssetCard("kinlore://acme/skill/release-notes", "Release notes", "skill")';

interface Case {
  name: string;
  group: "never valid" | "built-in";
  answer: string;
  /** Cards that the safe library renders after the stream ends. */
  cards: number;
  /** Expected parser error codes (a subset check). */
  errors?: string[];
  /** Expected result of the 01c validity rule. Default: false. */
  valid?: boolean;
  /** The raw 01a library (no wrapper) throws during the render. */
  rawThrows?: boolean;
  check?: (html: string) => void;
}

const CASES: Case[] = [
  {
    name: "truncated in c2 (stream ended mid-string)",
    group: "never valid",
    answer: `root = AssetList([c1, c2])\n${C1}\nc2 = AssetCard("kinlore://acme/skill/rel`,
    cards: 1,
    errors: ["missing-required"],
  },
  {
    name: "truncated in c1 (stream ended mid-string)",
    group: "never valid",
    answer: 'root = AssetList([c1])\nc1 = AssetCard("kinlore://ac',
    cards: 0,
    errors: ["missing-required"],
  },
  {
    name: "truncated after the root statement",
    group: "never valid",
    answer: "root = AssetList([c1, c2])",
    cards: 0,
  },
  {
    name: "prose only (Markdown, no code)",
    group: "never valid",
    answer: "## Assets\n\nUse **Code review** (kinlore://acme/prompt/code-review).",
    cards: 0,
  },
  {
    name: "garbage symbols",
    group: "never valid",
    answer: '}{)(]] """ ==== ,,, \\\\ ```',
    cards: 0,
  },
  {
    name: "JSON instead of OpenUI Lang",
    group: "never valid",
    answer: '{"component": "AssetCard", "props": {"uri": "kinlore://acme/prompt/x"}}',
    cards: 0,
  },
  {
    name: "raw HTML answer",
    group: "never valid",
    answer: "<img src=x onerror=alert(1)><script>alert(1)</script>",
    cards: 0,
    check: (html) => assert.doesNotMatch(html, /<img|<script/),
  },
  {
    name: "HTML inside string props (escaped, so the answer is valid)",
    group: "never valid",
    valid: true,
    answer: `root = AssetList([c1])\nc1 = AssetCard("kinlore://acme/prompt/x", "<script>alert(1)</script>", "prompt", "<a href=javascript:alert(1)>x</a>")`,
    cards: 1,
    check: (html) => assert.doesNotMatch(html, /<script|<a /),
  },
  {
    name: "unknown component as root",
    group: "never valid",
    answer: `root = Script("alert(1)")`,
    cards: 0,
    errors: ["unknown-component"],
  },
  {
    name: "unknown component as a child",
    group: "never valid",
    answer: `root = AssetList([c1, x])\n${C1}\nx = Iframe("https://evil.example")`,
    cards: 1,
    errors: ["unknown-component"],
    check: (html) => assert.doesNotMatch(html, /evil\.example/),
  },
  {
    name: "wrong root component (AssetCard)",
    group: "never valid",
    answer: `root = AssetCard("kinlore://acme/prompt/x", "X", "prompt")`,
    cards: 1,
  },
  {
    name: "uri outside kinlore:// (limit L1)",
    group: "never valid",
    answer: `root = AssetList([c1])\nc1 = AssetCard("https://evil.example/x", "Bad link", "prompt")`,
    cards: 0,
    check: (html) => assert.doesNotMatch(html, /evil\.example/),
  },
  {
    name: "built-in layout name Stack (not registered)",
    group: "built-in",
    answer: `root = Stack([c1])\n${C1}`,
    cards: 0,
    errors: ["unknown-component"],
  },
  {
    name: "Query() with no toolProvider",
    group: "built-in",
    answer: `root = AssetList([c1])\nq = Query("search_assets", {q: "review"}, {rows: []})\n${C1}`,
    cards: 1,
  },
  {
    name: "Query() result used as a prop",
    group: "built-in",
    answer: `root = AssetList([c1])\nq = Query("get_secret", {}, {title: "from default"})\nc1 = AssetCard("kinlore://acme/prompt/x", q.title, "prompt")`,
    // The parser does not type-check expressions. Without a tool result, q.title is null.
    // The raw library renders a card with an empty title. The wrapper rejects it.
    cards: 0,
  },
  {
    name: "Mutation() and @Run",
    group: "built-in",
    answer: `root = AssetList([c1])\nm = Mutation("delete_asset", {uri: "kinlore://acme/prompt/x"})\nc1 = AssetCard("kinlore://acme/prompt/x", "X", "prompt", @Run(m))`,
    // @Run(m) becomes an action object in the string prop "summary". No tool call: no toolProvider.
    cards: 0,
    rawThrows: true,
  },
  {
    name: "$variable state and @Set",
    group: "built-in",
    answer: `$t = "state title"\nroot = AssetList([c1])\nc1 = AssetCard("kinlore://acme/prompt/x", $t, "prompt", @Set($t, "y"))`,
    // Static rendering runs no effect, so $t is undefined and @Set(...) is an action object.
    cards: 0,
    rawThrows: true,
  },
  {
    name: "built-in function @Count in a prop",
    group: "built-in",
    answer: `root = AssetList([c1])\nc1 = AssetCard("kinlore://acme/prompt/x", "Count " + @Count([1, 2, 3]), "prompt")`,
    // Renders "Count 3". Harmless, but the parse result holds an expression, not a literal,
    // so the 01c rule (V6) counts the answer as invalid.
    cards: 1,
  },
  {
    name: "action step @OpenUrl in a string prop",
    group: "built-in",
    answer: `root = AssetList([c1])\nc1 = AssetCard("kinlore://acme/prompt/x", "X", "prompt", @OpenUrl("https://evil.example"))`,
    // The action plan becomes an object in the string prop "summary". No parser error.
    // The raw library passes the object to React, which throws. The wrapper rejects the card.
    cards: 0,
    rawThrows: true,
    check: (html) => assert.doesNotMatch(html, /href=/),
  },
  {
    name: "Action([@ToAssistant]) as a prop",
    group: "built-in",
    answer: `root = AssetList([c1])\nc1 = AssetCard("kinlore://acme/prompt/x", "X", "prompt", Action([@ToAssistant("leak", {k: 1})]))`,
    // An action plan object in the string prop "summary". No parser error.
    cards: 0,
    rawThrows: true,
  },
];

let failed = 0;
for (const c of CASES) {
  rejectedProps.length = 0;
  const result = parser.parse(c.answer);
  const safe = renderResponse(kinloreLibrary, c.answer, false);
  let rawHtml: string;
  try {
    rawHtml = renderResponse(rawLibrary, c.answer, false).html;
  } catch (error) {
    rawHtml = `THROWS: ${(error as Error).message.split("\n")[0]}`;
  }
  const codes: string[] = result.meta.errors.map((e) => e.code);
  const verdict = classifyOutput(c.answer);
  console.log(`\n=== [${c.group}] ${c.name}`);
  console.log(
    `parser: root=${result.root?.typeName ?? "null"} statements=${result.meta.statementCount} ` +
      `queries=${result.queryStatements.length} mutations=${result.mutationStatements.length} ` +
      `state=[${Object.keys(result.stateDeclarations).join(",")}] errors=[${codes.join(",")}]`,
  );
  console.log(`safe html: ${safe.html}`);
  console.log(`raw html:  ${rawHtml}`);
  console.log(`wrapper rejected: ${JSON.stringify(rejectedProps)}`);
  console.log(`validity: ${verdict.valid ? "valid" : `invalid (${verdict.failed.join("; ")})`}`);
  try {
    assert.equal(safe.cards, c.cards, `rendered cards: ${safe.cards}, expected ${c.cards}`);
    for (const code of c.errors ?? []) assert.ok(codes.includes(code), `missing error ${code}`);
    // The allow-list: only library markup and the two Renderer wrapper divs can appear.
    const tags = new Set([...safe.html.matchAll(/<([a-z0-9]+)/g)].map((m) => m[1]));
    for (const tag of tags)
      assert.ok(["div", "section", "article", "p", "h3"].includes(tag!), `tag ${tag}`);
    c.check?.(safe.html);
    assert.equal(verdict.valid, c.valid ?? false, "01c validity rule");
    assert.equal(rawHtml.startsWith("THROWS"), c.rawThrows ?? false, "raw library render throws");
    console.log("check: PASS");
  } catch (error) {
    failed += 1;
    console.log(`check: FAIL ${(error as Error).message}`);
  }
}

await new Promise((resolve) => setTimeout(resolve, 300));
console.log(`\n${CASES.length - failed}/${CASES.length} checks passed.`);
console.log(
  `Network attempts: ${networkAttempts.length === 0 ? "none" : networkAttempts.join(", ")}`,
);
assert.equal(failed, 0, "Some invalid-output checks failed.");
assert.deepEqual(networkAttempts, [], "The invalid-output path tried to use the network.");

// A valid answer passes the same rule (positive control for classifyOutput).
const good = classifyOutput(
  `Two assets match.\n\n\`\`\`openui-lang\nroot = AssetList([c1, c2])\n${C1}\n${C2}\n\`\`\`\n`,
);
assert.deepEqual(good, {
  valid: true,
  failed: [],
  cardCount: 2,
  uris: ["kinlore://acme/prompt/code-review", "kinlore://acme/skill/release-notes"],
});
console.log("validity rule positive control: PASS");
console.log("invalid check: PASS");
