import { insightsSectionFallback, isInsightsPath } from "./routes.ts";
import type { InsightLocale } from "./types.ts";

/** Strips a leading `/en` or `/es` segment. */
function stripLocalePrefix(pathname: string): string {
  const rest = pathname.replace(/^\/(en|es)(?=\/|$)/, "");
  return rest === "" ? "/" : rest;
}

/**
 * Path (no locale prefix) of the current page in `targetLocale`.
 *
 * Resource Center URLs are localized (`/insights/<en-slug>` ↔ `/recursos/<es-slug>`),
 * so the language switcher cannot just swap the locale. Every page already
 * declares its counterpart through `<link rel="alternate" hreflang>`; that is the
 * single source of truth read here, with the section index as a safe fallback.
 * Other pages keep their (identical) path, exactly as before.
 */
export function resolveAlternatePath(
  currentPath: string,
  targetLocale: InsightLocale,
  doc: Pick<Document, "querySelector"> | undefined = typeof document === "undefined"
    ? undefined
    : document
): string {
  if (!isInsightsPath(currentPath)) return currentPath;

  try {
    const link = doc?.querySelector<HTMLLinkElement>(
      `link[rel="alternate"][hreflang="${targetLocale}"]`
    );
    const href = link?.getAttribute("href");
    if (href) {
      const path = stripLocalePrefix(new URL(href, "https://corevia.invalid").pathname);
      if (isInsightsPath(path)) return path;
    }
  } catch {
    // fall through to the section index
  }
  return insightsSectionFallback(targetLocale);
}
