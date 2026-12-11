/**
 * Returns a safe link target, or undefined.
 * Allows only https: URLs and internal routes that start with one "/".
 * Model output is untrusted (docs/SECURITY.md section 6).
 */
export function safeHref(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const href = value.trim();
  if (href.startsWith("/") && !href.startsWith("//") && !href.includes("\\")) return href;
  try {
    const url = new URL(href);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
