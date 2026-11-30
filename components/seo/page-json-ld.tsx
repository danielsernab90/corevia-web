import { getTranslations } from "next-intl/server";

import {
  buildSiteNodes,
  ORGANIZATION_ID,
  WEBSITE_ID,
} from "@/components/seo/organization-json-ld";
import {
  getLocalizedPath,
  getSiteUrl,
  resolveSiteLocale,
} from "@/lib/site";

type PageType = "WebPage" | "CollectionPage" | "AboutPage" | "ContactPage";

type Crumb = { name: string; path: string };

type ServiceNode = { key: string; name: string; description: string };

type PageJsonLdProps = {
  locale: string;
  /** Path without the locale prefix: "" for home, "/services", "/work/xyz". */
  path?: string;
  /** Page name; defaults to the visible <title> text. */
  name: string;
  description: string;
  /** Short label for the last breadcrumb item; defaults to `name`. */
  crumbName?: string;
  type?: PageType;
  /** Intermediate breadcrumb items between Home and the current page. */
  trail?: Crumb[];
  /** Services listed on the page (names/descriptions must match visible copy). */
  services?: ServiceNode[];
};

const HOME_LABEL = { en: "Home", es: "Inicio" } as const;

/**
 * Per-page WebPage + BreadcrumbList (+ Service nodes where the page lists
 * services). Linked to the shared Organization / WebSite via stable @id values.
 */
export async function PageJsonLd({
  locale,
  path = "",
  name,
  description,
  crumbName,
  type = "WebPage",
  trail = [],
  services,
}: PageJsonLdProps) {
  const code = resolveSiteLocale(locale);
  const url = getSiteUrl(getLocalizedPath(code, path));
  const pageId = `${url}#webpage`;
  const breadcrumbId = `${url}#breadcrumb`;

  const crumbs: Crumb[] = [
    { name: HOME_LABEL[code], path: "" },
    ...trail,
    ...(path ? [{ name: crumbName ?? name, path }] : []),
  ];

  const graph: Record<string, unknown>[] = [
    ...buildSiteNodes(code),
    {
      "@type": type,
      "@id": pageId,
      url,
      name,
      description,
      inLanguage: code,
      isPartOf: { "@id": WEBSITE_ID() },
      about: { "@id": ORGANIZATION_ID() },
      ...(path ? { breadcrumb: { "@id": breadcrumbId } } : {}),
    },
  ];

  if (path) {
    graph.push({
      "@type": "BreadcrumbList",
      "@id": breadcrumbId,
      itemListElement: crumbs.map((crumb, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: getSiteUrl(getLocalizedPath(code, crumb.path)),
      })),
    });
  }

  for (const service of services ?? []) {
    graph.push({
      "@type": "Service",
      "@id": `${url}#service-${service.key}`,
      name: service.name,
      description: service.description,
      // `inLanguage` is not a property of schema.org/Service, so it is omitted.
      serviceType: service.name,
      provider: { "@id": ORGANIZATION_ID() },
      areaServed: [
        { "@type": "Country", name: "Colombia" },
        { "@type": "Country", name: "United States" },
      ],
      url,
    });
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
      }}
    />
  );
}

/**
 * Convenience wrapper: reads `<namespace>.title` / `.description` so the
 * structured data matches the page's <title> and meta description exactly.
 */
export async function LocalizedPageJsonLd({
  locale,
  path = "",
  namespace,
  type,
  trail,
}: {
  locale: string;
  path?: string;
  namespace: string;
  type?: PageType;
  trail?: Crumb[];
}) {
  // Namespaces are validated by callers; every one exposes `title` + `description`.
  const t = await getTranslations({
    locale: resolveSiteLocale(locale),
    namespace: namespace as "Metadata",
  });
  return (
    <PageJsonLd
      locale={locale}
      path={path}
      name={t("title")}
      description={t("description")}
      type={type}
      trail={trail}
    />
  );
}
