// Spike library: registers AssetCard (and a small AssetList root) with OpenUI.
// No cloud option, no Thesys key: createLibrary is a local, in-process call.
import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod";
import { assetCardSchema } from "./asset-card-schema";

export const AssetCard = defineComponent({
  name: "AssetCard",
  description: "Shows one asset from the search results: type, title and a short summary.",
  props: assetCardSchema,
  // Same markup as the placeholder in packages/genui/src/components/asset-card/asset-card.tsx.
  component: ({ props }) => (
    <article aria-label={props.title} data-uri={props.uri}>
      <p>{props.type}</p>
      <h3>{props.title}</h3>
      {props.summary ? <p>{props.summary}</p> : null}
    </article>
  ),
});

export const AssetList = defineComponent({
  name: "AssetList",
  description: "A vertical list of asset cards. Use it as the root of an answer with assets.",
  props: z.object({
    cards: z.array(AssetCard.ref).describe("The asset cards, most relevant first."),
  }),
  component: ({ props, renderNode }) => (
    <section data-component="AssetList">{renderNode(props.cards)}</section>
  ),
});

export const library = createLibrary({
  components: [AssetList, AssetCard],
  root: "AssetList",
});
