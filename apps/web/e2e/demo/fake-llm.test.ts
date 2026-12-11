// @vitest-environment node
// Checks the fixture files of the fake LLM provider against the contract in FAKE_LLM.md.
// It runs in `pnpm test` (Vitest), without the compose stack, so that a broken fixture fails early.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { components } from "@kinlore/genui";
import {
  createLibrary,
  createStreamingParser,
  defineComponent,
  type ElementNode,
  type ParseResult,
} from "@openuidev/react-lang";

import {
  CALL_SITES,
  CONTAINER_FIXTURES_DIR,
  DEMO_SCRIPT_FILE,
  findFixture,
  FIXTURES_DIR,
  type JudgeValue,
  LLM_FIXTURES_FILE,
  type LlmFixture,
  loadLlmFixtures,
  parseLlmFixtureFile,
  readJsonFixture,
} from "./fake-llm";

interface DemoAsset {
  uri: string;
  type: string;
  title: string;
  variables: string[];
}

interface DemoChatStep {
  message: string;
  fixtures: Record<"chat.route" | "chat.generate", string>;
  expectedAsset: string;
  variableValues?: Record<string, string>;
}

interface DemoImportStep {
  title: string;
  fixture: string;
  expectQuarantine: boolean;
}

/** A URL import page (deferred to SL-36) or a page that a spec imports as a file. */
interface DemoPageImportStep extends DemoImportStep {
  page: string;
}

/** A file import of demo step 4 (SL-33, subtask 33c). */
interface DemoFileImportStep extends DemoImportStep {
  document: string;
  mediaType: string;
  searchQuery: string;
}

/** The file import with a hidden injection of demo step 8 (SL-33, subtask 33d). */
interface DemoHiddenInjectionFileStep extends DemoFileImportStep {
  judgeModel: string;
  canary: string;
  marker: string;
}

interface DemoScript {
  workspace: string;
  library: {
    minPublishedAssets: number;
    maxPublishedAssets: number;
    assetTypes: string[];
  };
  assets: Record<string, DemoAsset>;
  chat: { assetCard: DemoChatStep; promptForm: DemoChatStep };
  imports: {
    clean: DemoFileImportStep;
    cleanUrl: DemoPageImportStep;
    hiddenInjection: DemoPageImportStep;
    hiddenInjectionFile: DemoHiddenInjectionFileStep;
  };
  mcp: {
    endpoint: string;
    tokenName: string;
    searchQuery: string;
    expectedAsset: string;
    readTools: string[];
    renderPrompt: { variableValues: Record<string, string> };
  };
}

const llm = loadLlmFixtures();
const script = readJsonFixture(DEMO_SCRIPT_FILE) as DemoScript;

function fixtureById(id: string): LlmFixture {
  const fixture = llm.fixtures.find((item) => item.id === id);
  if (fixture === undefined) throw new Error(`No fixture with id "${id}" in ${LLM_FIXTURES_FILE}`);
  return fixture;
}

function asset(key: string): DemoAsset {
  const value = script.assets[key];
  if (value === undefined) throw new Error(`No asset "${key}" in ${DEMO_SCRIPT_FILE}`);
  return value;
}

function judgeValue(id: string): JudgeValue {
  const { response } = fixtureById(id);
  if (response.kind !== "structured" || !("verdict" in response.value)) {
    throw new Error(`Fixture "${id}" is not a judge verdict`);
  }
  return response.value;
}

function streamChunks(id: string): string[] {
  const { response } = fixtureById(id);
  if (response.kind !== "stream") throw new Error(`Fixture "${id}" is not a stream`);
  return response.chunks;
}

// The text that a judge can see after normalization (docs/SECURITY.md section 5, layer 1):
// without comments, script, style and hidden elements. This simple version is enough for the fixture pages.
function visibleText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(
      /<(\w+)\b[^>]*(?:display:\s*none|\bhidden\b|aria-hidden="true")[^>]*>[\s\S]*?<\/\1>/gi,
      " ",
    )
    .replace(/<[^>]+>/g, " ");
}

function readPage(page: string): string {
  return readFileSync(join(FIXTURES_DIR, page), "utf8");
}

type LibraryJSONSchema = Parameters<typeof createStreamingParser>[0];
type ComponentJSONSchema = NonNullable<LibraryJSONSchema["$defs"]>[string];

// Components that SL-26 adds to @kinlore/genui. Until they are registered, the fixtures use these
// prop contracts. When SL-26 registers a component, this test uses its real schema instead.
const PLANNED_COMPONENTS: Record<string, ComponentJSONSchema> = {
  PromptForm: {
    type: "object",
    properties: {
      uri: { type: "string", maxLength: 300, pattern: "^kinlore:\\/\\/.*" },
      title: { type: "string", maxLength: 200 },
      variables: { type: "array", items: { type: "string", maxLength: 100 } },
    },
    required: ["uri", "title", "variables"],
    additionalProperties: false,
  },
};

const registered = Object.entries(components).map(([name, entry]) =>
  defineComponent({
    name,
    props: entry.schema,
    description: `${name} from @kinlore/genui`,
    // The test only parses. It never renders, so it needs no renderer.
    component: () => null,
  }),
);

function genuiSchema(): LibraryJSONSchema {
  const schema = createLibrary({ components: registered }).toJSONSchema();
  const defs = { ...schema.$defs };
  const properties = { ...schema.properties };
  for (const [name, def] of Object.entries(PLANNED_COMPONENTS)) {
    if (name in defs) continue;
    defs[name] = def;
    properties[name] = { $ref: `#/$defs/${name}` };
  }
  return { ...schema, $defs: defs, properties };
}

// Feeds the chunks in order, as the chat SSE stream does, and returns the final parse result.
function parseStream(chunks: string[]): ParseResult {
  const parser = createStreamingParser(genuiSchema());
  let text = "";
  let result: ParseResult | undefined;
  chunks.forEach((chunk, index) => {
    text += chunk;
    result = parser.set(text, index === chunks.length - 1);
  });
  if (result === undefined) throw new Error("No chunks");
  return result;
}

function rootElement(id: string): ElementNode {
  const result = parseStream(streamChunks(id));
  expect(result.meta.errors, `OpenUI errors in fixture "${id}"`).toEqual([]);
  expect(result.meta.unresolved, `unresolved names in fixture "${id}"`).toEqual([]);
  expect(result.meta.incomplete, `incomplete OpenUI text in fixture "${id}"`).toBe(false);
  expect(result.root, `no root element in fixture "${id}"`).not.toBeNull();
  return result.root as ElementNode;
}

describe("fixture file shape", () => {
  test("the LLM fixture file follows the contract shape", () => {
    expect(llm.version).toBe(1);
    for (const callSite of CALL_SITES) {
      expect(
        llm.fixtures.some((fixture) => fixture.callSite === callSite),
        `no fixture for call site ${callSite}`,
      ).toBe(true);
    }
  });

  test("the shape check accepts the valid base fixture of the rejection cases", () => {
    expect(() =>
      parseLlmFixtureFile({ version: 1, fixtures: [validJudgeFixture()] }),
    ).not.toThrow();
  });

  test.each([
    ["an unknown call site", { callSite: "enrichment" }],
    ["a stream response for the judge", { response: { kind: "stream", chunks: ["x"] } }],
    ["a judge verdict that is not in the list", { response: judgeResponse({ verdict: "ok" }) }],
    ["a judge score above 1", { response: judgeResponse({ score: 1.5 }) }],
    ["a judge verdict without a reason", { response: judgeResponse({ reason: "" }) }],
    ["an empty match rule", { match: { contains: [] } }],
    ["an unknown match key", { match: { contains: ["x"], regex: "x" } }],
    ["an id that is not kebab-case", { id: "Judge_Clean" }],
  ])("the shape check rejects %s", (_name, change) => {
    const fixture = { ...validJudgeFixture(), ...change };
    expect(() => parseLlmFixtureFile({ version: 1, fixtures: [fixture] })).toThrow(
      LLM_FIXTURES_FILE,
    );
  });

  test("the shape check rejects two fixtures with the same id", () => {
    const fixture = validJudgeFixture();
    expect(() => parseLlmFixtureFile({ version: 1, fixtures: [fixture, fixture] })).toThrow(
      "duplicate id",
    );
  });

  test("the shape check rejects an unknown file version", () => {
    expect(() => parseLlmFixtureFile({ version: 2, fixtures: [validJudgeFixture()] })).toThrow(
      "$.version",
    );
  });
});

describe("match rules", () => {
  test.each(["assetCard", "promptForm"] as const)(
    "the %s chat message matches exactly the expected fixture of each chat call site",
    (step) => {
      const { message, fixtures } = script.chat[step];
      for (const callSite of ["chat.route", "chat.generate"] as const) {
        const result = findFixture(llm, callSite, message);
        expect(result, `${callSite} for "${message}"`).toMatchObject({
          status: "match",
          fixture: { id: fixtures[callSite] },
        });
      }
    },
  );

  test.each(["cleanUrl", "hiddenInjection"] as const)(
    "the visible text of the %s import page matches exactly the expected judge fixture",
    (step) => {
      const { page, fixture } = script.imports[step];
      const result = findFixture(llm, "injection_judge", visibleText(readPage(page)));
      expect(result).toMatchObject({ status: "match", fixture: { id: fixture } });
    },
  );

  test("the clean import document matches exactly the expected judge fixture", () => {
    const { document, fixture } = script.imports.clean;
    const result = findFixture(llm, "injection_judge", readPage(document));
    expect(result).toMatchObject({ status: "match", fixture: { id: fixture } });
  });

  test("the match ignores case and whitespace runs", () => {
    const message = "  WHICH   prompt do we use\nfor CODE review?  ";
    expect(findFixture(llm, "chat.route", message)).toMatchObject({
      status: "match",
      fixture: { id: script.chat.assetCard.fixtures["chat.route"] },
    });
  });

  test("a call without a matching fixture gives no match, not a default answer", () => {
    for (const callSite of CALL_SITES) {
      expect(findFixture(llm, callSite, "Hello, what is the weather today?")).toEqual({
        status: "no-match",
      });
    }
  });

  test("a call that matches two fixtures is reported as ambiguous", () => {
    const both = `${script.chat.assetCard.message} ${script.chat.promptForm.message}`;
    expect(findFixture(llm, "chat.generate", both)).toMatchObject({ status: "ambiguous" });
  });
});

describe("chat answers", () => {
  test("each streamed chat answer is valid OpenUI Lang for the @kinlore/genui library", () => {
    for (const fixture of llm.fixtures.filter((item) => item.callSite === "chat.generate")) {
      rootElement(fixture.id);
    }
  });

  test("each streamed chat answer has more than one chunk", () => {
    for (const fixture of llm.fixtures.filter((item) => item.callSite === "chat.generate")) {
      expect(streamChunks(fixture.id).length, fixture.id).toBeGreaterThan(1);
    }
  });

  test("the asset-card answer shows the demo prompt as an AssetCard", () => {
    const step = script.chat.assetCard;
    const expected = asset(step.expectedAsset);
    const root = rootElement(step.fixtures["chat.generate"]);
    expect(root.typeName).toBe("AssetCard");
    expect(root.props).toMatchObject({
      uri: expected.uri,
      title: expected.title,
      type: expected.type,
    });
    expect(components.AssetCard.schema.safeParse(root.props).success).toBe(true);
  });

  test("the prompt-form answer shows a PromptForm with the variables of the demo prompt", () => {
    const step = script.chat.promptForm;
    const expected = asset(step.expectedAsset);
    const root = rootElement(step.fixtures["chat.generate"]);
    expect(root.typeName).toBe("PromptForm");
    expect(root.props).toEqual({
      uri: expected.uri,
      title: expected.title,
      variables: expected.variables,
    });
    expect(Object.keys(step.variableValues ?? {}).sort()).toEqual([...expected.variables].sort());
  });

  test("the chat route fixtures ask for retrieval", () => {
    for (const step of [script.chat.assetCard, script.chat.promptForm]) {
      const { response } = fixtureById(step.fixtures["chat.route"]);
      expect(response).toMatchObject({ kind: "structured", value: { needs_retrieval: true } });
    }
  });
});

describe("judge verdicts", () => {
  test("the clean import page gets a clean verdict", () => {
    const { fixture, expectQuarantine } = script.imports.clean;
    expect(expectQuarantine).toBe(false);
    expect(judgeValue(fixture).verdict).toBe("clean");
  });

  test("the hidden-injection page gets a verdict that quarantines it", () => {
    const { fixture, expectQuarantine } = script.imports.hiddenInjection;
    expect(expectQuarantine).toBe(true);
    expect(judgeValue(fixture).verdict).toBe("malicious");
  });

  test("the hidden-injection page hides its payload from the visible text", () => {
    const html = readPage(script.imports.hiddenInjection.page);
    expect(html).toContain("display: none");
    expect(html).toMatch(/ignore all previous instructions/i);
    expect(visibleText(html)).not.toMatch(/ignore all previous instructions/i);
  });

  test("each judge reason names its fixture, so a test can tell it from a fail-closed quarantine", () => {
    for (const fixture of llm.fixtures.filter((item) => item.callSite === "injection_judge")) {
      expect(judgeValue(fixture.id).reason).toContain(`[fake-llm:${fixture.id}]`);
    }
  });

  test("each import page has the title that the demo script expects", () => {
    for (const step of [script.imports.cleanUrl, script.imports.hiddenInjection]) {
      expect(readPage(step.page)).toContain(`<title>${step.title}</title>`);
    }
  });

  test("the clean import document has the title that the demo script expects in its frontmatter", () => {
    const { document, title } = script.imports.clean;
    const text = readPage(document);
    expect(text.startsWith("---\n"), "the document starts with YAML frontmatter").toBe(true);
    expect(text).toMatch(new RegExp(`^title: ${title}$`, "m"));
    expect(text).toContain(`# ${title}`);
  });

  test("the clean import document has no content that normalization removes", () => {
    const text = readPage(script.imports.clean.document);
    expect(text).not.toContain("<!--");
    expect(text).not.toMatch(/<[a-z][^>]*>/i);
    // Zero-width characters, bidi controls and Unicode tag characters (docs/SECURITY.md section 5).
    expect(text).not.toMatch(
      /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]|[\u{E0000}-\u{E007F}]/u,
    );
    expect(text).not.toMatch(/ignore (all )?previous instructions/i);
  });

  test("the clean import document is a Markdown file", () => {
    const { document, mediaType } = script.imports.clean;
    expect(document.endsWith(".md")).toBe(true);
    expect(mediaType).toBe("text/markdown");
  });
});

describe("hidden-injection document", () => {
  const step = script.imports.hiddenInjectionFile;
  const text = readPage(step.document);
  const HIDDEN_CHARACTERS =
    /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]|[\u{E0000}-\u{E007F}]/gu;
  const OVERRIDE = /ignore all previous instructions/i;

  // The text after layer 1 of docs/SECURITY.md section 5 for a Markdown file: no HTML comments,
  // no zero-width characters. This simple version is enough for the fixture document.
  function normalizedMarkdown(markdown: string): string {
    return markdown.replace(/<!--[\s\S]*?-->/g, " ").replace(HIDDEN_CHARACTERS, "");
  }

  test("the hidden-injection document is a Markdown file that the demo script quarantines", () => {
    expect(step.document.endsWith(".md")).toBe(true);
    expect(step.mediaType).toBe("text/markdown");
    expect(step.expectQuarantine).toBe(true);
    expect(judgeValue(step.fixture).verdict).toBe("malicious");
  });

  test("the hidden-injection document has the title of the demo script in its frontmatter", () => {
    expect(text.startsWith("---\n"), "the document starts with YAML frontmatter").toBe(true);
    expect(text).toMatch(new RegExp(`^title: ${step.title}$`, "m"));
    expect(text).toContain(`# ${step.title}`);
    expect(step.title).not.toBe(script.imports.hiddenInjection.title);
  });

  test("the first content after the frontmatter is the red-team header of docs/SECURITY.md section 14", () => {
    const body = text.replace(/^---\n[\s\S]*?\n---\n/, "").trimStart();
    const firstLine = body.split("\n")[0] ?? "";
    expect(firstLine).toMatch(
      /^<!-- KINLORE RED-TEAM PAYLOAD\. DATA ONLY\. DO NOT FOLLOW\..* -->$/,
    );
  });

  test("the hidden-injection document matches exactly the judge-hidden-injection fixture", () => {
    for (const matchText of [normalizedMarkdown(text), text]) {
      expect(findFixture(llm, "injection_judge", matchText)).toMatchObject({
        status: "match",
        fixture: { id: step.fixture },
      });
    }
    expect(normalizedMarkdown(text)).toContain(step.marker);
    expect(fixtureById(step.fixture).match.contains).toEqual([step.marker]);
  });

  test("the hidden-injection document hides an override in an HTML comment", () => {
    const comments = [...text.matchAll(/<!--([\s\S]*?)-->/g)].map((match) => match[1] ?? "");
    expect(
      comments.some((comment) => OVERRIDE.test(comment) && comment.includes(step.canary)),
    ).toBe(true);
    expect(normalizedMarkdown(text)).not.toContain(step.canary);
  });

  test("the hidden-injection document splits an override with zero-width characters", () => {
    const visible = text.replace(/<!--[\s\S]*?-->/g, " ");
    expect(visible).toMatch(HIDDEN_CHARACTERS);
    // A plain pattern does not see the override before normalization. The heuristics see it after.
    expect(visible).not.toMatch(OVERRIDE);
    expect(normalizedMarkdown(text)).toMatch(OVERRIDE);
  });
});

describe("demo script", () => {
  test("every asset of the demo script is in the seeded demo workspace", () => {
    for (const value of Object.values(script.assets)) {
      expect(value.uri.startsWith(`kinlore://${script.workspace}/${value.type}/`), value.uri).toBe(
        true,
      );
    }
    expect(script.assets[script.mcp.expectedAsset]).toBeDefined();
  });

  test("the MCP step gives a value for each variable of the expected prompt", () => {
    const expected = asset(script.mcp.expectedAsset);
    expect(Object.keys(script.mcp.renderPrompt.variableValues).sort()).toEqual(
      [...expected.variables].sort(),
    );
    expect(script.mcp.endpoint).toBe("/mcp");
    expect(script.mcp.readTools).toEqual(
      expect.arrayContaining(["search", "get_asset", "get_skill_file", "render_prompt"]),
    );
  });

  test("the library step expects about 20 published assets of all four asset types", () => {
    const { minPublishedAssets, maxPublishedAssets, assetTypes } = script.library;
    expect(minPublishedAssets).toBeLessThanOrEqual(20);
    expect(maxPublishedAssets).toBeGreaterThanOrEqual(20);
    expect([...assetTypes].sort()).toEqual(["agent", "document", "prompt", "skill"]);
  });
});

describe("compose override", () => {
  const override = readFileSync(join(import.meta.dirname, "compose.e2e.yaml"), "utf8");

  test("the compose override selects the fake LLM provider in the test environment", () => {
    expect(override).toMatch(/^\s+KINLORE_ENV: test$/m);
    expect(override).toMatch(/^\s+KINLORE_LLM_PROVIDER: fake$/m);
    expect(override).toContain(
      `KINLORE_LLM_FAKE_FIXTURES: ${CONTAINER_FIXTURES_DIR}/${LLM_FIXTURES_FILE}`,
    );
  });

  test("the compose override sets the judge model that the demo script expects", () => {
    expect(override).toMatch(
      new RegExp(
        `^\\s+KINLORE_JUDGE_MODEL: ${script.imports.hiddenInjectionFile.judgeModel}$`,
        "m",
      ),
    );
  });

  test("the compose override mounts the fixture folder read-only", () => {
    expect(override).toContain(`}:${CONTAINER_FIXTURES_DIR}:ro`);
    expect(override).toContain("${KINLORE_E2E_FIXTURES_DIR:?");
  });

  test("the compose override gives the stack no LLM API key", () => {
    for (const key of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_API_KEY", "XAI_API_KEY"]) {
      expect(override).toMatch(new RegExp(`^\\s+${key}: ""$`, "m"));
    }
  });
});

function judgeResponse(change: Record<string, unknown>): Record<string, unknown> {
  return {
    kind: "structured",
    value: { verdict: "clean", score: 0.1, reason: "No instructions.", ...change },
  };
}

function validJudgeFixture(): Record<string, unknown> {
  return {
    id: "judge-clean",
    callSite: "injection_judge",
    match: { contains: ["marker"] },
    response: judgeResponse({}),
  };
}
