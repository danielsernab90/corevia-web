import { getLocale, getTranslations } from "next-intl/server";

import {
  DECEMBER_2026_VISIBILITY_PROMO,
  formatCopReference,
  isDecember2026VisibilityPromoActive,
} from "@/lib/insights/promotional-pricing";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Section 8 pricing table with maintainable Dec 2026 promo expiration.
 * After the cutoff, amounts remain visible as historical promotional references.
 */
export async function VisibilityPromoPricing() {
  const locale = (await getLocale()) === "es" ? "es" : "en";
  const t = await getTranslations("Insights.visibilityPricing");
  const active = isDecember2026VisibilityPromoActive();
  const amounts = DECEMBER_2026_VISIBILITY_PROMO.amountsCop;

  const rows: [string, string][] = [
    [t("rows.profileFree"), t("free")],
    [
      t("rows.profileSetup"),
      `${t("from")} ${formatCopReference(amounts.businessProfileSetup, locale)}`,
    ],
    [
      t("rows.landing"),
      `${t("from")} ${formatCopReference(amounts.landingPage, locale)}`,
    ],
    [
      t("rows.professional"),
      `${t("from")} ${formatCopReference(amounts.professionalWebsite, locale)}`,
    ],
    [
      t("rows.premium"),
      `${t("from")} ${formatCopReference(amounts.premiumWebsite, locale)}`,
    ],
    [
      t("rows.domain"),
      `${t("approx")} ${formatCopReference(amounts.domainApproxAnnual, locale)} ${t("perYear")}`,
    ],
    [t("rows.hosting"), t("hostingNote")],
    [t("rows.seo"), t("seoNote")],
  ];

  return (
    <div className="mt-8 space-y-4">
      <div
        role="region"
        aria-label={t("caption")}
        tabIndex={0}
        className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <table className="w-full min-w-[28rem] border-collapse text-left text-[0.9375rem] leading-relaxed">
          <caption className="border-b border-border bg-muted/60 px-4 py-3 text-left text-caption font-semibold text-foreground">
            {t("caption")}
          </caption>
          <thead>
            <tr className="border-b border-border">
              <th
                scope="col"
                className="px-4 py-3 text-caption font-semibold tracking-wide text-muted-foreground uppercase"
              >
                {t("columns.service")}
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-caption font-semibold tracking-wide text-muted-foreground uppercase"
              >
                {t("columns.investment")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([service, investment]) => (
              <tr key={service} className="border-b border-border last:border-b-0">
                <th
                  scope="row"
                  className="px-4 py-3.5 align-top font-semibold text-foreground"
                >
                  {service}
                </th>
                <td className="px-4 py-3.5 align-top text-foreground/85">
                  {investment}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <aside
        className={cn(
          "rounded-2xl border p-5 md:p-6",
          active
            ? "border-primary/30 bg-primary-soft"
            : "border-border border-l-4 border-l-primary bg-muted/50"
        )}
      >
        <p className="text-caption font-semibold tracking-[0.14em] text-[#0a76a8] uppercase dark:text-primary">
          {active ? t("activeBadge") : t("expiredBadge")}
        </p>
        <p className="mt-3 text-[1.0625rem] leading-[1.75] text-foreground">
          {active ? t("activeNote") : t("expiredNote")}
        </p>
        {!active ? (
          <p className="mt-3 text-[1.0625rem] leading-[1.75] text-foreground">
            <Link
              href="/book-consultation"
              className="font-medium text-primary underline-offset-2 hover:underline"
            >
              {t("requestCurrent")}
            </Link>
          </p>
        ) : null}
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {t("googleFreeNote")}
        </p>
      </aside>
    </div>
  );
}
