import { PageJsonLd } from "@/components/seo/page-json-ld";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { WorkProjectPageExperience } from "@/components/sections/work/work-project-page";
import { routing } from "@/i18n/routing";
import {
  getPortfolioProjectByPrototypeId,
  portfolioProjects,
} from "@/lib/portfolio/registry";
import { localizeText } from "@/lib/portfolio/localize";
import { getLocaleAlternates, getShareOpenGraph, getSiteUrl } from "@/lib/site";
import type { AppLocale } from "@/i18n/routing";

type WorkProjectPageProps = {
  params: Promise<{ locale: string; projectId: string }>;
};

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    portfolioProjects.map((project) => ({
      locale,
      projectId: project.prototypeId,
    }))
  );
}

/**
 * Project names that already carry a descriptor ("Name — Premium … Website")
 * are used as-is; the "— Our Work" suffix is only added to bare names, which
 * keeps every project title unique and within a sensible length.
 */
function projectPageTitle(name: string, withSuffix: (name: string) => string) {
  return name.includes(" — ") ? name : withSuffix(name);
}

export async function generateMetadata({
  params,
}: WorkProjectPageProps): Promise<Metadata> {
  const { locale: rawLocale, projectId } = await params;
  const locale = (
    hasLocale(routing.locales, rawLocale) ? rawLocale : routing.defaultLocale
  ) as AppLocale;
  const project = getPortfolioProjectByPrototypeId(projectId);
  const t = await getTranslations({ locale, namespace: "Work.projectMeta" });

  if (!project) {
    return {
      title: t("fallbackTitle"),
      description: t("fallbackDescription"),
    };
  }

  const name = localizeText(project.name, locale);
  const description = localizeText(project.caseStudySummary, locale);
  const title = projectPageTitle(name, (n) => t("title", { name: n }));

  return {
    title,
    description,
    openGraph: getShareOpenGraph(locale, {
      title,
      description,
      url: getSiteUrl(`/${locale}/work/${project.prototypeId}`),
    }),
    alternates: getLocaleAlternates(locale, `/work/${project.prototypeId}`),
  };
}

export default async function WorkProjectPage({ params }: WorkProjectPageProps) {
  const { locale: rawLocale, projectId } = await params;

  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }

  const project = getPortfolioProjectByPrototypeId(projectId);
  if (!project) {
    notFound();
  }

  setRequestLocale(rawLocale);

  const locale = rawLocale as AppLocale;
  const tMeta = await getTranslations({ locale, namespace: "Work.meta" });
  const tProject = await getTranslations({ locale, namespace: "Work.projectMeta" });
  const name = localizeText(project.name, locale);

  return (
    <>
      <PageJsonLd
        locale={locale}
        path={`/work/${project.prototypeId}`}
        name={projectPageTitle(name, (n) => tProject("title", { name: n }))}
        description={localizeText(project.caseStudySummary, locale)}
        crumbName={name}
        trail={[{ name: tMeta("title"), path: "/work" }]}
      />
      <WorkProjectPageExperience prototypeId={project.prototypeId} />
    </>
  );
}
