import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, permanentRedirect } from "next/navigation";

import { InsightsArticlePage } from "@/components/insights/article-page";
import { InsightsIndex } from "@/components/insights/insights-index";
import { PageJsonLd } from "@/components/seo/page-json-ld";
import { routing } from "@/i18n/routing";
import { insightAuthors } from "@/lib/insights/authors";
import {
  findPublishedArticleByAnySlug,
  getPublishedArticles,
} from "@/lib/insights/registry";
import {
  insightsArticlePath,
  insightsIndexPath,
} from "@/lib/insights/routes";
import type { InsightArticle, InsightLocale } from "@/lib/insights/types";
import {
  getLocalizedPathAlternates,
  getOgAlternateLocales,
  getOgLocale,
  getShareOpenGraph,
  resolveSiteLocale,
} from "@/lib/site";

/**
 * Shared implementation behind the two localized route trees:
 *   /en/insights/…   (app/[locale]/insights)
 *   /es/recursos/…   (app/[locale]/recursos)
 * Each tree only serves its own language; the other spelling redirects.
 */
export type InsightsSection = "insights" | "recursos";

const SECTION_LOCALE: Record<InsightsSection, InsightLocale> = {
  insights: "en",
  recursos: "es",
};

function asLocale(rawLocale: string): InsightLocale | null {
  return hasLocale(routing.locales, rawLocale) ? (rawLocale as InsightLocale) : null;
}

function indexAlternates(locale: InsightLocale) {
  return getLocalizedPathAlternates(locale, {
    en: insightsIndexPath("en"),
    es: insightsIndexPath("es"),
  });
}

/** Static params: published articles of the language this tree serves. */
export function articleStaticParams(section: InsightsSection) {
  const locale = SECTION_LOCALE[section];
  return getPublishedArticles().map((article) => ({
    locale,
    slug: article.locales[locale].slug,
  }));
}

export function indexStaticParams(section: InsightsSection) {
  return [{ locale: SECTION_LOCALE[section] }];
}

/* ------------------------------------------------------------------ index */

export async function generateIndexMetadata(rawLocale: string): Promise<Metadata> {
  const locale = asLocale(rawLocale) ?? routing.defaultLocale;
  const t = await getTranslations({ locale, namespace: "Insights.meta" });
  const alternates = indexAlternates(locale);

  return {
    title: t("title"),
    description: t("description"),
    openGraph: getShareOpenGraph(locale, {
      title: t("title"),
      description: t("description"),
      url: alternates.canonical,
    }),
    alternates,
  };
}

export async function renderIndexPage(rawLocale: string, section: InsightsSection) {
  const locale = asLocale(rawLocale);
  if (!locale) notFound();
  if (SECTION_LOCALE[section] !== locale) {
    permanentRedirect(`/${locale}${insightsIndexPath(locale)}`);
  }
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "Insights.meta" });

  return (
    <>
      <PageJsonLd
        locale={locale}
        path={insightsIndexPath(locale)}
        name={t("title")}
        description={t("description")}
        type="CollectionPage"
      />
      <InsightsIndex locale={locale} />
    </>
  );
}

/* --------------------------------------------------------------- article */

type Resolved = { article: InsightArticle; locale: InsightLocale };

/**
 * Looks up a PUBLISHED article for this URL. Drafts and unknown slugs → 404.
 * A known slug under the wrong language/section permanently redirects to the
 * canonical URL, so there is exactly one URL per article and language.
 */
function resolveArticle(
  rawLocale: string,
  slug: string,
  section: InsightsSection,
  redirectOnMismatch: boolean
): Resolved | null {
  const locale = asLocale(rawLocale);
  if (!locale) return null;
  const hit = findPublishedArticleByAnySlug(slug);
  if (!hit) return null;

  const canonicalSlug = hit.article.locales[locale].slug;
  const onCanonical =
    SECTION_LOCALE[section] === locale && slug === canonicalSlug;
  if (!onCanonical) {
    if (redirectOnMismatch) {
      permanentRedirect(`/${locale}${insightsArticlePath(locale, canonicalSlug)}`);
    }
    return null;
  }
  return { article: hit.article, locale };
}

export async function generateArticleMetadata(
  rawLocale: string,
  slug: string,
  section: InsightsSection
): Promise<Metadata> {
  const resolved = resolveArticle(rawLocale, slug, section, false);
  // Never index a URL that is not the canonical article URL.
  if (!resolved) return { robots: { index: false, follow: false } };

  const { article, locale } = resolved;
  const content = article.locales[locale];
  const t = await getTranslations({ locale, namespace: "Insights" });
  const alternates = getLocalizedPathAlternates(locale, {
    en: insightsArticlePath("en", article.locales.en.slug),
    es: insightsArticlePath("es", article.locales.es.slug),
  });
  const title = content.ogTitle ?? content.seoTitle;
  const description = content.ogDescription ?? content.metaDescription;
  const image = {
    url: article.image.ogSrc,
    width: article.image.ogWidth,
    height: article.image.ogHeight,
    type: article.image.ogType,
    alt: content.imageAlt,
  };

  return {
    title: content.seoTitle,
    description: content.metaDescription,
    alternates,
    robots: { index: true, follow: true },
    authors: [{ name: insightAuthors[article.author].name }],
    openGraph: {
      type: "article",
      url: alternates.canonical,
      siteName: "CoreVia Software",
      title,
      description,
      locale: getOgLocale(resolveSiteLocale(locale)),
      alternateLocale: getOgAlternateLocales(locale),
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [insightAuthors[article.author].name],
      section: t(`categories.${article.category}`),
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image.url, width: image.width, height: image.height, alt: image.alt }],
    },
  };
}

export async function renderArticlePage(
  rawLocale: string,
  slug: string,
  section: InsightsSection
) {
  const resolved = resolveArticle(rawLocale, slug, section, true);
  if (!resolved) notFound();

  setRequestLocale(resolved.locale);
  return <InsightsArticlePage article={resolved.article} locale={resolved.locale} />;
}
