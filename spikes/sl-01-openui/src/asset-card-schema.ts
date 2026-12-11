// 01a copied this schema. 01b imports it from the real @kinlore/genui package
// (a "file:" dependency of the spike). Run "pnpm install" again after a change in packages/genui.
import { components } from "@kinlore/genui";
import type { z } from "zod";

export const assetCardSchema = components.AssetCard.schema;

export type AssetCardProps = z.infer<typeof assetCardSchema>;
