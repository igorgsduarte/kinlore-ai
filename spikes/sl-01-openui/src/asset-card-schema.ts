// Mirror of packages/genui/src/components/asset-card/schema.ts (commit 61a8cb8).
// The spike copies the schema because packages/genui has no installed dependencies
// in this worktree and the spike must not change that package.
import { z } from "zod";

export const assetCardSchema = z.object({
  uri: z
    .string()
    .startsWith("kinlore://")
    .max(300)
    .describe("Asset URI from a search result, for example kinlore://acme/prompt/code-review."),
  title: z.string().max(200).describe("Asset title from the search result."),
  type: z.enum(["prompt", "skill", "agent", "document"]).describe("Asset type."),
  summary: z.string().max(400).optional().describe("One or two sentences: why this asset helps."),
});

export type AssetCardProps = z.infer<typeof assetCardSchema>;
