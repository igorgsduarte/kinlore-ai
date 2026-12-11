/**
 * The Kinlore OpenUI component library. It is the security boundary of the chat:
 * the renderer can show only the components that are registered here.
 *
 * TODO(M-1, day 1 spike): register the components with createLibrary from
 * @openuidev/react-lang and confirm that the system prompt generation works
 * without a Thesys account (docs/PRD.md assumption AS1).
 */
import { AssetCard } from "./components/asset-card/asset-card";
import { assetCardSchema } from "./components/asset-card/schema";

export const components = {
  AssetCard: { schema: assetCardSchema, component: AssetCard },
} as const;
