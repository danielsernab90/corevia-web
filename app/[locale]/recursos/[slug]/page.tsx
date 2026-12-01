import {
  articleStaticParams,
  generateArticleMetadata,
  renderArticlePage,
} from "@/components/insights/insights-routes";

type PageProps = { params: Promise<{ locale: string; slug: string }> };

/** Published articles are prerendered; other slugs resolve on demand (redirect or 404). */
export const dynamicParams = true;

export function generateStaticParams() {
  return articleStaticParams("recursos");
}

export async function generateMetadata({ params }: PageProps) {
  const { locale, slug } = await params;
  return generateArticleMetadata(locale, slug, "recursos");
}

export default async function Page({ params }: PageProps) {
  const { locale, slug } = await params;
  return renderArticlePage(locale, slug, "recursos");
}
