import { defineRouting } from "next-intl/routing";

/**
 * Single source of truth for locales.
 * To add a language later: append to `locales` and add `messages/{code}.json`.
 */
export const routing = defineRouting({
  locales: ["en", "es"],
  defaultLocale: "en",
  localePrefix: "always",
  localeDetection: true,
  // HTML <head> alternates + sitemap.xml are the canonical hreflang source;
  // next-intl's HTTP Link header points x-default to non-prefixed redirecting URLs.
  alternateLinks: false,
  localeCookie: {
    name: "NEXT_LOCALE",
    maxAge: 60 * 60 * 24 * 365,
  },
});

export type AppLocale = (typeof routing.locales)[number];
