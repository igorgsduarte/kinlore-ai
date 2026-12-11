// Spike SL-01, subtask 01b, question 4: the streamed parse.
// Feeds one valid inline-mode answer in partial chunks and records what renders at each step.
// Run: pnpm stream. No LLM call, no network.
import { networkAttempts } from "./no-network";
import assert from "node:assert/strict";
import { createStreamingParser, type ElementNode, type ParseResult } from "@openuidev/react-lang";
import { kinloreLibrary } from "./kinlore-library";
import { library as rawLibrary } from "./library";
import { renderResponse, seededRandom } from "./render-util";

const CODE = [
  "root = AssetList([c1, c2, c3])",
  'c1 = AssetCard("kinlore://acme/prompt/code-review", "Code review", "prompt", "Checks a diff for bugs and style.")',
  'c2 = AssetCard("kinlore://acme/skill/release-notes", "Release notes", "skill")',
  'c3 = AssetCard("kinlore://acme/agent/reviewer", "Reviewer agent", "agent", "Runs the review checklist.")',
].join("\n");

const ANSWER = `I found three assets for code review.\n\n\`\`\`openui-lang\n${CODE}\n\`\`\`\n\nStart with the first one.`;

interface Card {
  uri: string;
  type: string;
  title: string;
  summary?: string;
}

const FINAL: Card[] = [
  {
    uri: "kinlore://acme/prompt/code-review",
    title: "Code review",
    type: "prompt",
    summary: "Checks a diff for bugs and style.",
  },
  { uri: "kinlore://acme/skill/release-notes", title: "Release notes", type: "skill" },
  {
    uri: "kinlore://acme/agent/reviewer",
    title: "Reviewer agent",
    type: "agent",
    summary: "Runs the review checklist.",
  },
];

/** Reads the cards back from the rendered HTML of the AssetCard placeholder markup. */
function renderedCards(html: string): Card[] {
  const re =
    /<article aria-label="[^"]*" data-uri="([^"]*)"><p>([^<]*)<\/p><h3>([^<]*)<\/h3>(?:<p>([^<]*)<\/p>)?<\/article>/g;
  return [...html.matchAll(re)].map((m) => ({
    uri: m[1]!,
    type: m[2]!,
    title: m[3]!,
    ...(m[4] !== undefined ? { summary: m[4] } : {}),
  }));
}

/** A rendered card is "settled" when uri, title and type have their final values. */
function isSettled(card: Card): boolean {
  return FINAL.some((f) => f.uri === card.uri && f.title === card.title && f.type === card.type);
}

function summarize(result: ParseResult) {
  const cards = ((result.root?.props as { cards?: ElementNode[] })?.cards ?? []).map(
    (c) => c.props as unknown as Card,
  );
  return {
    incomplete: result.meta.incomplete,
    unresolved: result.meta.unresolved,
    errors: result.meta.errors.map((e) => `${e.code}@${e.statementId ?? "?"}`),
    parsedCards: cards,
  };
}

// --- 1. Named cut points -------------------------------------------------------------------
const at = (needle: string, offset = 0) => {
  const i = ANSWER.indexOf(needle);
  assert.ok(i >= 0, `cut marker not found: ${needle}`);
  return i + offset;
};

const CUTS: { name: string; end: number }[] = [
  { name: "text before the fence", end: at("```openui-lang") },
  { name: "fence open, nothing after it", end: at("root =") },
  { name: "mid-statement: 'root = Asse'", end: at("root =", "root = Asse".length) },
  { name: "root statement complete", end: at("\nc1 =") },
  { name: "mid-string: uri of c1", end: at("kinlore://acme/prompt", "kinlore://acme/pr".length) },
  { name: "mid-string: title of c1", end: at('"Code review"', '"Code re'.length) },
  {
    name: "mid-argument list: after title of c1",
    end: at('"Code review", ', '"Code review", '.length),
  },
  { name: "mid-string: enum type of c1 ('pro')", end: at('"prompt"', '"pro'.length) },
  { name: "mid-string: summary of c1", end: at('"Checks a diff', '"Checks a d'.length) },
  { name: "c1 complete, before newline", end: at('style.")', 'style.")'.length) },
  { name: "mid-statement: 'c2 = Asset'", end: at("c2 =", "c2 = Asset".length) },
  { name: "mid-statement: 'c2 = AssetCard('", end: at("c2 =", "c2 = AssetCard(".length) },
  {
    name: "mid-argument list: c2 after uri and comma",
    end: at('release-notes",', 'release-notes",'.length),
  },
  { name: "code complete, fence not closed", end: at("\n```\n\nStart") },
  { name: "full answer", end: ANSWER.length },
];

console.log("=== Named cut points (streaming parser and Renderer with isStreaming=true)");
for (const cut of CUTS) {
  const prefix = ANSWER.slice(0, cut.end);
  const complete = cut.end === ANSWER.length;
  const parser = createStreamingParser(kinloreLibrary.toJSONSchema(), "AssetList");
  const s = summarize(parser.push(prefix, complete));
  const safe = renderedCards(renderResponse(kinloreLibrary, prefix, !complete).html);
  const raw = renderedCards(renderResponse(rawLibrary, prefix, !complete).html);
  const tail = JSON.stringify(prefix.slice(-28));
  console.log(`\n--- ${cut.name}  (ends with ${tail})`);
  console.log(
    `parser: incomplete=${s.incomplete} unresolved=[${s.unresolved.join(",")}] errors=[${s.errors.join(",")}]`,
  );
  console.log(`parsed cards: ${JSON.stringify(s.parsedCards)}`);
  console.log(`rendered, safe wrapper: ${JSON.stringify(safe)}`);
  console.log(`rendered, raw (01a):    ${JSON.stringify(raw)}`);
  for (const card of safe)
    assert.ok(isSettled(card), `safe library rendered an unsettled card: ${JSON.stringify(card)}`);
  if (complete) {
    assert.deepEqual(safe, FINAL);
    assert.deepEqual(s.errors, []);
    assert.deepEqual(s.unresolved, []);
  }
}

// The two findings this check documents (they stay true for @openuidev/react-lang 1.3.0):
{
  const enumCut = ANSWER.slice(0, at('"prompt"', '"pro'.length));
  const raw = renderedCards(renderResponse(rawLibrary, enumCut, true).html);
  const safe = renderedCards(renderResponse(kinloreLibrary, enumCut, true).html);
  assert.deepEqual(
    raw.map((c) => c.type),
    ["pro"],
    "raw library renders a partial enum value",
  );
  assert.equal(safe.length, 0, "safe wrapper hides the card with a partial enum value");
  const summaryCut = ANSWER.slice(0, at('"Checks a diff', '"Checks a d'.length));
  const partial = renderedCards(renderResponse(kinloreLibrary, summaryCut, true).html);
  assert.equal(partial[0]?.summary, "Checks a d", "a partial optional string renders");
}

// --- 2. Random chunking, many runs ----------------------------------------------------------
const RUNS = 300;
const random = seededRandom(20261211);
let steps = 0;
let partialSummarySteps = 0;
let rawUnsettledSteps = 0;
let decreases = 0;
let maxStepsWithShellOnly = 0;
for (let run = 0; run < RUNS; run += 1) {
  const parser = createStreamingParser(kinloreLibrary.toJSONSchema(), "AssetList");
  let pos = 0;
  let previousCount = 0;
  let shellOnly = 0;
  while (pos < ANSWER.length) {
    const size = 1 + Math.floor(random() * 40);
    const chunk = ANSWER.slice(pos, pos + size);
    pos += chunk.length;
    const complete = pos >= ANSWER.length;
    const result = parser.push(chunk, complete);
    const prefix = ANSWER.slice(0, pos);
    const safe = renderedCards(renderResponse(kinloreLibrary, prefix, !complete).html);
    steps += 1;
    for (const card of safe) {
      assert.ok(isSettled(card), `run ${run}: unsettled card ${JSON.stringify(card)}`);
      const final = FINAL.find((f) => f.uri === card.uri)!;
      if (card.summary !== final.summary) {
        assert.ok(final.summary?.startsWith(card.summary ?? ""), "summary is a prefix");
        partialSummarySteps += 1;
      }
    }
    for (const name of result.meta.unresolved)
      assert.ok(["c1", "c2", "c3"].includes(name) || /^[A-Za-z]+$/.test(name), `odd ref ${name}`);
    if (safe.length < previousCount) decreases += 1;
    previousCount = safe.length;
    if (result.root && safe.length === 0) shellOnly += 1;
    if (!complete) {
      const raw = renderedCards(renderResponse(rawLibrary, prefix, true).html);
      if (raw.some((c) => !isSettled(c))) rawUnsettledSteps += 1;
    } else {
      assert.deepEqual(safe, FINAL, `run ${run}: final render differs`);
      assert.deepEqual(result.meta.errors, []);
      assert.deepEqual(result.meta.unresolved, []);
      assert.equal(result.meta.incomplete, false);
    }
  }
  maxStepsWithShellOnly = Math.max(maxStepsWithShellOnly, shellOnly);
}

console.log(`\n=== Random chunking: ${RUNS} runs, ${steps} steps, chunk size 1 to 40 characters`);
console.log(`safe wrapper: unsettled cards rendered: 0 (asserted)`);
console.log(`safe wrapper: steps with a partial summary: ${partialSummarySteps}`);
console.log(`safe wrapper: steps where the card count went down: ${decreases}`);
console.log(`raw library (01a): steps with an unsettled card (partial enum): ${rawUnsettledSteps}`);
console.log(`max steps with the AssetList shell and no card in one run: ${maxStepsWithShellOnly}`);
assert.equal(decreases, 0, "the card count must never go down while streaming");

await new Promise((resolve) => setTimeout(resolve, 300));
console.log(
  `Network attempts: ${networkAttempts.length === 0 ? "none" : networkAttempts.join(", ")}`,
);
assert.deepEqual(networkAttempts, [], "The streaming path tried to use the network.");
console.log("stream check: PASS");
