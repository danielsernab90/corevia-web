#!/usr/bin/env node
/**
 * Technical SEO validator — no dependencies.
 *
 * Usage:
 *   node scripts/validate-seo.mjs [--base http://127.0.0.1:3002] [--site https://corevia-software.com]
 *
 *   --base  where to fetch pages from (a local `next start`, a preview, or production)
 *   --site  the canonical origin every public URL must use (default: production domain)
 *   --gtm   expected GTM container id (e.g. GTM-W2454D4V); when given, every page
 *           must load that container exactly once. Without it, pages may load at
 *           most one container and none may install gtag.js directly.
 *
 * Checks: robots.txt, sitemap.xml (XML shape, content type, URLs, duplicates),
 * every sitemap URL (HTTP 200, single canonical == sitemap URL, hreflang
 * reciprocity, html lang, indexability, unique title/description, Open Graph,
 * JSON-LD parsing + identity) and absence of retired CoreVia hostnames.
 */
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const SITE = arg("site", "https://corevia-software.com").replace(/\/$/, "");
const BASE = arg("base", "http://127.0.0.1:3002").replace(/\/$/, "");
const GTM_EXPECTED = arg("gtm", "");
const LOCALES = ["en", "es"];
/** Properties schema.org/Service supports that this site uses. */
const SERVICE_PROPS = new Set([
  "@type", "@id", "name", "description", "serviceType", "provider", "areaServed", "url",
]);
const ORGANIZATION_ID = `${SITE}/#organization`;
/** Retired CoreVia hostnames. Client demo links on *.vercel.app are legitimate. */
const RETIRED_HOSTS =
  /corevia-software\.vercel\.app|coreviasoftware\.vercel\.app|corevia-web-iota\.vercel\.app/i;

const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

const toBase = (url) => (url.startsWith(SITE) ? BASE + url.slice(SITE.length) : url);

async function get(url, init = {}) {
  const res = await fetch(url, {
    redirect: "manual",
    headers: { "user-agent": "Mozilla/5.0 (compatible; CoreViaSeoValidator/1.0)" },
    ...init,
  });
  return res;
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`${name}\\s*=\\s*"([^"]*)"`, "i"));
  return m ? m[1].replace(/&amp;/g, "&") : null;
}

function parseHead(html) {
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  const meta = (key) =>
    metas
      .filter((t) => attr(t, "name") === key || attr(t, "property") === key)
      .map((t) => attr(t, "content"));
  return {
    lang: (html.match(/<html[^>]*\blang="([^"]+)"/i) || [])[1] ?? null,
    title: ((html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] ?? "").trim(),
    canonicals: links
      .filter((t) => attr(t, "rel") === "canonical")
      .map((t) => attr(t, "href")),
    alternates: links
      .filter((t) => attr(t, "rel") === "alternate" && attr(t, "hreflang"))
      .map((t) => [attr(t, "hreflang"), attr(t, "href")]),
    meta,
    jsonLd: [
      ...html.matchAll(
        /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi
      ),
    ].map((m) => m[1]),
  };
}

/* ------------------------------------------------------------------ robots */
async function checkRobots() {
  const res = await get(`${BASE}/robots.txt`);
  const body = await res.text();
  if (res.status !== 200) fail(`robots.txt HTTP ${res.status}`);
  if (!/^text\/plain/i.test(res.headers.get("content-type") ?? "")) {
    fail(`robots.txt content-type is ${res.headers.get("content-type")}`);
  }
  if (!new RegExp(`^Sitemap:\\s*${SITE}/sitemap\\.xml\\s*$`, "mi").test(body)) {
    fail(`robots.txt must declare "Sitemap: ${SITE}/sitemap.xml"`);
  }
  if (/^Host:/im.test(body)) fail("robots.txt contains an unsupported Host directive");
  if (RETIRED_HOSTS.test(body)) fail("robots.txt references a retired CoreVia hostname");
  if (!/^Allow:\s*\/\s*$/im.test(body)) fail("robots.txt must allow /");
  if (!/^Disallow:\s*\/api\/\s*$/im.test(body)) fail("robots.txt must disallow /api/");
  if (/^Disallow:\s*\/\s*$/im.test(body)) fail("robots.txt blocks the whole site");
}

/* ----------------------------------------------------------------- sitemap */
async function readSitemap() {
  const res = await get(`${BASE}/sitemap.xml`);
  const xml = await res.text();
  if (res.status !== 200) fail(`sitemap.xml HTTP ${res.status}`);
  if (!/xml/i.test(res.headers.get("content-type") ?? "")) {
    fail(`sitemap.xml content-type is ${res.headers.get("content-type")}`);
  }
  if (!/^<\?xml[^>]*\?>\s*<urlset[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/.test(xml)) {
    fail("sitemap.xml is not a urlset in the sitemaps.org namespace");
  }
  if (!/<\/urlset>\s*$/.test(xml)) fail("sitemap.xml is missing </urlset>");
  const open = (xml.match(/<url>/g) ?? []).length;
  const close = (xml.match(/<\/url>/g) ?? []).length;
  if (open !== close) fail(`sitemap.xml has ${open} <url> but ${close} </url>`);
  if (RETIRED_HOSTS.test(xml)) fail("sitemap.xml references a retired CoreVia hostname");
  // <lastmod> is only legitimate where a real content date exists (Resource Center articles).
  for (const block of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = (block[1].match(/<loc>([^<]+)<\/loc>/) || [])[1] ?? "";
    if (/<lastmod>/.test(block[1]) && !/\/(insights|recursos)\/[^/]+$/.test(loc)) {
      warn(`${loc} has <lastmod>; only keep it if the date is a real content date`);
    }
  }

  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => {
    const block = m[1];
    return {
      loc: (block.match(/<loc>([^<]+)<\/loc>/) || [])[1]?.trim(),
      alternates: [...block.matchAll(/<xhtml:link\b[^>]*>/g)].map((a) => [
        attr(a[0], "hreflang"),
        attr(a[0], "href"),
      ]),
    };
  });
  const seen = new Set();
  for (const e of entries) {
    if (!e.loc) fail("sitemap entry without <loc>");
    else if (seen.has(e.loc)) fail(`duplicate sitemap URL ${e.loc}`);
    else seen.add(e.loc);
    if (e.loc && !e.loc.startsWith(`${SITE}/`)) fail(`sitemap URL outside ${SITE}: ${e.loc}`);
    if (e.loc && /[?#]/.test(e.loc)) fail(`sitemap URL has query/fragment: ${e.loc}`);
    if (e.loc && /\/api\//.test(e.loc)) fail(`sitemap lists an API URL: ${e.loc}`);
  }
  return entries;
}

/* ------------------------------------------------------------------- pages */
async function checkPages(entries) {
  const pages = new Map();
  for (const e of entries) {
    const res = await get(toBase(e.loc));
    if (res.status !== 200) {
      fail(`${e.loc} returned HTTP ${res.status}`);
      continue;
    }
    const html = await res.text();
    const xRobots = res.headers.get("x-robots-tag") ?? "";
    const linkHeader = res.headers.get("link") ?? "";
    pages.set(e.loc, { e, html, head: parseHead(html), xRobots, linkHeader });
  }

  const titles = new Map();
  const descriptions = new Map();

  for (const [loc, { e, html, head, xRobots, linkHeader }] of pages) {
    const path = loc.slice(SITE.length);
    const locale = path.split("/")[1];

    if (!LOCALES.includes(locale)) fail(`${loc}: unexpected locale segment`);
    if (head.lang !== locale) fail(`${loc}: <html lang="${head.lang}"> expected "${locale}"`);

    // Indexability
    const robotsMeta = head.meta("robots").join(",");
    if (/noindex/i.test(robotsMeta) || /noindex/i.test(xRobots)) {
      fail(`${loc}: noindex page listed in sitemap`);
    }

    // Canonical: exactly one, equal to its own sitemap URL.
    if (head.canonicals.length !== 1) {
      fail(`${loc}: ${head.canonicals.length} canonical tags`);
    } else if (head.canonicals[0] !== loc) {
      fail(`${loc}: canonical is ${head.canonicals[0]}`);
    }

    // hreflang: self + counterpart + x-default, absolute on SITE, reciprocal.
    const alt = Object.fromEntries(head.alternates);
    const subPath = path.replace(/^\/(en|es)/, "");
    // Resource Center paths differ per language (/en/insights ↔ /es/recursos), so
    // the expected counterparts come from the sitemap, with strict shape checks.
    const localizedRoute = /^\/(insights|recursos)(\/|$)/.test(subPath);
    const smAlt = Object.fromEntries(e.alternates);
    if (localizedRoute) {
      if (!smAlt.en?.startsWith(`${SITE}/en/insights`) || !smAlt.es?.startsWith(`${SITE}/es/recursos`)) {
        fail(`${loc}: Resource Center alternates must be /en/insights… and /es/recursos…`);
      }
      if (smAlt[locale] !== loc) fail(`${loc}: sitemap alternate for its own language is ${smAlt[locale]}`);
    }
    for (const code of LOCALES) {
      const expected = localizedRoute ? smAlt[code] : `${SITE}/${code}${subPath}`;
      if (alt[code] !== expected) fail(`${loc}: hreflang ${code} is ${alt[code]}, expected ${expected}`);
      if (!pages.has(expected)) fail(`${loc}: hreflang ${code} target not in sitemap (${expected})`);
    }
    const expectedDefault = localizedRoute ? smAlt.en : `${SITE}/en${subPath}`;
    if (alt["x-default"] !== expectedDefault) {
      fail(`${loc}: hreflang x-default is ${alt["x-default"]}`);
    }
    // sitemap-side alternates must match the page-side alternates
    const sitemapAlt = Object.fromEntries(e.alternates);
    for (const [k, v] of Object.entries(alt)) {
      if (sitemapAlt[k] !== v) fail(`${loc}: sitemap alternate ${k} (${sitemapAlt[k]}) != page (${v})`);
    }
    // if HTTP Link hreflang headers are present, they must agree with the page
    if (linkHeader && /hreflang=/i.test(linkHeader)) {
      const headerAlts = Object.fromEntries(
        [...linkHeader.matchAll(/<([^>]+)>\s*;\s*rel="alternate"\s*;\s*hreflang="([^"]+)"/gi)].map(
          (m) => [m[2], m[1]]
        )
      );
      for (const [k, v] of Object.entries(alt)) {
        if (headerAlts[k] !== v) fail(`${loc}: HTTP Link hreflang ${k} (${headerAlts[k]}) != page (${v})`);
      }
    }

    // Title / description
    if (!head.title) fail(`${loc}: missing <title>`);
    if (head.title.length > 70) warn(`${loc}: title is ${head.title.length} chars`);
    titles.set(head.title, [...(titles.get(head.title) ?? []), loc]);
    const description = head.meta("description")[0];
    if (!description) fail(`${loc}: missing meta description`);
    else {
      if (description.length > 200) warn(`${loc}: description is ${description.length} chars`);
      descriptions.set(description, [...(descriptions.get(description) ?? []), loc]);
    }

    // Open Graph / Twitter
    const ogUrl = head.meta("og:url")[0];
    if (ogUrl !== loc) fail(`${loc}: og:url is ${ogUrl}`);
    if (!head.meta("og:title")[0]) fail(`${loc}: missing og:title`);
    if (!head.meta("og:description")[0]) fail(`${loc}: missing og:description`);
    const ogImage = head.meta("og:image")[0];
    if (!ogImage?.startsWith(`${SITE}/`)) fail(`${loc}: og:image is ${ogImage}`);
    const twImage = head.meta("twitter:image")[0];
    if (!twImage?.startsWith(`${SITE}/`)) fail(`${loc}: twitter:image is ${twImage}`);
    if (head.meta("og:locale")[0] !== (locale === "es" ? "es_CO" : "en_US")) {
      fail(`${loc}: og:locale is ${head.meta("og:locale")[0]}`);
    }

    // JSON-LD — parse every block, then check the merged page graph.
    if (head.jsonLd.length === 0) fail(`${loc}: no JSON-LD`);
    const nodes = [];
    for (const raw of head.jsonLd) {
      try {
        const data = JSON.parse(raw);
        nodes.push(...(data["@graph"] ?? [data]));
      } catch (error) {
        fail(`${loc}: JSON-LD does not parse (${error.message})`);
      }
    }
    const ids = nodes.map((n) => n["@id"]).filter(Boolean);
    if (new Set(ids).size !== ids.length) fail(`${loc}: duplicate @id in JSON-LD`);
    for (const n of nodes) if (!n["@type"]) fail(`${loc}: JSON-LD node without @type`);

    const orgs = nodes.filter((n) => n["@type"] === "Organization");
    if (orgs.length !== 1) fail(`${loc}: ${orgs.length} Organization nodes (expected 1)`);
    else {
      if (orgs[0]["@id"] !== ORGANIZATION_ID) fail(`${loc}: Organization @id is ${orgs[0]["@id"]}`);
      if (orgs[0].url !== `${SITE}/`) fail(`${loc}: Organization.url is ${orgs[0].url}`);
      if (orgs[0].name !== "CoreVia Software") {
        fail(`${loc}: Organization.name is ${orgs[0].name} (expected CoreVia Software)`);
      }
      if (orgs[0].alternateName !== "CoreVia") {
        fail(`${loc}: Organization.alternateName is ${orgs[0].alternateName}`);
      }
    }

    // Every {"@id": ...} reference must resolve to a node in the same graph.
    const defined = new Set(ids);
    const refs = [];
    const walk = (value) => {
      if (Array.isArray(value)) return value.forEach(walk);
      if (value && typeof value === "object") {
        const keys = Object.keys(value);
        if (keys.length === 1 && keys[0] === "@id") refs.push(value["@id"]);
        else Object.values(value).forEach(walk);
      }
    };
    nodes.forEach((n) => Object.entries(n).forEach(([k, v]) => k !== "@id" && walk(v)));
    for (const ref of refs) if (!defined.has(ref)) fail(`${loc}: unresolved JSON-LD reference ${ref}`);

    // Service: no unsupported properties (notably inLanguage); provider = Organization.
    const services = nodes.filter((n) => n["@type"] === "Service");
    for (const service of services) {
      for (const key of Object.keys(service)) {
        if (!SERVICE_PROPS.has(key)) fail(`${loc}: Service ${service["@id"]} has unsupported property "${key}"`);
      }
      if (service.provider?.["@id"] !== ORGANIZATION_ID) fail(`${loc}: Service ${service["@id"]} has wrong provider`);
    }
    const expectedServices = /^\/(en|es)\/services$/.test(path) ? 6 : 0;
    if (services.length !== expectedServices) {
      fail(`${loc}: ${services.length} Service entities (expected ${expectedServices})`);
    }
    for (const n of nodes) {
      if (n["@type"] === "WebPage" || n["@type"] === "CollectionPage" || n["@type"] === "AboutPage" || n["@type"] === "ContactPage") {
        if (n.inLanguage !== locale) fail(`${loc}: ${n["@type"]} inLanguage is ${n.inLanguage}`);
      }
    }

    // Resource Center articles: BlogPosting + BreadcrumbList (+ FAQPage that mirrors visible FAQ).
    if (/^\/(en|es)\/(insights|recursos)\/[^/]+$/.test(path)) {
      const posting = nodes.filter((n) => n["@type"] === "BlogPosting");
      if (posting.length !== 1) fail(`${loc}: ${posting.length} BlogPosting nodes (expected 1)`);
      else {
        const post = posting[0];
        for (const key of ["headline", "description", "image", "datePublished", "dateModified", "author", "publisher", "inLanguage", "mainEntityOfPage"]) {
          if (!post[key]) fail(`${loc}: BlogPosting is missing ${key}`);
        }
        if (post.inLanguage !== locale) fail(`${loc}: BlogPosting inLanguage is ${post.inLanguage}`);
        if (!/^\d{4}-\d{2}-\d{2}/.test(post.datePublished ?? "")) fail(`${loc}: BlogPosting datePublished is not a date`);
        if ((post.dateModified ?? "") < (post.datePublished ?? "")) fail(`${loc}: dateModified precedes datePublished`);
        if (post.headline && !html.includes(">" + post.headline.replace(/&/g, "&amp;") + "<") && !html.includes(post.headline.replace(/&/g, "&amp;"))) {
          fail(`${loc}: BlogPosting headline is not visible on the page`);
        }
        const img = Array.isArray(post.image) ? post.image[0] : post.image;
        if (typeof img !== "string" || !img.startsWith(`${SITE}/`)) fail(`${loc}: BlogPosting image is not absolute on ${SITE}`);
        if (post.mainEntityOfPage?.["@id"] !== `${loc}#webpage`) fail(`${loc}: BlogPosting mainEntityOfPage mismatch`);
      }
      const crumbs = nodes.filter((n) => n["@type"] === "BreadcrumbList");
      if (crumbs.length !== 1 || crumbs[0].itemListElement?.length !== 3) {
        fail(`${loc}: article needs one BreadcrumbList with 3 items`);
      } else if (crumbs[0].itemListElement[2].item !== loc) {
        fail(`${loc}: last breadcrumb item is ${crumbs[0].itemListElement[2].item}`);
      }
      const faq = nodes.filter((n) => n["@type"] === "FAQPage");
      for (const f of faq) {
        for (const q of f.mainEntity ?? []) {
          if (!html.includes(q.name.replace(/&/g, "&amp;")) && !html.includes(q.name)) {
            fail(`${loc}: FAQ question is not visible on the page: ${q.name}`);
          }
        }
      }
      if (!/<h1[\s>]/.test(html) || (html.match(/<h1[\s>]/g) ?? []).length !== 1) fail(`${loc}: expected exactly one <h1>`);
      if (!/<h2[\s>]/.test(html)) fail(`${loc}: article has no <h2> sections`);
      if (/<img\b(?![^>]*\balt=)/i.test(html)) fail(`${loc}: <img> without alt attribute`);
    }

    // Google Tag Manager: one container at most, never a direct gtag.js install.
    const gtmLoads = (html.match(/googletagmanager\.com\/gtm\.js/g) ?? []).length;
    const gtmIds = new Set(html.match(/GTM-[A-Z0-9]{4,}/g) ?? []);
    if (/googletagmanager\.com\/gtag\/js/.test(html)) fail(`${loc}: direct gtag.js installation found`);
    if (/G-[A-Z0-9]{8,}/.test(html.replace(/<script[^>]*ld\+json[\s\S]*?<\/script>/gi, ""))) {
      fail(`${loc}: a GA4 Measurement ID is present in the page (GTM should own it)`);
    }
    if (gtmLoads > 1) fail(`${loc}: GTM loader appears ${gtmLoads} times`);
    if (GTM_EXPECTED) {
      if (gtmLoads !== 1) fail(`${loc}: expected GTM ${GTM_EXPECTED} once, found ${gtmLoads}`);
      if (gtmIds.size !== 1 || !gtmIds.has(GTM_EXPECTED)) fail(`${loc}: GTM ids ${[...gtmIds].join(",") || "none"} (expected ${GTM_EXPECTED})`);
      const consent = html.indexOf("gtm-consent-defaults");
      const loader = html.indexOf("gtm.js");
      if (consent === -1 || consent > loader) fail(`${loc}: consent defaults must precede the GTM loader`);
      if (!/analytics_storage:'denied'/.test(html) || !/ad_user_data:'denied'/.test(html)) {
        fail(`${loc}: consent defaults are missing denied signals`);
      }
      if (/(analytics_storage|ad_storage|ad_user_data|ad_personalization):'granted'/.test(html)) {
        fail(`${loc}: an optional consent signal is granted by default`);
      }
    } else if (gtmIds.size > 1) {
      fail(`${loc}: multiple GTM ids ${[...gtmIds].join(",")}`);
    }

    // Retired CoreVia hostnames anywhere in the rendered HTML
    if (RETIRED_HOSTS.test(html)) fail(`${loc}: rendered HTML references a retired CoreVia hostname`);
  }

  for (const [title, locs] of titles) {
    if (locs.length > 1) fail(`duplicate <title> "${title}" on ${locs.join(", ")}`);
  }
  for (const locs of descriptions.values()) {
    if (locs.length > 1) fail(`duplicate description on ${locs.join(", ")}`);
  }

  // Social images must be reachable.
  const images = new Set(
    [...pages.values()].flatMap((p) => p.head.meta("og:image").filter(Boolean))
  );
  for (const image of images) {
    const res = await get(toBase(image));
    if (res.status !== 200) fail(`og:image ${image} returned HTTP ${res.status}`);
  }

  return pages;
}

/* ------------------------------------------------- Resource Center routes */
async function checkResourceRoutes(entries) {
  const article = entries.find((e) => /\/en\/insights\/[^/]+$/.test(e.loc ?? ""));
  const redirects = [
    ["/es/insights", "/es/recursos"],
    ["/en/recursos", "/en/insights"],
  ];
  if (article) {
    const enSlug = article.loc.split("/").pop();
    redirects.push([`/es/insights/${enSlug}`, null]);
    redirects.push([`/es/recursos/${enSlug}`, null]);
  }
  for (const [from, to] of redirects) {
    const res = await get(`${BASE}${from}`);
    const location = res.headers.get("location") ?? "";
    if (res.status !== 308 && res.status !== 301) fail(`${from} should permanently redirect (HTTP ${res.status})`);
    else if (to && new URL(location, BASE).pathname !== to) fail(`${from} redirects to ${location}, expected ${to}`);
  }
  for (const missing of ["/en/insights/no-such-article", "/es/recursos/no-existe"]) {
    const res = await get(`${BASE}${missing}`);
    if (res.status !== 404) fail(`${missing} should be 404 (HTTP ${res.status})`);
  }
}

/* -------------------------------------------------------------------- main */
await checkRobots();
const entries = await readSitemap();
const pages = await checkPages(entries);
await checkResourceRoutes(entries);

const locales = Object.fromEntries(
  LOCALES.map((l) => [l, entries.filter((e) => e.loc?.includes(`/${l}`)).length])
);
console.log(`Technical SEO validation against ${BASE} (canonical origin ${SITE})`);
console.log(`  sitemap URLs: ${entries.length} (en ${locales.en}, es ${locales.es}); pages fetched: ${pages.size}`);
for (const w of warnings) console.warn(`  warning: ${w}`);
if (errors.length) {
  console.error(`FAILED — ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log("OK — all technical SEO checks passed");
