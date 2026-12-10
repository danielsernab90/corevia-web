import { articles } from "../../content/insights/index.ts";
import { insightCategoryOrder } from "./categories.ts";
import { estimateReadingMinutes } from "./reading-time.ts";
import type {
  InsightArticle,
  InsightArticleLocale,
  InsightCategoryId,
  InsightLocale,
} from "./types.ts";

/**
 * Single read path for the Resource Center. Everything public (pages, cards,
 * sitemap, static params, related links) goes through `getPublishedArticles`,
 * so a draft can never leak into HTML, the sitemap or search indexing.
 */
export const allArticles: readonly InsightArticle[] = articles;

/** Published articles only, newest first. Drafts are dropped here and nowhere else. */
export function selectPublished(
  list: readonly InsightArticle[]
): InsightArticle[] {
  return list
    .filter((article) => article.status === "published")
    .sort((a, b) => {
      if (a.publishedAt !== b.publishedAt) {
        return b.publishedAt.localeCompare(a.publishedAt);
      }
      // Same calendar day: later registry order counts as newer.
      return list.indexOf(b) - list.indexOf(a);
    });
}

export function getPublishedArticles(): InsightArticle[] {
  return selectPublished(allArticles);
}

export function getArticleContent(
  article: InsightArticle,
  locale: InsightLocale
): InsightArticleLocale {
  return article.locales[locale];
}

export function getPublishedArticleBySlug(
  locale: InsightLocale,
  slug: string
): InsightArticle | undefined {
  return getPublishedArticles().find(
    (article) => article.locales[locale].slug === slug
  );
}

/** Finds a published article by its slug in ANY language (wrong-language URLs). */
export function findPublishedArticleByAnySlug(
  slug: string
): { article: InsightArticle; locale: InsightLocale } | undefined {
  for (const article of getPublishedArticles()) {
    for (const locale of ["en", "es"] as const) {
      if (article.locales[locale].slug === slug) return { article, locale };
    }
  }
  return undefined;
}

export function getFeaturedArticle(): InsightArticle | undefined {
  return getPublishedArticles().find((article) => article.featured);
}

/** Categories that have at least one published article, in display order. */
export function getPublishedCategories(): InsightCategoryId[] {
  const used = new Set(getPublishedArticles().map((article) => article.category));
  return insightCategoryOrder.filter((id) => used.has(id));
}

export function getReadingMinutes(
  article: InsightArticle,
  locale: InsightLocale
): number {
  return (
    article.readingMinutes?.[locale] ??
    estimateReadingMinutes(article.locales[locale])
  );
}

/**
 * Explicitly related articles first, then other published articles in the same
 * category. Never includes the article itself or drafts; empty → hide the block.
 */
export function getRelatedArticles(
  article: InsightArticle,
  limit = 3
): InsightArticle[] {
  const published = getPublishedArticles().filter((item) => item.id !== article.id);
  const explicit = (article.related ?? [])
    .map((id) => published.find((item) => item.id === id))
    .filter((item): item is InsightArticle => Boolean(item));
  const sameCategory = published.filter(
    (item) =>
      item.category === article.category &&
      !explicit.some((picked) => picked.id === item.id)
  );
  return [...explicit, ...sameCategory].slice(0, limit);
}

export function getArticleHeadings(
  content: InsightArticleLocale
): { id: string; text: string }[] {
  const from = (blocks: InsightArticleLocale["body"] = []) =>
    blocks.flatMap((block) =>
      block.type === "h2" ? [{ id: block.id, text: block.text }] : []
    );
  return [...from(content.body), ...from(content.closingBody)];
}
