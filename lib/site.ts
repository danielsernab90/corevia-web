/**
 * Official production origin. Every canonical, hreflang, Open Graph, sitemap,
 * robots and JSON-LD URL is built from this.
 */
export const PRODUCTION_SITE_URL = "https://corevia-software.com";

/**
 * NEXT_PUBLIC_SITE_URL may override the origin (e.g. http://localhost:3000 in
 * local development). Missing, invalid, or *.vercel.app values are ignored so a
 * stale environment variable can never put a deployment hostname into SEO
 * metadata again.
 */
function resolveSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return PRODUCTION_SITE_URL;
  try {
    const url = new URL(raw);
    if (url.hostname.endsWith(".vercel.app")) return PRODUCTION_SITE_URL;
    return url.origin;
  } catch {
    return PRODUCTION_SITE_URL;
  }
}

export const siteConfig = {
  /** Legal / SEO brand name used in Organization schema and metadata authors. */
  name: "CoreVia Software",
  /** Compact UI label (nav, copyright short form). */
  shortName: "CoreVia",
  url: resolveSiteUrl(),
  localeDefault: "en",
  locales: ["en", "es"] as const,
} as const;

export type SiteLocale = (typeof siteConfig.locales)[number];

type SocialShareImage = {
  url: string;
  width: 1200;
  height: 630;
  type: "image/png";
  alt: string;
};

const SOCIAL_SHARE_IMAGES = {
  en: {
    url: "/images/social/corevia-social-share-en.png",
    width: 1200,
    height: 630,
    type: "image/png",
    alt: "CoreVia Software — Technology Solutions for Your Business. Custom Software, AI and Automation.",
  },
  es: {
    url: "/images/social/corevia-social-share-es.png",
    width: 1200,
    height: 630,
    type: "image/png",
    alt: "CoreVia Software — Soluciones Tecnológicas para tu Negocio. Software a medida, inteligencia artificial y automatización.",
  },
} as const satisfies Record<SiteLocale, SocialShareImage>;

const OG_LOCALES = {
  en: "en_US",
  es: "es_CO",
} as const satisfies Record<SiteLocale, string>;

/** @deprecated Prefer getOgImage(locale). Kept as English company default for shared consumers. */
export const ogImagePath = SOCIAL_SHARE_IMAGES.en.url;

/** English company-default share image (Organization JSON-LD, non-locale callers). */
export const ogImage = SOCIAL_SHARE_IMAGES.en;

export function resolveSiteLocale(locale: string): SiteLocale {
  return siteConfig.locales.includes(locale as SiteLocale)
    ? (locale as SiteLocale)
    : siteConfig.localeDefault;
}

/** Locale-aware Open Graph / Twitter share image (1200×630). */
export function getOgImage(locale: string): SocialShareImage {
  return SOCIAL_SHARE_IMAGES[resolveSiteLocale(locale)];
}

export function getOgLocale(locale: string): string {
  return OG_LOCALES[resolveSiteLocale(locale)];
}

export function getOgAlternateLocales(locale: string): string[] {
  const current = resolveSiteLocale(locale);
  return siteConfig.locales
    .filter((code) => code !== current)
    .map((code) => OG_LOCALES[code]);
}


/** Open Graph fields for locale-aware share image + locale tags. */
export function getShareOpenGraph(
  locale: string,
  fields: { title: string; description: string; url: string }
) {
  return {
    title: fields.title,
    description: fields.description,
    url: fields.url,
    locale: getOgLocale(locale),
    alternateLocale: getOgAlternateLocales(locale),
    images: [getOgImage(locale)],
  };
}

export function getSiteUrl(path = "") {
  const base = siteConfig.url.replace(/\/$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath === "/" ? "" : normalizedPath}`;
}

/**
 * Locale-prefixed path without a leading locale segment.
 * Pass "" for homepage, "/services" for Services, etc.
 */
export function getLocalizedPath(locale: string, path = "") {
  const normalized =
    !path || path === "/"
      ? ""
      : path.startsWith("/")
        ? path
        : `/${path}`;
  return `/${locale}${normalized}`;
}

/**
 * Canonical + hreflang alternates for pages whose path differs per language
 * (e.g. `/en/insights/…` vs `/es/recursos/…`). `paths` holds the locale-free
 * path of every language; `x-default` points to the default language.
 */
export function getLocalizedPathAlternates(
  locale: string,
  paths: Record<SiteLocale, string>
) {
  const current = resolveSiteLocale(locale);
  const languages = Object.fromEntries(
    siteConfig.locales.map((code) => [
      code,
      getSiteUrl(getLocalizedPath(code, paths[code])),
    ])
  );

  return {
    canonical: getSiteUrl(getLocalizedPath(current, paths[current])),
    languages: {
      ...languages,
      "x-default": getSiteUrl(
        getLocalizedPath(siteConfig.localeDefault, paths[siteConfig.localeDefault])
      ),
    },
  };
}

/** Canonical + hreflang alternates for a locale-scoped page path. */
export function getLocaleAlternates(locale: string, path = "") {
  const languages = Object.fromEntries(
    siteConfig.locales.map((code) => [
      code,
      getSiteUrl(getLocalizedPath(code, path)),
    ])
  );

  return {
    canonical: getSiteUrl(getLocalizedPath(locale, path)),
    languages: {
      ...languages,
      "x-default": getSiteUrl(getLocalizedPath(siteConfig.localeDefault, path)),
    },
  };
}
