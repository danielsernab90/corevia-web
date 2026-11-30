#!/usr/bin/env node
/**
 * Technical SEO validator — no dependencies.
 *
 * Usage:
 *   node scripts/validate-seo.mjs [--base http://127.0.0.1:3002] [--site https://corevia-software.com]
 *
 *   --base  where to fetch pages from (a local `next start`, a preview, or production)
 *   --site  the canonical origin every public URL must use (default: production domain)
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
const LOCALES = ["en", "es"];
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
  if (/<lastmod>/.test(xml)) {
    warn("sitemap.xml has <lastmod>; only keep it if the dates are real content dates");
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
    pages.set(e.loc, { e, html, head: parseHead(html), xRobots });
  }

  const titles = new Map();
  const descriptions = new Map();

  for (const [loc, { e, html, head, xRobots }] of pages) {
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
    for (const code of LOCALES) {
      const expected = `${SITE}/${code}${subPath}`;
      if (alt[code] !== expected) fail(`${loc}: hreflang ${code} is ${alt[code]}, expected ${expected}`);
      if (!pages.has(expected)) fail(`${loc}: hreflang ${code} target not in sitemap (${expected})`);
    }
    if (alt["x-default"] !== `${SITE}/en${subPath}`) {
      fail(`${loc}: hreflang x-default is ${alt["x-default"]}`);
    }
    // sitemap-side alternates must match the page-side alternates
    const sitemapAlt = Object.fromEntries(e.alternates);
    for (const [k, v] of Object.entries(alt)) {
      if (sitemapAlt[k] !== v) fail(`${loc}: sitemap alternate ${k} (${sitemapAlt[k]}) != page (${v})`);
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

    // JSON-LD
    if (head.jsonLd.length === 0) fail(`${loc}: no JSON-LD`);
    for (const raw of head.jsonLd) {
      try {
        const data = JSON.parse(raw);
        const nodes = data["@graph"] ?? [data];
        for (const n of nodes) {
          if (!n["@type"]) fail(`${loc}: JSON-LD node without @type`);
          if (n["@type"] === "Organization" && n.url !== `${SITE}/`) {
            fail(`${loc}: Organization.url is ${n.url}`);
          }
        }
        const ids = nodes.map((n) => n["@id"]).filter(Boolean);
        if (new Set(ids).size !== ids.length) fail(`${loc}: duplicate @id in JSON-LD`);
      } catch (error) {
        fail(`${loc}: JSON-LD does not parse (${error.message})`);
      }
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

/* -------------------------------------------------------------------- main */
await checkRobots();
const entries = await readSitemap();
const pages = await checkPages(entries);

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
