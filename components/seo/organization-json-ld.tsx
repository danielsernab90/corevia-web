import {
  COLOMBIA_WHATSAPP_E164_DIGITS,
  US_PHONE_E164_DIGITS,
} from "@/lib/contact";
import { getOgImage, getSiteUrl, resolveSiteLocale, siteConfig } from "@/lib/site";

/** Stable entity identifiers shared by every page and both languages. */
const siteRoot = () => `${getSiteUrl()}/`;
export const ORGANIZATION_ID = () => `${siteRoot()}#organization`;
export const WEBSITE_ID = () => `${siteRoot()}#website`;

const ORGANIZATION_DESCRIPTION = {
  en: "Custom software, digital platforms, and AI-powered tools built for how businesses actually work.",
  es: "Software a medida, plataformas digitales y herramientas con IA creadas para cómo trabajan realmente las empresas.",
} as const;

/**
 * Organization + WebSite nodes from verified public brand facts only.
 * No invented addresses, registration IDs, ratings, reviews, or awards.
 * The same Organization @id is used in English and Spanish; only the
 * description and share image follow the page language.
 *
 * These are embedded in every page's single JSON-LD graph (see PageJsonLd) so
 * that every `provider` / `isPartOf` / `about` reference resolves to a node
 * defined in the same block.
 */
export function buildSiteNodes(locale: string) {
  const code = resolveSiteLocale(locale);

  const organization = {
    "@type": "Organization",
    "@id": ORGANIZATION_ID(),
    name: siteConfig.name,
    alternateName: "CoreVia Software",
    url: siteRoot(),
    logo: getSiteUrl("/logos/corevia-nav-logo-light.png"),
    image: getSiteUrl(getOgImage(code).url),
    description: ORGANIZATION_DESCRIPTION[code],
    sameAs: [
      "https://www.instagram.com/corevia_software/",
      "https://www.facebook.com/coreviasoftware/",
    ],
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "sales",
        availableLanguage: ["English", "Spanish"],
        telephone: `+${COLOMBIA_WHATSAPP_E164_DIGITS}`,
        areaServed: ["CO", "US"],
      },
      {
        "@type": "ContactPoint",
        contactType: "customer service",
        availableLanguage: ["English", "Spanish"],
        telephone: `+${US_PHONE_E164_DIGITS}`,
        areaServed: ["US", "CO"],
      },
    ],
  };

  const website = {
    "@type": "WebSite",
    "@id": WEBSITE_ID(),
    url: siteRoot(),
    name: "CoreVia Software",
    inLanguage: [...siteConfig.locales],
    publisher: { "@id": ORGANIZATION_ID() },
  };

  return [organization, website];
}
