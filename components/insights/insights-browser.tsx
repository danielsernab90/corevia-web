"use client";

import {
  Boxes,
  CodeXml,
  MapPinned,
  Sparkles,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import {
  ArticleCard,
  FeaturedArticleCard,
  type ArticleCardData,
} from "@/components/insights/article-card";
import { Container } from "@/components/layout/container";
import { cn } from "@/lib/utils";

const CATEGORY_ICON: Record<string, LucideIcon> = {
  webDevelopment: CodeXml,
  artificialIntelligence: Sparkles,
  businessAutomation: Workflow,
  businessSoftware: Boxes,
  digitalMarketing: MapPinned,
};

type InsightsBrowserProps = {
  cards: ArticleCardData[];
  /** Id of the featured article's card (shown large on "All articles"), if any. */
  featuredId?: string;
  /** Only categories that have published articles (stable ids). */
  categoryIds: string[];
};

/**
 * Category filtering for published articles. Every article link is rendered in
 * the server HTML (filter = "All"), so crawlers see all of them; the filter is
 * purely a client-side view over the same list and creates no extra URLs.
 */
export function InsightsBrowser({
  cards,
  featuredId,
  categoryIds,
}: InsightsBrowserProps) {
  const t = useTranslations("Insights");
  const [active, setActive] = useState<string>("all");
  const headingId = useId();

  const showAll = active === "all";
  const visible = showAll ? cards : cards.filter((card) => card.categoryId === active);
  const featured = showAll ? cards.find((card) => card.id === featuredId) : undefined;
  const gridCards = featured ? visible.filter((card) => card.id !== featured.id) : visible;

  const options = [
    { id: "all", label: t("filters.all") },
    ...categoryIds.map((id) => ({ id, label: t(`categories.${id}` as "categories.webDevelopment") })),
  ];

  return (
    <>
      <Container size="xl" className="pt-8 md:pt-10">
        <div
          role="group"
          aria-label={t("filters.label")}
          className="flex flex-wrap justify-center gap-2.5"
        >
          {options.map((option) => {
            const selected = option.id === active;
            const Icon = CATEGORY_ICON[option.id];
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setActive(option.id)}
                className={cn(
                  "inline-flex min-h-10 items-center gap-2 rounded-pill border px-4 text-sm font-medium transition-[background-color,color,border-color,box-shadow] duration-200 motion-reduce:transition-none",
                  "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  selected
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border bg-background text-foreground/80 hover:border-primary/40 hover:text-foreground"
                )}
              >
                {Icon ? <Icon aria-hidden className="size-4" /> : null}
                {option.label}
              </button>
            );
          })}
        </div>
        <p role="status" aria-live="polite" className="sr-only">
          {t("list.resultsCount", { count: visible.length })}
        </p>
      </Container>

      {featured ? (
        <Container size="xl" className="pt-8 md:pt-10">
          <FeaturedArticleCard card={featured} eyebrow={t("list.featured")} />
        </Container>
      ) : null}

      {gridCards.length > 0 ? (
        <Container size="xl" className="pt-12 md:pt-16">
          <h2 id={headingId} className="font-display text-h2 text-foreground">
            {showAll ? t("list.latest") : t("list.articles")}
          </h2>
          <ul
            aria-labelledby={headingId}
            className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {gridCards.map((card) => (
              <li key={card.id} className="min-w-0">
                <ArticleCard card={card} />
              </li>
            ))}
          </ul>
        </Container>
      ) : null}

      {visible.length === 0 ? (
        <Container size="xl" className="pt-10">
          <p className="text-center text-muted-foreground">{t("list.empty")}</p>
        </Container>
      ) : null}
    </>
  );
}
