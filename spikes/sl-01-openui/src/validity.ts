// The validity rule for subtask 01c: is one model answer "valid OpenUI Lang" for M-1?
// The rule is exact and automatic, so two people get the same count.
// See docs/spikes/0001-openui-self-hosted.md, section "Inputs for 01c".
import { createParser, type ElementNode, type ParseResult } from "@openuidev/react-lang";
import { components } from "@kinlore/genui";
import { kinloreLibrary } from "./kinlore-library";

const parser = createParser(kinloreLibrary.toJSONSchema(), "AssetList");

export interface Verdict {
  valid: boolean;
  /** Empty when valid. Otherwise one short code per failed rule (V1 to V7). */
  failed: string[];
  cardCount: number;
  /** URIs of the cards that passed. 01c uses them for the grounding metric. */
  uris: string[];
}

function cardsOf(root: ElementNode | null): unknown[] {
  const cards = (root?.props as { cards?: unknown } | undefined)?.cards;
  return Array.isArray(cards) ? cards : [];
}

/** Classifies a complete (not streamed) model answer. Text outside the fenced block is ignored. */
export function classifyOutput(answer: string): Verdict {
  const failed: string[] = [];
  let result: ParseResult;
  try {
    result = parser.parse(answer);
  } catch {
    return { valid: false, failed: ["V0 parser exception"], cardCount: 0, uris: [] };
  }
  const blocks = answer.match(/^[ \t]*```/gm)?.length ?? 0;
  if (blocks > 2) failed.push("V1 more than one fenced block");
  if (result.root === null || result.root.typeName !== "AssetList")
    failed.push("V2 no AssetList root");
  const errors = result.meta.errors.filter((e) => e.severity !== "warning");
  if (errors.length > 0) failed.push(`V3 parser errors: ${errors.map((e) => e.code).join(",")}`);
  if (result.meta.incomplete || result.meta.unresolved.length > 0)
    failed.push("V4 incomplete or unresolved references");
  if (
    result.queryStatements.length > 0 ||
    result.mutationStatements.length > 0 ||
    Object.keys(result.stateDeclarations).length > 0
  )
    failed.push("V5 Query, Mutation or $variable (not allowed in M-1)");
  const cards = cardsOf(result.root);
  const uris: string[] = [];
  let strictFailures = 0;
  for (const card of cards) {
    const node = card as ElementNode | null;
    if (!node || node.typeName !== "AssetCard") {
      strictFailures += 1;
      continue;
    }
    const parsed = components.AssetCard.schema.safeParse(node.props);
    if (parsed.success) uris.push(parsed.data.uri);
    else strictFailures += 1;
  }
  if (strictFailures > 0) failed.push(`V6 ${strictFailures} card(s) fail the strict Zod schema`);
  if (cards.length === 0) failed.push("V7 no AssetCard");
  return { valid: failed.length === 0, failed, cardCount: cards.length, uris };
}
