import { ArrowLeft, CalendarDays, Clock3, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ArticleBody } from "@/components/insights/article-body";
import { SiteImage } from "@/components/shared/site-image";
import { CategoryChip, ArticleCard } from "@/components/insights/article-card";
import { ArticleFaq } from "@/components/insights/article-faq";
import { ArticleToc } from "@/components/insights/article-toc";
import { buildArticleCards } from "@/components/insights/build-cards";
import { InsightsCta } from "@/components/insights/insights-cta";
import { ShareButtons } from "@/components/insights/share-buttons";
import { Container } from "@/components/layout/container";
import { ArticleJsonLd } from "@/components/seo/article-json-ld";
import { Link } from "@/i18n/navigation";
import { insightAuthors } from "@/lib/insights/authors";
import { formatInsightDate } from "@/lib/insights/format";
import {
  getArticleHeadings,
  getReadingMinutes,
  getRelatedArticles,
} from "@/lib/insights/registry";
import { insightsArticlePath, insightsIndexPath } from "@/lib/insights/routes";
import type { InsightArticle, InsightLocale } from "@/lib/insights/types";
import { getLocalizedPath, getSiteUrl } from "@/lib/site";

const FAQ_ID = "faq";

/** Reusable article template (shared by /en/insights/… and /es/recursos/…). */
export async function InsightsArticlePage({
  article,
  locale,
}: {
  article: InsightArticle;
  locale: InsightLocale;
}) {
  const t = await getTranslations({ locale, namespace: "Insights" });
  const content = article.locales[locale];
  const author = insightAuthors[article.author];
  const categoryLabel = t(`categories.${article.category}`);
  const indexPath = insightsIndexPath(locale);
  const canonicalUrl = getSiteUrl(
    getLocalizedPath(locale, insightsArticlePath(locale, content.slug)),
  );

  const hasFaq = Boolean(content.faq && content.faq.length > 0);
  const faqTitle = content.faqTitle ?? t("article.faq");
  const ctaTitle = content.cta?.title ?? t("cta.articleTitle");
  const ctaAccent = content.cta?.accent;
  const ctaDescription =
    content.cta?.description ?? t("cta.articleDescription");
  const ctaButton = content.cta?.button ?? t("cta.button");
  const ctaSecondaryButton = content.cta?.secondaryButton;
  const ctaSecondaryHref = content.cta?.secondaryHref ?? "/work";
  const bodyHeadings = getArticleHeadings(content).filter((heading) =>
    content.body.some(
      (block) => block.type === "h2" && block.id === heading.id
    )
  );
  const closingHeadings = getArticleHeadings(content).filter((heading) =>
    (content.closingBody ?? []).some(
      (block) => block.type === "h2" && block.id === heading.id
    )
  );
  const tocItems = [
    ...bodyHeadings,
    ...(hasFaq ? [{ id: FAQ_ID, text: faqTitle }] : []),
    ...closingHeadings,
  ];

  const related = getRelatedArticles(article);
  const relatedCards =
    related.length > 0 ? await buildArticleCards(related, locale) : [];

  const published = formatInsightDate(article.publishedAt, locale, "long");
  const updated = formatInsightDate(article.updatedAt, locale, "long");
  const wasUpdated = article.updatedAt !== article.publishedAt;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="bg-background pb-section-sm md:pb-section"
    >
      <ArticleJsonLd
        locale={locale}
        article={article}
        homeLabel={t("article.home")}
        indexLabel={t("article.insights")}
        categoryLabel={categoryLabel}
      />

      <article>
        <header className="border-b border-border/60 bg-gradient-surface">
          <Container size="lg" className="pt-8 pb-10 md:pt-10 md:pb-14">
            <div className="mx-auto max-w-5xl">
              <nav aria-label={t("article.breadcrumb")}>
                <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
                  <li>
                    <Link
                      href="/"
                      className="rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {t("article.home")}
                    </Link>
                  </li>
                  <li aria-hidden>/</li>
                  <li>
                    <Link
                      href={indexPath}
                      className="rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {t("article.insights")}
                    </Link>
                  </li>
                  <li aria-hidden>/</li>
                  <li
                    aria-current="page"
                    className="min-w-0 max-w-full truncate text-foreground/80 sm:max-w-[28rem]"
                  >
                    {content.title}
                  </li>
                </ol>
              </nav>

              <CategoryChip label={categoryLabel} className="mt-8" />
              <h1 className="mt-4 max-w-3xl font-display text-display text-balance text-foreground">
                {content.title}
              </h1>
              <p className="mt-5 max-w-2xl text-body-lg text-muted-foreground">
                {content.excerpt}
              </p>

              <p className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <UserRound aria-hidden className="size-4" />
                  {t("metaLabels.by", { author: author.name })}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays aria-hidden className="size-4" />
                  <span>
                    {t("metaLabels.published")}{" "}
                    <time dateTime={article.publishedAt}>{published}</time>
                  </span>
                </span>
                {wasUpdated ? (
                  <span>
                    {t("metaLabels.updated")}{" "}
                    <time dateTime={article.updatedAt}>{updated}</time>
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 aria-hidden className="size-4" />
                  {t("metaLabels.minRead", {
                    minutes: getReadingMinutes(article, locale),
                  })}
                </span>
              </p>
            </div>
          </Container>
        </header>

        <Container size="lg" className="pt-8 md:pt-10">
          <figure className="mx-auto max-w-5xl">
            <SiteImage
              src={article.image.src}
              alt={content.imageAlt}
              width={article.image.width}
              height={article.image.height}
              priority
              sizes="(min-width: 1088px) 1024px, 100vw"
              className="h-auto w-full rounded-2xl border border-border object-cover shadow-md"
            />
            {content.imageDisclosure ? (
              <figcaption className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
                {content.imageDisclosure}
              </figcaption>
            ) : null}
          </figure>

          <div className="mx-auto mt-10 grid max-w-5xl gap-10 md:mt-14 lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-14">
            <div className="min-w-0 lg:max-w-[44rem]">
              <ArticleToc items={tocItems} variant="mobile" />
              <div className="mt-8 lg:mt-0">
                <ArticleBody blocks={content.body} />
              </div>

              {hasFaq && content.faq ? (
                <div className="mt-14">
                  <ArticleFaq
                    id={FAQ_ID}
                    title={faqTitle}
                    items={content.faq}
                  />
                </div>
              ) : null}

              {content.closingBody && content.closingBody.length > 0 ? (
                <div className="mt-14">
                  <ArticleBody blocks={content.closingBody} />
                </div>
              ) : null}

              <div className="mt-12 border-t border-border pt-8">
                <ShareButtons url={canonicalUrl} title={content.title} />
              </div>
            </div>

            <aside className="hidden lg:block">
              <div className="sticky top-24 space-y-8">
                <ArticleToc items={tocItems} variant="desktop" />
              </div>
            </aside>
          </div>
        </Container>
      </article>

      <Container size="lg" className="mt-14 md:mt-16">
        <div className="mx-auto max-w-5xl">
          <InsightsCta
            id="article-cta-heading"
            title={ctaTitle}
            accent={ctaAccent}
            description={ctaDescription}
            button={ctaButton}
            secondaryButton={ctaSecondaryButton}
            secondaryHref={ctaSecondaryHref}
          />
        </div>
      </Container>

      {relatedCards.length > 0 ? (
        <Container size="xl" className="mt-14 md:mt-16">
          <h2 className="font-display text-h2 text-foreground">
            {t("article.related")}
          </h2>
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedCards.map((card) => (
              <li key={card.id} className="min-w-0">
                <ArticleCard card={card} />
              </li>
            ))}
          </ul>
        </Container>
      ) : null}

      <Container size="md" className="mt-12">
        <Link
          href={indexPath}
          className="inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-semibold text-[#0a76a8] hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:text-primary"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {t("article.back")}
        </Link>
      </Container>
    </main>
  );
}
