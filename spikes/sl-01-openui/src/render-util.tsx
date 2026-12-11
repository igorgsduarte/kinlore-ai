// Shared helper: render one response with the OpenUI Renderer to static HTML (Node.js, no DOM).
// Static rendering runs no effects. Query execution, form state and onError are not part of it:
// the Renderer calls onError from an effect, so the checks read errors from the parser instead.
import { Renderer, type Library } from "@openuidev/react-lang";
import { renderToStaticMarkup } from "react-dom/server";

export interface RenderOutcome {
  html: string;
  cards: number;
  /** Text content of the rendered page, without tags. Empty when nothing rendered. */
  text: string;
}

export function renderResponse(
  library: Library,
  response: string,
  isStreaming: boolean,
): RenderOutcome {
  const html = renderToStaticMarkup(
    <Renderer response={response} library={library} isStreaming={isStreaming} />,
  );
  return {
    html,
    cards: (html.match(/<article/g) ?? []).length,
    text: html.replace(/<[^>]*>/g, "").trim(),
  };
}

/** Deterministic pseudo-random numbers (mulberry32), so a failed run can be repeated. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
