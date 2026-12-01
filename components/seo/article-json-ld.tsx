import { buildSiteNodes, ORGANIZATION_ID, WEBSITE_ID } from "@/components/seo/organization-json-ld";
import { insightAuthors } from "@/lib/insights/authors";
import { inlineToPlainText } from "@/lib/insights/inline";
import { countArticleWords } from "@/lib/insights/reading-time";
import { insightsArticlePath, insightsIndexPath } from "@/lib/insights/routes";
import type { InsightArticle, InsightLocale } from "@/lib/insights/types";
import { getLocalizedPath, getSiteUrl } from "@/lib/site";

type ArticleJsonLdProps = {
  locale: InsightLocale;
  article: InsightArticle;
  homeLabel: string;
  indexLabel: string;
  categoryLabel: string;
};

/**
 * One JSON-LD graph per article: Organization/WebSite (shared), WebPage,
 * BlogPosting, BreadcrumbList, the featured ImageObject and — only when the
 * article has a visible FAQ — FAQPage. Everything mirrors visible content and
 * real dates; nothing is invented. FAQ markup is valid but Google only shows
 * FAQ rich results for a limited set of sites, so eligibility is not assumed.
 */
export function ArticleJsonLd({
  locale,
  article,
  homeLabel,
  indexLabel,
  categoryLabel,
}: ArticleJsonLdProps) {
  const content = article.locales[locale];
  const path = insightsArticlePath(locale, content.slug);
  const url = getSiteUrl(getLocalizedPath(locale, path));
  const pageId = `${url}#webpage`;
  const articleId = `${url}#article`;
  const breadcrumbId = `${url}#breadcrumb`;
  const imageId = `${url}#primaryimage`;
  const faqId = `${url}#faq`;
  const author = insightAuthors[article.author];
  const imageUrl = getSiteUrl(article.image.ogSrc);

  const organizationRef = {
    "@type": author.schemaType,
    name: author.name,
    url: `${getSiteUrl()}/`,
  };

  const graph: Record<string, unknown>[] = [
    ...buildSiteNodes(locale),
    {
      "@type": "WebPage",
      "@id": pageId,
      url,
      name: content.seoTitle,
      description: content.metaDescription,
      inLanguage: locale,
      isPartOf: { "@id": WEBSITE_ID() },
      about: { "@id": ORGANIZATION_ID() },
      breadcrumb: { "@id": breadcrumbId },
      primaryImageOfPage: { "@id": imageId },
      datePublished: article.publishedAt,
      dateModified: article.updatedAt,
    },
    {
      "@type": "ImageObject",
      "@id": imageId,
      url: imageUrl,
      contentUrl: imageUrl,
      width: article.image.ogWidth,
      height: article.image.ogHeight,
      caption: content.imageAlt,
      inLanguage: locale,
    },
    {
      "@type": "BlogPosting",
      "@id": articleId,
      mainEntityOfPage: { "@id": pageId },
      headline: content.title,
      description: content.metaDescription,
      image: [imageUrl],
      datePublished: article.publishedAt,
      dateModified: article.updatedAt,
      author: organizationRef,
      publisher: {
        ...organizationRef,
        logo: {
          "@type": "ImageObject",
          url: getSiteUrl("/logos/corevia-nav-logo-light.png"),
        },
      },
      inLanguage: locale,
      articleSection: categoryLabel,
      wordCount: countArticleWords(content),
      url,
    },
    {
      "@type": "BreadcrumbList",
      "@id": breadcrumbId,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: homeLabel,
          item: getSiteUrl(getLocalizedPath(locale, "")),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: indexLabel,
          item: getSiteUrl(getLocalizedPath(locale, insightsIndexPath(locale))),
        },
        { "@type": "ListItem", position: 3, name: content.title, item: url },
      ],
    },
  ];

  if (article.faqSchema !== false && content.faq && content.faq.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": faqId,
      url,
      inLanguage: locale,
      mainEntityOfPage: { "@id": pageId },
      mainEntity: content.faq.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: inlineToPlainText(item.answer) },
      })),
    });
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
      }}
    />
  );
}
