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
  en: "CoreVia Software develops custom software, professional websites, business automation, and AI solutions for companies in Colombia and the United States — based in Medellín, Colombia.",
  es: "CoreVia Software desarrolla software a la medida, páginas web profesionales, automatización de procesos y soluciones de inteligencia artificial para empresas en Colombia y Estados Unidos — con base en Medellín, Colombia.",
} as const;

/**
 * Organization + WebSite nodes from verified public brand facts only.
 * No invented street addresses, registration IDs, ratings, reviews, or awards.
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
    alternateName: siteConfig.shortName,
    url: siteRoot(),
    logo: getSiteUrl("/logos/corevia-nav-logo-light.png"),
    image: getSiteUrl(getOgImage(code).url),
    description: ORGANIZATION_DESCRIPTION[code],
    sameAs: [
      "https://www.instagram.com/corevia_software/",
      "https://www.facebook.com/coreviasoftware/",
    ],
    areaServed: [
      { "@type": "City", name: "Medellín" },
      { "@type": "AdministrativeArea", name: "Antioquia" },
      { "@type": "Country", name: "Colombia" },
      { "@type": "Country", name: "United States" },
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
    name: siteConfig.name,
    inLanguage: [...siteConfig.locales],
    publisher: { "@id": ORGANIZATION_ID() },
  };

  return [organization, website];
}
