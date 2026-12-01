import { getTranslations } from "next-intl/server";

import type { ArticleCardData } from "@/components/insights/article-card";
import { insightAuthors } from "@/lib/insights/authors";
import { formatInsightDate } from "@/lib/insights/format";
import { getReadingMinutes } from "@/lib/insights/registry";
import { insightsArticlePath } from "@/lib/insights/routes";
import type { InsightArticle, InsightLocale } from "@/lib/insights/types";

/** Resolves language-specific card data for a list of (published) articles. */
export async function buildArticleCards(
  articles: InsightArticle[],
  locale: InsightLocale
): Promise<ArticleCardData[]> {
  const t = await getTranslations({ locale, namespace: "Insights" });

  return articles.map((article) => {
    const content = article.locales[locale];
    return {
      id: article.id,
      href: insightsArticlePath(locale, content.slug),
      title: content.title,
      excerpt: content.excerpt,
      categoryId: article.category,
      categoryLabel: t(`categories.${article.category}`),
      image: {
        src: article.image.src,
        width: article.image.width,
        height: article.image.height,
        alt: content.imageAlt,
      },
      dateISO: article.publishedAt,
      dateLabel: formatInsightDate(article.publishedAt, locale, "medium"),
      readingLabel: t("metaLabels.minRead", {
        minutes: getReadingMinutes(article, locale),
      }),
      authorLabel: insightAuthors[article.author].name,
      readLabel: t("list.readArticle"),
    };
  });
}
