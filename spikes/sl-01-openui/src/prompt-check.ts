// Spike SL-01, subtask 01b, questions 1 and 2: generate the system prompt locally from the
// @kinlore/genui components, prove that no network call happens, and check the prompt options.
// Run: pnpm prompt. Writes generated/system-prompt.md (the input for 01c). No LLM call.
import { networkAttempts } from "./no-network";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { generateSystemPrompt, type PromptOptions } from "@openuidev/react-lang";
import { kinloreLibrary, M1_PROMPT_OPTIONS } from "./kinlore-library";
import { library as rawLibrary } from "./library";

// Rough estimate: 4 characters per token for English text and code. No tokenizer is installed.
const tokens = (text: string) => Math.round(text.length / 4);

// --- 1. Sizes of the prompt variants -----------------------------------------------------------
const ALL_OFF = { toolCalls: false, bindings: false, builtinFunctions: false, editMode: false };
const variants: Record<string, { library: typeof kinloreLibrary; options: PromptOptions }> = {
  "01a library, no options (library defaults)": { library: rawLibrary, options: {} },
  "01a library, all flags off": { library: rawLibrary, options: ALL_OFF },
  "safe library, all flags off": { library: kinloreLibrary, options: ALL_OFF },
  "safe library, M-1 options (inlineMode, preamble, rules)": {
    library: kinloreLibrary,
    options: M1_PROMPT_OPTIONS,
  },
  "for comparison: tools [search_assets] (turns on Query, bindings, @-functions)": {
    library: kinloreLibrary,
    options: { tools: ["search_assets"] },
  },
  "for comparison: editMode": { library: kinloreLibrary, options: { editMode: true } },
};
const prompts: Record<string, string> = {};
console.log("=== Prompt size per variant (characters, estimated tokens at 4 characters per token)");
for (const [name, v] of Object.entries(variants)) {
  prompts[name] = v.library.prompt(v.options);
  console.log(
    `${String(prompts[name].length).padStart(6)} chars ~${String(tokens(prompts[name])).padStart(5)} tokens  ${name}`,
  );
}

// With no tools, the library defaults already turn the four flags off. Kinlore still sets them.
assert.equal(
  prompts["01a library, no options (library defaults)"],
  prompts["01a library, all flags off"],
  "defaults with no tools must equal all flags off",
);

const m1 = prompts["safe library, M-1 options (inlineMode, preamble, rules)"]!;

// --- 2. The two documented entry points give the same text -------------------------------------
assert.equal(
  generateSystemPrompt({ library: kinloreLibrary.toSpec(), promptOptions: M1_PROMPT_OPTIONS }),
  m1,
  "library.prompt() and generateSystemPrompt({ library }) must agree",
);

// --- 3. Content checks -------------------------------------------------------------------------
const FORBIDDEN = [
  "Query(",
  "Mutation(",
  "@Run",
  "@Set",
  "@Reset",
  "@Count",
  "$variable",
  "Edit Mode",
  "openui:config",
];
for (const word of FORBIDDEN) assert.ok(!m1.includes(word), `M-1 prompt must not mention ${word}`);
const toolPrompt =
  prompts["for comparison: tools [search_assets] (turns on Query, bindings, @-functions)"]!;
for (const word of ["Query(", "Mutation(", "@Run", "@Count", "$"])
  assert.ok(toolPrompt.includes(word), `control: the tools prompt mentions ${word}`);

// Positional argument order follows the Zod key order of packages/genui.
const SIGNATURE =
  'AssetCard(uri: string, title: string, type: "prompt" | "skill" | "agent" | "document", summary?: string)';
assert.ok(m1.includes(SIGNATURE), "signature with the schema key order");
assert.ok(m1.includes("Arguments are POSITIONAL"), "the prompt explains positional arguments");

// FINDING: OpenUI 1.3.0 drops the Zod .describe() texts. Only the component description is used.
const DESCRIBE = "Asset URI from a search result, for example kinlore://acme/prompt/code-review.";
assert.ok(
  !prompts["01a library, all flags off"]!.includes(DESCRIBE),
  "raw library drops .describe()",
);
assert.ok(m1.includes(DESCRIBE), "the safe wrapper puts .describe() back into the description");
// FINDING: the Zod rules startsWith and max do not reach the prompt (only types and enums).
assert.ok(!m1.includes("300") && !m1.includes("maxLength"), "length limits are not in the prompt");
assert.ok(m1.includes("## Inline Mode"), "inline mode section");

mkdirSync("generated", { recursive: true });
writeFileSync("generated/system-prompt.md", m1);
console.log(`\nWrote generated/system-prompt.md: ${m1.length} chars, ~${tokens(m1)} tokens.`);

// --- 4. Network proof for the prompt-generation path -------------------------------------------
// lang-core 1.3.0 has opt-in runtime telemetry in generateSystemPrompt() (not in library.prompt()):
// OPENUI_RUNTIME_TELEMETRY_ENABLED and a 10% sample (Math.random). The proof:
//   a) default environment, 200 generations with each entry point: 0 attempts;
//   b) telemetry on and Math.random forced to 0: library.prompt() makes 0 attempts;
//   c) positive control, same setting: generateSystemPrompt() makes an attempt and the guard
//      catches it, so the guard covers this code path;
//   d) same setting plus OPENUI_TELEMETRY_DISABLED=1: generateSystemPrompt() makes 0 attempts.
const settle = () => new Promise((resolve) => setTimeout(resolve, 1500));
const env = process.env;
const viaSpec = () =>
  generateSystemPrompt({ library: kinloreLibrary.toSpec(), promptOptions: M1_PROMPT_OPTIONS });
delete env.OPENUI_RUNTIME_TELEMETRY_ENABLED;
for (let i = 0; i < 200; i += 1) {
  kinloreLibrary.prompt(M1_PROMPT_OPTIONS);
  viaSpec();
}
await settle();
console.log(`
a) default environment, 2 x 200 generations: ${networkAttempts.length} network attempts`);
assert.equal(networkAttempts.length, 0);

const realRandom = Math.random;
Math.random = () => 0;
env.OPENUI_RUNTIME_TELEMETRY_ENABLED = "1";
kinloreLibrary.prompt(M1_PROMPT_OPTIONS);
await settle();
console.log(`b) telemetry on, sample forced, library.prompt(): ${networkAttempts.length} attempts`);
assert.equal(networkAttempts.length, 0);

viaSpec();
await settle();
const controlAttempts = networkAttempts.splice(0);
console.log(
  `c) positive control, generateSystemPrompt(): ${controlAttempts.length} attempt(s), blocked`,
);
for (const a of controlAttempts) console.log(`   ${a.replace(/(https?:\/\/[^/\s]+).*/, "$1/...")}`);
assert.ok(controlAttempts.length > 0, "the guard must catch the telemetry call");

env.OPENUI_TELEMETRY_DISABLED = "1";
viaSpec();
await settle();
console.log(`d) same, plus OPENUI_TELEMETRY_DISABLED=1: ${networkAttempts.length} attempts`);
assert.equal(networkAttempts.length, 0);
Math.random = realRandom;
delete env.OPENUI_RUNTIME_TELEMETRY_ENABLED;
delete env.OPENUI_TELEMETRY_DISABLED;

console.log("prompt check: PASS");
