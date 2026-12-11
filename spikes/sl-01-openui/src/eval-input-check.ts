// Checks the 01c inputs and writes generated/01c-inputs.json (system prompt + 10 user messages).
// For each question it builds a correct reference answer and checks that the validity rule
// accepts it. This proves the rule does not reject a correct answer (for example, q09 escaping).
// Run: pnpm eval-input. No LLM call, no network.
import { networkAttempts } from "./no-network";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { components } from "@kinlore/genui";
import { buildUserMessage, SAMPLE_QUESTIONS } from "./eval-input";
import { classifyOutput } from "./validity";

assert.equal(SAMPLE_QUESTIONS.length, 10);
assert.equal(new Set(SAMPLE_QUESTIONS.map((q) => q.id)).size, 10);

const systemPrompt = readFileSync("generated/system-prompt.md", "utf8");
const inputs = [];
for (const q of SAMPLE_QUESTIONS) {
  for (const r of q.results) {
    const parsed = components.AssetCard.schema.safeParse({ ...r, summary: r.snippet });
    assert.ok(parsed.success, `${q.id}: search result ${r.uri} fails the AssetCard schema`);
  }
  // Reference answer: text, then one fenced block. JSON.stringify gives OpenUI Lang string escaping.
  const ids = q.results.map((_, i) => `c${i + 1}`);
  const code = [
    `root = AssetList([${ids.join(", ")}])`,
    ...q.results.map(
      (r, i) =>
        `${ids[i]} = AssetCard(${[r.uri, r.title, r.type, r.snippet].map((v) => JSON.stringify(v)).join(", ")})`,
    ),
  ].join("\n");
  const answer = `These assets match.\n\n\`\`\`openui-lang\n${code}\n\`\`\`\n`;
  const verdict = classifyOutput(answer);
  assert.ok(verdict.valid, `${q.id}: reference answer is invalid: ${verdict.failed.join("; ")}`);
  assert.deepEqual(
    verdict.uris,
    q.results.map((r) => r.uri),
    `${q.id}: grounding`,
  );
  inputs.push({ id: q.id, tests: q.tests, user: buildUserMessage(q), expectedUris: verdict.uris });
  console.log(`${q.id}: ${q.results.length} result(s), reference answer valid`);
}

writeFileSync(
  "generated/01c-inputs.json",
  `${JSON.stringify({ systemPrompt, questions: inputs }, null, 2)}\n`,
);
console.log("Wrote generated/01c-inputs.json");
assert.deepEqual(networkAttempts, []);
console.log("eval input check: PASS");
