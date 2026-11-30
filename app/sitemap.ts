import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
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
  }

  return entries;
}
