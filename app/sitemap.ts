import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { getPublishedArticles } from "@/lib/insights/registry";
import { insightsArticlePath, insightsIndexPath } from "@/lib/insights/routes";
import { portfolioProjects } from "@/lib/portfolio/registry";
import { getLocalizedPath, getSiteUrl, siteConfig } from "@/lib/site";

/**
 * Static indexable paths (locale prefix applied below). Every entry must be a
 * 200 page whose canonical equals its sitemap URL; noindex pages such as
 * /referral are intentionally excluded. <lastmod> is omitted on purpose: there
 * is no reliable per-page content date, and a build timestamp is misleading.
 */
const STATIC_PATHS = [
  "",
  "/services",
  "/work",
  "/about",
  "/contact",
  "/book-consultation",
  "/privacy",
  "/terms",
  "/empezar",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of routing.locales) {
    for (const path of STATIC_PATHS) {
      const languages = Object.fromEntries(
        routing.locales.map((code) => [
          code,
          getSiteUrl(getLocalizedPath(code, path)),
        ])
      );

      entries.push({
        url: getSiteUrl(getLocalizedPath(locale, path)),
        alternates: {
          languages: {
            ...languages,
            "x-default": getSiteUrl(
              getLocalizedPath(siteConfig.localeDefault, path)
            ),
          },
        },
      });
    }

    for (const project of portfolioProjects) {
      const path = `/work/${project.prototypeId}`;
      const languages = Object.fromEntries(
        routing.locales.map((code) => [
          code,
          getSiteUrl(getLocalizedPath(code, path)),
        ])
      );

      entries.push({
        url: getSiteUrl(getLocalizedPath(locale, path)),
        alternates: {
          languages: {
            ...languages,
            "x-default": getSiteUrl(
              getLocalizedPath(siteConfig.localeDefault, path)
            ),
          },
        },
      });
    }

    // Resource Center: the index plus every PUBLISHED article. Paths differ per
    // language (/insights ↔ /recursos), so the alternates use each language's own
    // path. Drafts never reach this list. Articles carry a real <lastmod>.
    const insightPages = [
      {
        paths: { en: insightsIndexPath("en"), es: insightsIndexPath("es") },
        lastModified: undefined as string | undefined,
      },
      ...getPublishedArticles().map((article) => ({
        paths: {
          en: insightsArticlePath("en", article.locales.en.slug),
          es: insightsArticlePath("es", article.locales.es.slug),
        },
        lastModified: article.updatedAt,
      })),
    ];

    for (const page of insightPages) {
      const languages = Object.fromEntries(
        routing.locales.map((code) => [
          code,
          getSiteUrl(getLocalizedPath(code, page.paths[code])),
        ])
      );

      entries.push({
        url: getSiteUrl(getLocalizedPath(locale, page.paths[locale])),
        ...(page.lastModified ? { lastModified: page.lastModified } : {}),
        alternates: {
          languages: {
            ...languages,
            "x-default": getSiteUrl(
              getLocalizedPath(siteConfig.localeDefault, page.paths[siteConfig.localeDefault])
            ),
          },
        },
      });
    }
  }

  return entries;
}
