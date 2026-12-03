/**
 * Central navigation config.
 * Labels come from next-intl (`Navigation.*` / `Footer.*`) — never hardcode copy here.
 */

import { INSIGHTS_BASE_PATH } from "./insights/routes.ts";

/** Nav entry whose path differs per language (e.g. Insights → Recursos). */
type LocalizedHref = { localizedHref?: Readonly<Record<"en" | "es", string>> };

export const mainNavItems = [
  { href: "/", key: "home" },
  { href: "/services", key: "services" },
  { href: "/work", key: "work" },
  { href: "/insights", key: "insights", localizedHref: INSIGHTS_BASE_PATH },
  { href: "/about", key: "about" },
  { href: "/contact", key: "contact" },
] as const satisfies readonly ({ href: string; key: string } & LocalizedHref)[];

/** Path (no locale prefix) of a nav/footer item in the given language. */
export function resolveNavHref(
  item: { href: string } & LocalizedHref,
  locale: string
): string {
  return item.localizedHref?.[locale as "en" | "es"] ?? item.href;
}

export type MainNavKey = (typeof mainNavItems)[number]["key"];
export type MainNavHref = (typeof mainNavItems)[number]["href"];

export const footerNav = {
  company: [
    { href: "/", key: "home" },
    { href: "/about", key: "about" },
    { href: "/work", key: "work" },
    { href: "/contact", key: "contact" },
    { href: "/book-consultation", key: "consultation" },
  ],
  services: [{ href: "/services", key: "servicesOverview" }],
  resources: [
    { href: "/insights", key: "insights", localizedHref: INSIGHTS_BASE_PATH },
    { href: "/privacy", key: "privacy" },
    { href: "/terms", key: "terms" },
  ],
} as const;

/**
 * Verified public profiles only (also used on Contact).
 * Do not add placeholder LinkedIn / X / GitHub destinations.
 */
export const verifiedSocialLinks = [
  {
    key: "instagram",
    href: "https://www.instagram.com/corevia_software/",
    handle: "@corevia_software",
  },
  {
    key: "facebook",
    href: "https://www.facebook.com/coreviasoftware/",
    handle: "CoreVia",
  },
] as const;

export type VerifiedSocialKey = (typeof verifiedSocialLinks)[number]["key"];
