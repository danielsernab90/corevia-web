import { PageJsonLd } from "@/components/seo/page-json-ld";
import { serviceGroupKeys } from "@/lib/services";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { ServicesExperience } from "@/components/sections/services/services-experience";
import { routing } from "@/i18n/routing";
import { getLocaleAlternates, getShareOpenGraph, getSiteUrl } from "@/lib/site";

type ServicesPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: ServicesPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = hasLocale(routing.locales, rawLocale)
    ? rawLocale
    : routing.defaultLocale;
  const t = await getTranslations({
    locale,
    namespace: "Services.meta",
  });

  const title = t("title");
  const description = t("description");

  return {
    title,
    description,
    openGraph: getShareOpenGraph(locale, {
      title,
      description,
      url: getSiteUrl(`/${locale}/services`),
    }),
    alternates: getLocaleAlternates(locale, "/services"),
  };
}

export default async function ServicesPage({ params }: ServicesPageProps) {
  const { locale: rawLocale } = await params;

  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }

  setRequestLocale(rawLocale);

  const t = await getTranslations({ locale: rawLocale, namespace: "Services" });
  const services = serviceGroupKeys.map((key) => ({
    key,
    name: t(`groups.items.${key}.title`),
    description: t(`groups.items.${key}.summary`),
  }));

  return (
    <>
      <PageJsonLd
        locale={rawLocale}
        path="/services"
        name={t("meta.title")}
        description={t("meta.description")}
        type="CollectionPage"
        services={services}
      />
      <ServicesExperience />
    </>
  );
}
