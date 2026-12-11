import { z } from "zod";

/**
 * Allow-list of actions that generative UI components can trigger.
 * The onAction handler in apps/web rejects every action that is not here.
 * Actions that write data create drafts only. They never publish.
 */
export const actionSchemas = {
  open_asset: z.object({ uri: z.string().startsWith("kinlore://").max(300) }),
  copy_text: z.object({ text: z.string().max(20_000) }),
  render_prompt: z.object({
    uri: z.string().startsWith("kinlore://").max(300),
    variables: z.record(z.string().max(100), z.string().max(5_000)),
  }),
} as const;

export type ActionName = keyof typeof actionSchemas;

export type ParsedAction = {
  [K in ActionName]: { name: K; payload: z.infer<(typeof actionSchemas)[K]> };
}[ActionName];

export function parseAction(name: string, payload: unknown): ParsedAction | undefined {
  if (!Object.hasOwn(actionSchemas, name)) return undefined;
  const key = name as ActionName;
  const result = actionSchemas[key].safeParse(payload);
  return result.success ? ({ name: key, payload: result.data } as ParsedAction) : undefined;
}
