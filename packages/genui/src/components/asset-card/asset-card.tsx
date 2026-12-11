import type { AssetCardProps } from "./schema";

/**
 * Placeholder implementation. M-1 replaces the markup with shadcn/ui Card primitives
 * and i18n keys (kinlore-genui-component skill, step 3).
 */
export function AssetCard({ uri, title, type, summary }: AssetCardProps) {
  return (
    <article aria-label={title} data-uri={uri}>
      <p>{type}</p>
      <h3>{title}</h3>
      {summary ? <p>{summary}</p> : null}
    </article>
  );
}
