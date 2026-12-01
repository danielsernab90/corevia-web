import type { InsightLocale } from "./types.ts";

const INTL_LOCALE: Record<InsightLocale, string> = { en: "en-US", es: "es-CO" };

/** Formats an ISO calendar date (YYYY-MM-DD) without any timezone drift. */
export function formatInsightDate(
  isoDate: string,
  locale: InsightLocale,
  style: "medium" | "long" = "long"
): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    dateStyle: style,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}
