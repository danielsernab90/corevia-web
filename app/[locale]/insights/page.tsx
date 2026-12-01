import {
  generateIndexMetadata,
  indexStaticParams,
  renderIndexPage,
} from "@/components/insights/insights-routes";

type PageProps = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return indexStaticParams("insights");
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params;
  return generateIndexMetadata(locale);
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params;
  return renderIndexPage(locale, "insights");
}
