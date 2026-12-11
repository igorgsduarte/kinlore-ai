// Spike SL-01, subtask 01a: render fixed OpenUI Lang samples to static HTML and check the output.
// Run: pnpm render (from spikes/sl-01-openui). No LLM call, no network, no Thesys key.
import { networkAttempts } from "./no-network";
import assert from "node:assert/strict";
import { createParser, Renderer, type OpenUIError } from "@openuidev/react-lang";
import { renderToStaticMarkup } from "react-dom/server";
import { library } from "./library";
import { SAMPLES } from "./samples";

interface Outcome {
  html: string;
  errors: OpenUIError[];
}

function render(response: string): Outcome {
  const errors: OpenUIError[] = [];
  const html = renderToStaticMarkup(
    <Renderer
      response={response}
      library={library}
      isStreaming={false}
      onError={(e) => errors.push(...e)}
    />,
  );
  return { html, errors };
}

const parser = createParser(library.toJSONSchema(), library.root);

function parseErrors(response: string): string[] {
  const result = parser.parse(response);
  return (result.meta.errors ?? []).map((e) => `${e.code}: ${e.message ?? ""}`.trim());
}

let failed = 0;
for (const sample of SAMPLES) {
  const { html } = render(sample.source);
  const errors = parseErrors(sample.source);
  console.log(`\n=== ${sample.name}`);
  console.log(`html:   ${html}`);
  console.log(`parser: ${errors.length === 0 ? "no errors" : errors.join(" | ")}`);
  try {
    sample.check(html, errors);
    console.log("check:  PASS");
  } catch (error) {
    failed += 1;
    console.log(`check:  FAIL ${(error as Error).message}`);
  }
}

// Give any deferred side effect (for example opt-in telemetry) time to start.
await new Promise((resolve) => setTimeout(resolve, 500));

console.log(`\n${SAMPLES.length - failed}/${SAMPLES.length} checks passed.`);
console.log(
  `Network attempts: ${networkAttempts.length === 0 ? "none" : networkAttempts.join(", ")}`,
);
assert.equal(failed, 0, "Some render checks failed.");
assert.deepEqual(networkAttempts, [], "The render path tried to use the network.");
