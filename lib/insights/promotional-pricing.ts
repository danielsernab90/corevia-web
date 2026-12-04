/**
 * Maintainable promotional pricing windows for Insights educational articles.
 * Dependency-free so tests and server components share the same cutoff logic.
 */

/** December 2026 website / local-visibility promotional references (Colombia). */
export const DECEMBER_2026_VISIBILITY_PROMO = {
  id: "december-2026-web-visibility",
  /** Inclusive end of day in America/Bogota (UTC−5, no DST). */
  endsAtIso: "2026-12-14T23:59:59.999-05:00",
  amountsCop: {
    businessProfileSetup: 100_000,
    landingPage: 199_000,
    professionalWebsite: 399_000,
    premiumWebsite: 699_000,
    domainApproxAnnual: 60_000,
  },
} as const;

export function isPromoActive(
  endsAtIso: string,
  now: Date = new Date()
): boolean {
  const end = Date.parse(endsAtIso);
  if (!Number.isFinite(end)) return false;
  return now.getTime() <= end;
}

export function isDecember2026VisibilityPromoActive(
  now: Date = new Date()
): boolean {
  return isPromoActive(DECEMBER_2026_VISIBILITY_PROMO.endsAtIso, now);
}

export function formatCopReference(
  amount: number,
  locale: "es" | "en"
): string {
  if (locale === "es") {
    return `$${amount.toLocaleString("es-CO")} COP`;
  }
  return `COP ${amount.toLocaleString("en-US")}`;
}
