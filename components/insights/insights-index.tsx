import { getTranslations } from "next-intl/server";

import { buildArticleCards } from "@/components/insights/build-cards";
import { InsightsBrowser } from "@/components/insights/insights-browser";
import { InsightsCta } from "@/components/insights/insights-cta";
import { Container } from "@/components/layout/container";
import {
  getFeaturedArticle,
  getPublishedArticles,
  getPublishedCategories,
} from "@/lib/insights/registry";
import type { InsightLocale } from "@/lib/insights/types";

/** Resource Center landing page (shared by /en/insights and /es/recursos). */
export async function InsightsIndex({ locale }: { locale: InsightLocale }) {
  const t = await getTranslations({ locale, namespace: "Insights" });
  const articles = getPublishedArticles();
  const cards = await buildArticleCards(articles, locale);

  return (
    <main id="main-content" tabIndex={-1} className="bg-background pb-section-sm md:pb-section">
      <section
        aria-labelledby="insights-hero-heading"
        className="relative overflow-hidden border-b border-border/60 bg-gradient-surface"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_90%_at_88%_0%,var(--primary-soft),transparent_60%)]"
        />
        <Container size="lg" className="relative py-14 text-center md:py-20">
          <p className="text-caption font-semibold tracking-[0.18em] text-[#0a76a8] uppercase dark:text-primary">
            {t("hero.eyebrow")}
          </p>
          <h1
            id="insights-hero-heading"
            className="mx-auto mt-5 max-w-3xl font-display text-hero text-balance text-foreground"
          >
            {t.rich("hero.title", {
              accent: (chunks) => (
                <span className="text-[#0090d0] dark:text-primary">{chunks}</span>
              ),
            })}
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-body-lg text-muted-foreground">
            {t("hero.description")}
          </p>
        </Container>
      </section>

      <InsightsBrowser
        cards={cards}
        featuredId={getFeaturedArticle()?.id}
        categoryIds={getPublishedCategories()}
      />

      <div className="pt-12 md:pt-16">
        <InsightsCta
          contained
          id="insights-cta-heading"
          title={t("cta.title")}
          description={t("cta.description")}
          button={t("cta.button")}
        />
      </div>
    </main>
  );
}
