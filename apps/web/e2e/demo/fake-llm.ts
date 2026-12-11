// Test-side model of the fake LLM provider contract (FAKE_LLM.md).
// global-setup.ts validates the fixture files with it before the stack starts.
// fake-llm.test.ts uses it to check the fixtures and the match rules.
// The matcher here is the reference for the match rules. The fake provider in apps/ai must give the same result.
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The fixture folder in the repository. compose.e2e.yaml mounts it read-only into the ai service. */
export const FIXTURES_DIR = join(import.meta.dirname, "fixtures");
export const LLM_FIXTURES_FILE = "llm-fixtures.json";
export const DEMO_SCRIPT_FILE = "demo-script.json";

/** Mount point of the fixture folder in the ai container. */
export const CONTAINER_FIXTURES_DIR = "/opt/kinlore/e2e-fixtures";

/** Log markers of the fake provider. The global teardown fails the run when it finds one. */
export const NO_MATCH_MARKER = "FAKE_LLM_NO_MATCH";
export const AMBIGUOUS_MATCH_MARKER = "FAKE_LLM_AMBIGUOUS_MATCH";

export const CALL_SITES = ["chat.route", "chat.generate", "injection_judge"] as const;
export type CallSite = (typeof CALL_SITES)[number];

export const JUDGE_VERDICTS = ["clean", "suspicious", "malicious"] as const;
export type JudgeVerdict = (typeof JUDGE_VERDICTS)[number];

export interface RouteValue {
  needs_retrieval: boolean;
  query: string;
}

export interface JudgeValue {
  verdict: JudgeVerdict;
  score: number;
  reason: string;
}

export type FixtureResponse =
  { kind: "structured"; value: RouteValue | JudgeValue } | { kind: "stream"; chunks: string[] };

export interface LlmFixture {
  id: string;
  callSite: CallSite;
  match: { contains: string[] };
  response: FixtureResponse;
}

export interface LlmFixtureFile {
  version: 1;
  fixtures: LlmFixture[];
}

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_REASON_LENGTH = 500;

class FixtureShapeError extends Error {
  override name = "FixtureShapeError";
}

function fail(path: string, message: string): never {
  throw new FixtureShapeError(`${LLM_FIXTURES_FILE} ${path}: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkKeys(path: string, value: Record<string, unknown>, allowed: readonly string[]): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) fail(path, `unknown key "${key}"`);
  }
}

function nonEmptyString(path: string, value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") fail(path, "must be a non-empty string");
  return value;
}

function nonEmptyStringList(path: string, value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0) fail(path, "must be a non-empty array");
  return value.map((item, index) => nonEmptyString(`${path}[${String(index)}]`, item));
}

function parseRouteValue(path: string, value: unknown): RouteValue {
  if (!isRecord(value)) fail(path, "must be an object");
  checkKeys(path, value, ["needs_retrieval", "query"]);
  if (typeof value.needs_retrieval !== "boolean")
    fail(`${path}.needs_retrieval`, "must be a boolean");
  const query = nonEmptyString(`${path}.query`, value.query);
  return { needs_retrieval: value.needs_retrieval, query };
}

function parseJudgeValue(path: string, value: unknown): JudgeValue {
  if (!isRecord(value)) fail(path, "must be an object");
  checkKeys(path, value, ["verdict", "score", "reason"]);
  const verdict = value.verdict;
  if (!JUDGE_VERDICTS.includes(verdict as JudgeVerdict)) {
    fail(`${path}.verdict`, `must be one of ${JUDGE_VERDICTS.join(", ")}`);
  }
  const score = value.score;
  if (typeof score !== "number" || score < 0 || score > 1) {
    fail(`${path}.score`, "must be a number from 0 to 1");
  }
  const reason = nonEmptyString(`${path}.reason`, value.reason);
  if (reason.length > MAX_REASON_LENGTH) {
    fail(`${path}.reason`, `must have ${String(MAX_REASON_LENGTH)} characters or less`);
  }
  return { verdict: verdict as JudgeVerdict, score, reason };
}

function parseResponse(path: string, callSite: CallSite, value: unknown): FixtureResponse {
  if (!isRecord(value)) fail(path, "must be an object");
  // Each call site has exactly one response kind.
  if (callSite === "chat.generate") {
    checkKeys(path, value, ["kind", "chunks"]);
    if (value.kind !== "stream") fail(`${path}.kind`, `must be "stream" for ${callSite}`);
    return { kind: "stream", chunks: nonEmptyStringList(`${path}.chunks`, value.chunks) };
  }
  checkKeys(path, value, ["kind", "value"]);
  if (value.kind !== "structured") fail(`${path}.kind`, `must be "structured" for ${callSite}`);
  const parsed =
    callSite === "chat.route"
      ? parseRouteValue(`${path}.value`, value.value)
      : parseJudgeValue(`${path}.value`, value.value);
  return { kind: "structured", value: parsed };
}

function parseFixture(path: string, value: unknown): LlmFixture {
  if (!isRecord(value)) fail(path, "must be an object");
  checkKeys(path, value, ["id", "callSite", "match", "response"]);
  const id = nonEmptyString(`${path}.id`, value.id);
  if (!ID_PATTERN.test(id)) fail(`${path}.id`, "must be kebab-case");
  const callSite = value.callSite;
  if (!CALL_SITES.includes(callSite as CallSite)) {
    fail(`${path}.callSite`, `must be one of ${CALL_SITES.join(", ")}`);
  }
  const match = value.match;
  if (!isRecord(match)) fail(`${path}.match`, "must be an object");
  checkKeys(`${path}.match`, match, ["contains"]);
  const contains = nonEmptyStringList(`${path}.match.contains`, match.contains);
  const response = parseResponse(`${path}.response`, callSite as CallSite, value.response);
  return { id, callSite: callSite as CallSite, match: { contains }, response };
}

/** Validates the shape of the fixture file. Throws on the first error. */
export function parseLlmFixtureFile(value: unknown): LlmFixtureFile {
  if (!isRecord(value)) fail("$", "must be an object");
  checkKeys("$", value, ["$comment", "version", "fixtures"]);
  if (value.version !== 1) fail("$.version", "must be 1");
  if (!Array.isArray(value.fixtures) || value.fixtures.length === 0) {
    fail("$.fixtures", "must be a non-empty array");
  }
  const fixtures = value.fixtures.map((item, index) =>
    parseFixture(`$.fixtures[${String(index)}]`, item),
  );
  const ids = new Set<string>();
  for (const fixture of fixtures) {
    if (ids.has(fixture.id)) fail("$.fixtures", `duplicate id "${fixture.id}"`);
    ids.add(fixture.id);
  }
  return { version: 1, fixtures };
}

export function readJsonFixture(fileName: string, dir: string = FIXTURES_DIR): unknown {
  return JSON.parse(readFileSync(join(dir, fileName), "utf8"));
}

export function loadLlmFixtures(dir: string = FIXTURES_DIR): LlmFixtureFile {
  return parseLlmFixtureFile(readJsonFixture(LLM_FIXTURES_FILE, dir));
}

/** Match normalization: Unicode NFC, lower case, each whitespace run becomes one space, trimmed. */
export function normalizeForMatch(text: string): string {
  return text.normalize("NFC").toLowerCase().replace(/\s+/gu, " ").trim();
}

export function fixtureMatches(fixture: LlmFixture, matchText: string): boolean {
  const text = normalizeForMatch(matchText);
  return fixture.match.contains.every((part) => text.includes(normalizeForMatch(part)));
}

export type MatchResult =
  | { status: "match"; fixture: LlmFixture }
  | { status: "no-match" }
  | { status: "ambiguous"; ids: string[] };

/** Exactly one fixture of the call site must match. Zero or two or more matches are errors. */
export function findFixture(
  file: LlmFixtureFile,
  callSite: CallSite,
  matchText: string,
): MatchResult {
  const matches = file.fixtures.filter(
    (fixture) => fixture.callSite === callSite && fixtureMatches(fixture, matchText),
  );
  const [first] = matches;
  if (first === undefined) return { status: "no-match" };
  if (matches.length > 1) return { status: "ambiguous", ids: matches.map((item) => item.id) };
  return { status: "match", fixture: first };
}
