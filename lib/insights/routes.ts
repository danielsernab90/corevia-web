import type { InsightLocale } from "./types.ts";

/**
 * Localized public routes of the Resource Center. Spanish uses `/recursos`,
 * English `/insights`. Paths here have no locale prefix (next-intl adds it).
 */
export const INSIGHTS_BASE_PATH: Record<InsightLocale, string> = {
  en: "/insights",
  es: "/recursos",
};

export function insightsIndexPath(locale: InsightLocale): string {
  return INSIGHTS_BASE_PATH[locale];
}

export function insightsArticlePath(locale: InsightLocale, slug: string): string {
  return `${INSIGHTS_BASE_PATH[locale]}/${slug}`;
}

/** True when `pathname` (locale prefix already removed) is in the Resource Center. */
export function isInsightsPath(pathname: string): boolean {
  return /^\/(insights|recursos)(\/|$)/.test(pathname);
}

/**
 * Same-section fallback used when no alternate-language URL is known: the
 * Resource Center index of the target language.
 */
export function insightsSectionFallback(targetLocale: InsightLocale): string {
  return INSIGHTS_BASE_PATH[targetLocale];
}
