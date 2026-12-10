import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { articles } from "../content/insights/index.ts";
import { resolveAlternatePath } from "../lib/insights/alternate-path.ts";
import { parseInline, inlineToPlainText } from "../lib/insights/inline.ts";
import { formatInsightDate } from "../lib/insights/format.ts";
import { estimateReadingMinutes } from "../lib/insights/reading-time.ts";
import {
  CALCULATOR_DEFAULTS,
  calculateAutomationSavings,
} from "../lib/insights/automation-calculator.ts";
import {
  ASSESSMENT_QUESTION_COUNT,
  bandForScore,
  scoreAssessment,
} from "../lib/insights/business-readiness-assessment.ts";
import {
  INVENTORY_CALCULATOR_DEFAULTS,
  calculateInventoryEfficiency,
  sanitizeInventoryCalculatorInput,
} from "../lib/insights/inventory-efficiency-calculator.ts";
import {
  scoreDigitalVisibility,
  sanitizeVisibilityAnswers,
} from "../lib/insights/digital-visibility-assessment.ts";
import {
  DECEMBER_2026_VISIBILITY_PROMO,
  isDecember2026VisibilityPromoActive,
  isPromoActive,
} from "../lib/insights/promotional-pricing.ts";
import {
  findPublishedArticleByAnySlug,
  getFeaturedArticle,
  getPublishedArticleBySlug,
  getPublishedArticles,
  getPublishedCategories,
  getRelatedArticles,
  selectPublished,
} from "../lib/insights/registry.ts";
import {
  INSIGHTS_BASE_PATH,
  insightsArticlePath,
  isInsightsPath,
} from "../lib/insights/routes.ts";
import {
  INSIGHT_CATEGORY_IDS,
  INSIGHT_SLUG_PATTERN,
} from "../lib/insights/types.ts";
import { mainNavItems, footerNav, resolveNavHref } from "../lib/navigation.ts";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const read = (path) => readFileSync(join(root, path), "utf8");

const messages = {
  en: JSON.parse(read("messages/en.json")),
  es: JSON.parse(read("messages/es.json")),
};

/* --------------------------------------------------------------- content */

test("every article is complete and valid in both languages", () => {
  const ids = new Set();
  const slugs = new Set();
  for (const article of articles) {
    assert.match(article.id, INSIGHT_SLUG_PATTERN);
    assert.ok(!ids.has(article.id), `duplicate id ${article.id}`);
    ids.add(article.id);
    assert.ok(INSIGHT_CATEGORY_IDS.includes(article.category));
    assert.ok(["draft", "published"].includes(article.status));
    assert.match(article.publishedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(article.updatedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(article.updatedAt >= article.publishedAt, "updatedAt before publishedAt");

    for (const locale of ["en", "es"]) {
      const c = article.locales[locale];
      assert.match(c.slug, INSIGHT_SLUG_PATTERN, `${article.id}/${locale} slug`);
      assert.ok(!slugs.has(c.slug), `slug ${c.slug} is not unique across languages`);
      slugs.add(c.slug);
      assert.ok(c.title.length > 10 && c.excerpt.length > 40);
      assert.ok(c.seoTitle.length <= 60, `${locale} seoTitle too long (${c.seoTitle.length})`);
      assert.ok(
        c.metaDescription.length >= 90 && c.metaDescription.length <= 160,
        `${locale} metaDescription length ${c.metaDescription.length}`
      );
      assert.ok(c.imageAlt.length >= 30 && c.imageAlt.length <= 160, `${locale} alt length`);
      assert.notEqual(c.imageAlt.trim().toLowerCase(), c.title.trim().toLowerCase());
      assert.ok(c.body.length > 0);
      assert.ok(c.faq && c.faq.length >= 3, `${article.id}/${locale} FAQ`);

      const h2 = c.body.filter((b) => b.type === "h2");
      assert.ok(h2.length >= 5, "article needs structured H2 sections");
      const h2Ids = h2.map((b) => b.id);
      assert.equal(new Set(h2Ids).size, h2Ids.length, "duplicate H2 ids");
      for (const id of h2Ids) assert.match(id, INSIGHT_SLUG_PATTERN);
      assert.ok(!h2Ids.includes("faq"), "h2 id 'faq' is reserved for the FAQ section");
    }

    // Same structure in both languages (same number of H2 sections).
    assert.equal(
      article.locales.en.body.filter((b) => b.type === "h2").length,
      article.locales.es.body.filter((b) => b.type === "h2").length
    );
    for (const id of article.related ?? []) {
      assert.ok(ids.has(id) || articles.some((a) => a.id === id), `unknown related id ${id}`);
    }
  }
});

test("article images exist, are web formats and carry the declared size", () => {
  for (const article of articles) {
    for (const file of [article.image.src, article.image.ogSrc]) {
      const path = join(root, "public", file);
      assert.ok(existsSync(path), `missing image ${file}`);
      assert.ok(statSync(path).size < 250_000, `${file} is heavier than 250 KB`);
    }
    assert.match(article.image.src, /\.(webp|avif)$/);
    assert.match(article.image.ogSrc, /\.(jpe?g|png)$/);
    assert.ok(article.image.width > 0 && article.image.height > 0);
    // Folder name == article id keeps assets discoverable.
    assert.ok(article.image.src.includes(`/${article.id}/`));
  }
});

test("internal article links point to real routes", () => {
  const allowed = ["/services", "/work", "/contact", "/book-consultation", "/about", "/insights", "/recursos"];
  const texts = [];
  for (const article of articles) {
    for (const c of Object.values(article.locales)) {
      for (const b of [...c.body, ...(c.closingBody ?? [])]) {
        if (b.type === "p") texts.push(b.text);
        if (b.type === "ul" || b.type === "ol") texts.push(...b.items);
        if (b.type === "callout") texts.push(...b.paragraphs);
      }
      for (const f of c.faq ?? []) texts.push(f.answer);
    }
  }
  for (const text of texts) {
    for (const token of parseInline(text)) {
      if (token.type !== "link") continue;
      if (token.internal) {
        const pathOnly = token.href.split("#")[0];
        assert.ok(
          allowed.some((p) => pathOnly === p || pathOnly.startsWith(`${p}/`)),
          `unexpected internal link ${token.href}`
        );
      } else {
        assert.match(token.href, /^https:\/\//);
      }
    }
  }
});

/* --------------------------------------------------------- first article */

const first = articles.find((a) => a.id === "website-cost-colombia-2026");

test("first article: URLs, category, author and dates are as specified", () => {
  assert.equal(first.status, "published");
  assert.equal(first.category, "webDevelopment");
  assert.equal(first.author, "corevia");
  assert.equal(first.publishedAt, "2026-12-01");
  assert.equal(first.locales.es.slug, "cuanto-cuesta-una-pagina-web-en-colombia-2026");
  assert.equal(first.locales.en.slug, "how-much-does-a-website-cost-in-colombia-2026");
  assert.equal(first.locales.es.title, "¿Cuánto cuesta una página web en Colombia en 2026?");
  assert.equal(first.locales.en.title, "How Much Does a Website Cost in Colombia in 2026?");
  assert.equal(insightsArticlePath("es", first.locales.es.slug), `/recursos/${first.locales.es.slug}`);
  assert.equal(insightsArticlePath("en", first.locales.en.slug), `/insights/${first.locales.en.slug}`);
});

test("first article: approved pricing copy appears verbatim and nothing else is priced", () => {
  const approved = {
    es: [
      "En CoreVia Software desarrollamos páginas web profesionales desde $299.000 COP, adaptadas a las necesidades y objetivos de cada negocio.",
      "El valor final depende del diseño, las funcionalidades, las integraciones y el alcance del proyecto.",
      "Cada empresa es diferente. Por eso, ofrecemos cotizaciones personalizadas que nos permiten encontrar una solución acorde con tus necesidades y presupuesto.",
    ],
    en: [
      "At CoreVia Software, we develop professional websites starting at COP 299,000, tailored to the needs and goals of each business.",
      "The final price depends on the design, functionality, integrations and overall project scope.",
      "Every business is different. That is why we provide personalized quotes to help identify a solution that fits your needs and budget.",
    ],
  };
  const approvedCta = {
    es: "Agenda una consulta gratuita y descubre cómo podemos ayudarte a fortalecer la presencia digital de tu negocio.",
    en: "Book a free consultation and discover how we can help strengthen your business's digital presence.",
  };
  for (const locale of ["es", "en"]) {
    const callout = first.locales[locale].body.find((b) => b.type === "callout" && b.variant === "price");
    assert.ok(callout, `${locale} price callout`);
    assert.deepEqual(callout.paragraphs, approved[locale]);
    assert.equal(messages[locale].Insights.cta.articleDescription, approvedCta[locale]);
  }

  // No invented market numbers: no percentages, and the only amount in the
  // whole article is CoreVia's own starting price.
  for (const locale of ["es", "en"]) {
    const c = first.locales[locale];
    const text = JSON.stringify([c.body, c.faq, c.excerpt, c.metaDescription]);
    assert.ok(!text.includes("%"), `${locale}: no percentage statistics`);
    const amounts = text.match(/(\$\s?\d[\d.,]*|COP\s?\d[\d.,]*)/g) ?? [];
    assert.ok(amounts.length > 0 && amounts.every((a) => /299[.,]000/.test(a)), `${locale}: unexpected amounts ${amounts}`);
  }
  assert.match(JSON.stringify(first.locales.es.body), /no significa que cada sitio incluya todas las funciones/);
  assert.match(JSON.stringify(first.locales.en.body), /does not mean every website includes all the features/);
});

test("first article covers every required topic in both languages", () => {
  const needles = {
    es: [/varían tanto/, /Landing page/, /corporativo/, /Tiendas en línea/, /software a medida/, /Dominio, hosting/, /factores/i, /Cómo elegir/, /299\.000/],
    en: [/prices vary/, /Landing page/, /corporate/i, /E-commerce/, /custom software/i, /Domain, hosting/, /Factors/, /How to choose/, /299,000/],
  };
  for (const locale of ["es", "en"]) {
    const c = first.locales[locale];
    const h2 = c.body.filter((b) => b.type === "h2").map((b) => b.text).join(" | ");
    const text = JSON.stringify(c.body);
    for (const re of needles[locale]) assert.ok(re.test(h2) || re.test(text), `${locale} missing ${re}`);
    assert.ok(c.faq.length >= 5);
  }
});

/* ------------------------------------------------------------- registry */

test("drafts never leave the registry; published ones are sorted and filtered", () => {
  const draft = { ...first, id: "draft-article", status: "draft" };
  const older = { ...first, id: "older-article", featured: false, publishedAt: "2026-01-01", updatedAt: "2026-01-01" };
  const list = selectPublished([draft, older, first]);
  assert.deepEqual(list.map((a) => a.id), ["website-cost-colombia-2026", "older-article"]);

  // The live registry exposes exactly the published articles (newest first).
  const live = getPublishedArticles();
  assert.ok(live.length >= 1 && live.every((a) => a.status === "published"));
  assert.deepEqual(
    live.map((a) => a.id),
    selectPublished(articles).map((a) => a.id)
  );
});

test("lookup by slug is language-aware and tolerates wrong-language slugs", () => {
  assert.equal(getPublishedArticleBySlug("es", first.locales.es.slug)?.id, first.id);
  assert.equal(getPublishedArticleBySlug("es", first.locales.en.slug), undefined);
  const hit = findPublishedArticleByAnySlug(first.locales.en.slug);
  assert.equal(hit?.locale, "en");
  assert.equal(findPublishedArticleByAnySlug("no-such-article"), undefined);
});

test("featured, categories and related only reflect published content", () => {
  assert.equal(getFeaturedArticle()?.id, first.id);
  assert.deepEqual(getPublishedCategories(), [
    "webDevelopment",
    "artificialIntelligence",
    "businessSoftware",
    "digitalMarketing",
  ]);
  assert.deepEqual(
    getRelatedArticles(first).map((a) => a.id),
    [
      "business-processes-automate-ai-2026",
      "excel-vs-custom-software",
      "landing-page-vs-professional-website",
    ]
  );
});

test("reading time is derived from the text and never zero", () => {
  for (const locale of ["es", "en"]) {
    const minutes = estimateReadingMinutes(first.locales[locale]);
    assert.ok(minutes >= 4 && minutes <= 15, `${locale} reading time ${minutes}`);
  }
});

test("dates are formatted without timezone drift", () => {
  assert.equal(formatInsightDate("2026-12-01", "en", "long"), "December 1, 2026");
  assert.equal(formatInsightDate("2026-12-01", "es", "long"), "1 de diciembre de 2026");
  assert.equal(formatInsightDate("2026-12-01", "en", "medium"), "Dec 1, 2026");
});

/* ---------------------------------------------------------------- inline */

test("inline markup supports only bold, italic and safe links", () => {
  assert.deepEqual(parseInline("a **b** *c* [d](/services) [e](https://x.co) <b>g</b>"), [
    { type: "text", text: "a " },
    { type: "strong", text: "b" },
    { type: "text", text: " " },
    { type: "em", text: "c" },
    { type: "text", text: " " },
    { type: "link", text: "d", href: "/services", internal: true },
    { type: "text", text: " " },
    { type: "link", text: "e", href: "https://x.co", internal: false },
    { type: "text", text: " <b>g</b>" },
  ]);
  // Dangerous schemes never become links (and raw HTML stays literal text).
  for (const bad of ["[f](javascript:alert(1))", "[f](data:text/html,x)", "[f](http://insecure.test)"]) {
    assert.ok(parseInline(bad).every((t) => t.type !== "link"), bad);
  }
  assert.equal(inlineToPlainText("Go [home](/) **now**"), "Go home now");
  // protocol-relative URLs are not internal links
  assert.equal(parseInline("[x](//evil.com)")[0].type, "text");
});

/* -------------------------------------------------------- routes and nav */

test("localized route bases and navigation entries", () => {
  assert.deepEqual(INSIGHTS_BASE_PATH, { en: "/insights", es: "/recursos" });
  assert.ok(isInsightsPath("/insights") && isInsightsPath("/recursos/x") && !isInsightsPath("/work"));
  const nav = mainNavItems.find((i) => i.key === "insights");
  assert.ok(nav);
  assert.equal(resolveNavHref(nav, "en"), "/insights");
  assert.equal(resolveNavHref(nav, "es"), "/recursos");
  assert.equal(resolveNavHref({ href: "/work" }, "es"), "/work");
  assert.ok(footerNav.resources.some((i) => i.key === "insights"));
  assert.equal(messages.en.Navigation.insights, "Insights");
  assert.equal(messages.es.Navigation.insights, "Recursos");
  assert.equal(messages.en.Footer.insights, "Insights");
  assert.equal(messages.es.Footer.insights, "Recursos");
});

test("language switch uses the page's hreflang alternate, with safe fallbacks", () => {
  const doc = (map) => ({
    querySelector: (selector) => {
      const m = selector.match(/hreflang="(\w+)"/);
      const href = m && map[m[1]];
      return href ? { getAttribute: () => href } : null;
    },
  });
  const alternates = {
    en: "https://corevia-software.com/en/insights/how-much-does-a-website-cost-in-colombia-2026",
    es: "https://corevia-software.com/es/recursos/cuanto-cuesta-una-pagina-web-en-colombia-2026",
  };
  assert.equal(
    resolveAlternatePath("/insights/how-much-does-a-website-cost-in-colombia-2026", "es", doc(alternates)),
    "/recursos/cuanto-cuesta-una-pagina-web-en-colombia-2026"
  );
  assert.equal(
    resolveAlternatePath("/recursos/cuanto-cuesta-una-pagina-web-en-colombia-2026", "en", doc(alternates)),
    "/insights/how-much-does-a-website-cost-in-colombia-2026"
  );
  // Missing or foreign alternate → section index of the target language.
  assert.equal(resolveAlternatePath("/insights", "es", doc({})), "/recursos");
  assert.equal(resolveAlternatePath("/recursos/x", "en", doc({ en: "https://x.test/en/work" })), "/insights");
  // Other pages are untouched.
  assert.equal(resolveAlternatePath("/work/summit", "es", doc({})), "/work/summit");
});

/* ------------------------------------------------------- sitemap / seo */

test("sitemap lists published Resource Center pages and keeps every existing entry", async () => {
  const { default: sitemap } = await import("../app/sitemap.ts");
  const entries = sitemap();
  const urls = entries.map((e) => e.url);
  const site = "https://corevia-software.com";

  assert.equal(new Set(urls).size, urls.length, "duplicate sitemap URLs");
  // Every previously submitted URL is still present.
  for (const path of ["", "/services", "/work", "/about", "/contact", "/book-consultation", "/privacy", "/terms", "/empezar", "/work/summit"]) {
    for (const locale of ["en", "es"]) assert.ok(urls.includes(`${site}/${locale}${path}`), `${locale}${path}`);
  }
  // Existing pages (9 static + every portfolio project, per language) plus the
  // Resource Center (index + every published article, per language).
  const { portfolioProjects } = await import("../lib/portfolio/registry.ts");
  const publishedInsightPages = 1 + getPublishedArticles().length; // index + articles
  assert.equal(
    urls.length,
    2 * (9 + portfolioProjects.length + publishedInsightPages)
  );

  const second = articles.find((a) => a.id === "business-processes-automate-ai-2026");
  const third = articles.find((a) => a.id === "excel-vs-custom-software");
  for (const url of [
    `${site}/en/insights`,
    `${site}/es/recursos`,
    `${site}/en/insights/${first.locales.en.slug}`,
    `${site}/es/recursos/${first.locales.es.slug}`,
    `${site}/en/insights/${second.locales.en.slug}`,
    `${site}/es/recursos/${second.locales.es.slug}`,
    `${site}/en/insights/${third.locales.en.slug}`,
    `${site}/es/recursos/${third.locales.es.slug}`,
  ]) {
    assert.ok(urls.includes(url), `sitemap is missing ${url}`);
  }

  const esArticle = entries.find((e) => e.url === `${site}/es/recursos/${first.locales.es.slug}`);
  assert.equal(esArticle.alternates.languages.en, `${site}/en/insights/${first.locales.en.slug}`);
  assert.equal(esArticle.alternates.languages.es, esArticle.url);
  assert.equal(esArticle.alternates.languages["x-default"], `${site}/en/insights/${first.locales.en.slug}`);
  assert.equal(esArticle.lastModified, first.updatedAt);
  // The wrong-language spellings must never be listed.
  assert.ok(!urls.some((u) => u.includes("/es/insights") || u.includes("/en/recursos")));
});

test("no draft slug can appear in the sitemap", async () => {
  const { default: sitemap } = await import("../app/sitemap.ts");
  const urls = sitemap().map((e) => e.url).join("\n");
  for (const a of articles.filter((x) => x.status !== "published")) {
    for (const c of Object.values(a.locales)) assert.ok(!urls.includes(c.slug));
  }
});

/* ------------------------------------------------- source-level guarantees */

test("Resource Center code stays out of tracking and share links cannot be misclassified", () => {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(join(root, dir))) {
      const rel = `${dir}/${name}`;
      if (statSync(join(root, rel)).isDirectory()) walk(rel);
      else files.push(rel);
    }
  };
  walk("components/insights");
  walk("lib/insights");
  for (const file of files) {
    const src = read(file);
    assert.ok(!/fbq\(|dataLayer|gtag\(|connect\.facebook\.net/.test(src), `${file} must not call tracking directly`);
  }
  const share = read("components/insights/share-buttons.tsx");
  assert.ok(!/<a\b/.test(share), "share controls must be buttons (links to facebook.com / wa.me are classified as contact/social clicks)");
  assert.ok(/noopener,noreferrer/.test(share));
});

test("article CTA uses the existing consultation flow and exact bilingual labels", () => {
  const cta = read("components/insights/insights-cta.tsx");
  assert.match(cta, /href="\/book-consultation"/);
  assert.equal(messages.en.Insights.cta.button, "Book a free consultation");
  assert.equal(messages.es.Insights.cta.button, "Agenda una consulta gratuita");
});

test("hero copy matches the approved bilingual text", () => {
  assert.equal(messages.en.Insights.hero.eyebrow, "COREVIA RESOURCE CENTER");
  assert.equal(messages.en.Insights.hero.title.replace(/<\/?accent>/g, ""), "Insights that drive your business forward.");
  assert.equal(messages.en.Insights.hero.description, "Practical knowledge about technology, software development and business automation.");
  assert.equal(messages.es.Insights.hero.eyebrow, "CENTRO DE RECURSOS COREVIA");
  assert.equal(messages.es.Insights.hero.title.replace(/<\/?accent>/g, ""), "Conocimiento que impulsa tu negocio.");
  assert.equal(messages.es.Insights.hero.description, "Información práctica sobre tecnología, desarrollo de software y automatización empresarial.");
  for (const id of INSIGHT_CATEGORY_IDS) {
    assert.ok(messages.en.Insights.categories[id] && messages.es.Insights.categories[id]);
  }
  assert.equal(messages.en.Insights.filters.all, "All articles");
  assert.equal(messages.es.Insights.filters.all, "Todos los artículos");
});

test("Insights message keys are identical in both languages", () => {
  const keys = (obj, prefix = "") =>
    Object.entries(obj).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
  assert.deepEqual(keys(messages.en.Insights).sort(), keys(messages.es.Insights).sort());
});

/* ---------------------------------------------------------- article 002 */

const second = articles.find((a) => a.id === "business-processes-automate-ai-2026");

test("second article: metadata, category, images and related article", () => {
  assert.ok(second);
  assert.equal(second.status, "published");
  assert.equal(second.featured, false);
  assert.equal(second.category, "artificialIntelligence");
  assert.equal(second.author, "corevia");
  assert.equal(second.publishedAt, "2026-12-02");
  assert.equal(second.faqSchema, false);
  assert.deepEqual(second.related, [
    "website-cost-colombia-2026",
    "excel-vs-custom-software",
  ]);
  assert.equal(
    second.locales.es.slug,
    "procesos-empresariales-automatizar-inteligencia-artificial"
  );
  assert.equal(
    second.locales.en.slug,
    "business-processes-automate-artificial-intelligence"
  );
  assert.deepEqual(getRelatedArticles(second).map((a) => a.id), [
    "website-cost-colombia-2026",
    "excel-vs-custom-software",
  ]);
  assert.equal(
    messages.en.Insights.categories.artificialIntelligence,
    "Artificial Intelligence & Automation"
  );
  assert.equal(
    messages.es.Insights.categories.artificialIntelligence,
    "Inteligencia Artificial y Automatización"
  );

  for (const locale of ["es", "en"]) {
    const c = second.locales[locale];
    assert.equal(c.faq.length, 6);
    assert.ok(c.body.some((b) => b.type === "calculator"));
    const figures = c.body.filter((b) => b.type === "figure");
    assert.equal(figures.length, 4);
    for (const figure of figures) {
      const path = join(root, "public", figure.src);
      assert.ok(existsSync(path), `missing figure ${figure.src}`);
      assert.ok(statSync(path).size < 250_000);
    }
  }
});

test("automation calculator default case matches the approved example", () => {
  const result = calculateAutomationSavings(CALCULATOR_DEFAULTS);
  assert.equal(result.dailyRecoveredHours, 3);
  assert.equal(result.weeklyRecoveredHours, 15);
  assert.equal(result.monthlyRecoveredHours, 66);
  assert.equal(result.annualRecoveredHours, 780);
  assert.equal(result.annualRecoveredWorkdays, 97.5);
  assert.equal(result.annualRecoveredTimeValue, 11_700_000);
});

/* ---------------------------------------------------------- article 003 */

const third = articles.find((a) => a.id === "excel-vs-custom-software");

test("third article: metadata, category, assessment, FAQ and figures", () => {
  assert.ok(third);
  assert.equal(third.status, "published");
  assert.equal(third.featured, false);
  assert.equal(third.category, "businessSoftware");
  assert.equal(third.author, "corevia");
  assert.equal(third.publishedAt, "2026-12-02");
  assert.equal(third.faqSchema, false);
  assert.deepEqual(third.related, [
    "website-cost-colombia-2026",
    "business-processes-automate-ai-2026",
  ]);
  assert.equal(third.locales.es.slug, "excel-vs-software-a-la-medida");
  assert.equal(third.locales.en.slug, "excel-vs-custom-software");
  assert.equal(getFeaturedArticle()?.id, "website-cost-colombia-2026");
  assert.deepEqual(getRelatedArticles(third).map((a) => a.id), [
    "website-cost-colombia-2026",
    "business-processes-automate-ai-2026",
    "pos-systems-for-small-businesses",
  ]);
  assert.equal(
    messages.en.Insights.categories.businessSoftware,
    "Custom Software Development"
  );
  assert.equal(
    messages.es.Insights.categories.businessSoftware,
    "Desarrollo de Software a Medida"
  );

  for (const locale of ["es", "en"]) {
    const c = third.locales[locale];
    assert.equal(c.faq.length, 8);
    assert.ok(c.body.some((b) => b.type === "assessment"));
    assert.ok(c.closingBody && c.closingBody.some((b) => b.type === "h2"));
    assert.ok(c.imageDisclosure && c.imageDisclosure.length > 20);
    assert.ok(c.cta?.accent && c.cta?.secondaryButton);
    const figures = c.body.filter((b) => b.type === "figure");
    assert.equal(figures.length, 6);
    for (const figure of figures) {
      const path = join(root, "public", figure.src);
      assert.ok(existsSync(path), `missing figure ${figure.src}`);
      assert.ok(statSync(path).size < 250_000);
    }
    const table = c.body.find((b) => b.type === "table");
    assert.ok(table);
    assert.equal(table.columns.length, 3);
    assert.equal(table.rows.length, 12);
  }
});

test("business readiness assessment scoring boundaries", () => {
  assert.equal(ASSESSMENT_QUESTION_COUNT, 10);
  assert.equal(bandForScore(0), "low");
  assert.equal(bandForScore(30), "low");
  assert.equal(bandForScore(40), "medium");
  assert.equal(bandForScore(60), "medium");
  assert.equal(bandForScore(70), "high");
  assert.equal(bandForScore(100), "high");

  const incomplete = scoreAssessment({ 0: "yes", 1: "no" });
  assert.equal(incomplete.answeredCount, 2);
  assert.equal(incomplete.complete, false);
  assert.equal(incomplete.band, null);

  const allNo = Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [i, "no"])
  );
  const zero = scoreAssessment(allNo);
  assert.equal(zero.complete, true);
  assert.equal(zero.score, 0);
  assert.equal(zero.band, "low");

  const threeYes = Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [i, i < 3 ? "yes" : "no"])
  );
  assert.equal(scoreAssessment(threeYes).score, 30);
  assert.equal(scoreAssessment(threeYes).band, "low");

  const fourYes = Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [i, i < 4 ? "yes" : "no"])
  );
  assert.equal(scoreAssessment(fourYes).score, 40);
  assert.equal(scoreAssessment(fourYes).band, "medium");

  const sixYes = Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [i, i < 6 ? "yes" : "no"])
  );
  assert.equal(scoreAssessment(sixYes).score, 60);
  assert.equal(scoreAssessment(sixYes).band, "medium");

  const sevenYes = Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [i, i < 7 ? "yes" : "no"])
  );
  assert.equal(scoreAssessment(sevenYes).score, 70);
  assert.equal(scoreAssessment(sevenYes).band, "high");

  const allYes = Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [i, "yes"])
  );
  assert.equal(scoreAssessment(allYes).score, 100);
  assert.equal(scoreAssessment(allYes).band, "high");
});

/* ---------------------------------------------------------- article 004 */

const fourth = articles.find(
  (a) => a.id === "inventory-management-software-small-businesses"
);

test("fourth article: metadata, category, calculator, FAQ, tables and figures", () => {
  assert.ok(fourth);
  assert.equal(fourth.status, "published");
  assert.equal(fourth.featured, false);
  assert.equal(fourth.category, "businessSoftware");
  assert.equal(fourth.author, "corevia");
  assert.equal(fourth.publishedAt, "2026-12-04");
  assert.equal(fourth.faqSchema, false);
  assert.deepEqual(fourth.related, [
    "business-processes-automate-ai-2026",
    "excel-vs-custom-software",
  ]);
  assert.equal(
    fourth.locales.es.slug,
    "software-inventarios-pequenas-empresas"
  );
  assert.equal(
    fourth.locales.en.slug,
    "inventory-management-software-small-businesses"
  );
  assert.equal(getFeaturedArticle()?.id, "website-cost-colombia-2026");
  assert.deepEqual(getRelatedArticles(fourth).map((a) => a.id), [
    "business-processes-automate-ai-2026",
    "excel-vs-custom-software",
    "pos-systems-for-small-businesses",
  ]);

  for (const locale of ["es", "en"]) {
    const c = fourth.locales[locale];
    assert.equal(c.faq.length, 9);
    assert.ok(c.body.some((b) => b.type === "inventoryCalculator"));
    assert.ok(!c.body.some((b) => b.type === "calculator"));
    assert.ok(c.closingBody && c.closingBody.some((b) => b.type === "h2"));
    assert.ok(c.imageDisclosure && c.imageDisclosure.length > 20);
    assert.ok(c.cta?.button);

    const h2 = c.body.filter((b) => b.type === "h2");
    assert.equal(h2.length, 10);
    assert.equal(c.closingBody.filter((b) => b.type === "h2").length, 1);

    const figures = c.body.filter((b) => b.type === "figure");
    assert.equal(figures.length, 3);
    for (const figure of figures) {
      const path = join(root, "public", figure.src);
      assert.ok(existsSync(path), `missing figure ${figure.src}`);
      assert.ok(statSync(path).size < 250_000);
    }

    const tables = c.body.filter((b) => b.type === "table");
    assert.equal(tables.length, 4);

    const example = tables.find((t) =>
      t.rows.some((row) => row[0] === "Total")
    );
    assert.ok(example);
    const total = example.rows.find((row) => row[0] === "Total");
    assert.deepEqual(total.slice(1), ["115", "48", "67"]);
  }

  const featuredPath = join(root, "public", fourth.image.src);
  const ogPath = join(root, "public", fourth.image.ogSrc);
  assert.ok(existsSync(featuredPath));
  assert.ok(existsSync(ogPath));
  assert.ok(statSync(featuredPath).size < 200_000);

  const esPricing = fourth.locales.es.body.find(
    (b) =>
      b.type === "table" &&
      b.rows.some((row) => /800\.000/.test(row.join(" ")))
  );
  assert.ok(esPricing);
  assert.ok(esPricing.rows.some((row) => /1\.500\.000/.test(row.join(" "))));

  const enPricing = fourth.locales.en.body.find(
    (b) =>
      b.type === "table" &&
      b.rows.some((row) => /COP 800,000/.test(row.join(" ")))
  );
  assert.ok(enPricing);
  assert.ok(enPricing.rows.some((row) => /COP 1,500,000/.test(row.join(" "))));
});

test("inventory efficiency calculator default COP and USD cases", () => {
  const cop = calculateInventoryEfficiency({
    weeklyHours: INVENTORY_CALCULATOR_DEFAULTS.weeklyHours,
    reductionPercentage: INVENTORY_CALCULATOR_DEFAULTS.reductionPercentage,
    hourlyLaborCost: INVENTORY_CALCULATOR_DEFAULTS.hourlyLaborCostCop,
    currency: "COP",
  });
  assert.equal(cop.weeklyHoursRecovered, 4.8);
  assert.equal(cop.weeklyHoursAfterAutomation, 3.2);
  assert.equal(cop.monthlyHoursRecovered, 20.8);
  assert.equal(cop.annualHoursRecovered, 249.6);
  assert.equal(cop.monthlyEconomicValue, 312_000);
  assert.equal(cop.annualEconomicValue, 3_744_000);

  const usd = calculateInventoryEfficiency({
    weeklyHours: 8,
    reductionPercentage: 60,
    hourlyLaborCost: INVENTORY_CALCULATOR_DEFAULTS.hourlyLaborCostUsd,
    currency: "USD",
  });
  assert.equal(usd.monthlyHoursRecovered, 20.8);
  assert.equal(usd.annualHoursRecovered, 249.6);
  assert.equal(usd.monthlyEconomicValue, 416);
  assert.equal(usd.annualEconomicValue, 4_992);

  const zero = calculateInventoryEfficiency({
    weeklyHours: 8,
    reductionPercentage: 60,
    hourlyLaborCost: 0,
    currency: "COP",
  });
  assert.equal(zero.monthlyEconomicValue, 0);
  assert.equal(zero.annualEconomicValue, 0);

  const sanitized = sanitizeInventoryCalculatorInput({
    weeklyHours: -5,
    reductionPercentage: Number.NaN,
    hourlyLaborCost: -10,
    currency: "USD",
  });
  assert.equal(sanitized.weeklyHours, 1);
  assert.equal(sanitized.reductionPercentage, 10);
  assert.equal(sanitized.hourlyLaborCost, 0);
  assert.equal(sanitized.currency, "USD");
});

/* ---------------------------------------------------------- article 005 */

const fifth = articles.find(
  (a) => a.id === "how-to-get-your-business-on-google-and-google-maps"
);

test("fifth article: metadata, category, assessment, FAQ, tables and figures", () => {
  assert.ok(fifth);
  assert.equal(fifth.status, "published");
  assert.equal(fifth.featured, false);
  assert.equal(fifth.category, "digitalMarketing");
  assert.equal(fifth.author, "corevia");
  assert.equal(fifth.publishedAt, "2026-12-04");
  assert.equal(fifth.faqSchema, false);
  assert.deepEqual(fifth.related, [
    "website-cost-colombia-2026",
    "inventory-management-software-small-businesses",
  ]);
  assert.equal(fifth.locales.es.slug, "como-aparecer-en-google-y-google-maps");
  assert.equal(
    fifth.locales.en.slug,
    "how-to-get-your-business-on-google-and-google-maps"
  );
  assert.equal(getFeaturedArticle()?.id, "website-cost-colombia-2026");
  assert.equal(
    messages.en.Insights.categories.digitalMarketing,
    "Digital Marketing & SEO"
  );
  assert.equal(
    messages.es.Insights.categories.digitalMarketing,
    "Marketing Digital y SEO"
  );

  for (const locale of ["es", "en"]) {
    const c = fifth.locales[locale];
    assert.equal(c.faq.length, 10);
    assert.ok(c.body.some((b) => b.type === "digitalVisibilityAssessment"));
    assert.ok(c.body.some((b) => b.type === "visibilityPricing"));
    assert.ok(c.closingBody && c.closingBody.some((b) => b.type === "h2"));
    assert.ok(c.imageDisclosure && /Google/i.test(c.imageDisclosure));
    assert.ok(c.cta?.button);

    const h2 = c.body.filter((b) => b.type === "h2");
    assert.equal(h2.length, 10);
    assert.equal(c.closingBody.filter((b) => b.type === "h2").length, 1);

    const figures = c.body.filter((b) => b.type === "figure");
    assert.equal(figures.length, 3);
    for (const figure of figures) {
      const path = join(root, "public", figure.src);
      assert.ok(existsSync(path), `missing figure ${figure.src}`);
      assert.ok(statSync(path).size < 250_000);
    }

    const tables = c.body.filter((b) => b.type === "table");
    assert.equal(tables.length, 4);
  }

  const featuredPath = join(root, "public", fifth.image.src);
  const ogPath = join(root, "public", fifth.image.ogSrc);
  assert.ok(existsSync(featuredPath));
  assert.ok(existsSync(ogPath));

  const esReviews = fifth.locales.es.body
    .filter((b) => b.type === "ul")
    .flatMap((b) => b.items)
    .join("\n");
  assert.match(esReviews, /reseñas auténticas/i);
  assert.doesNotMatch(esReviews, /clientes satisfechos/i);

  const enReviews = fifth.locales.en.body
    .filter((b) => b.type === "ul")
    .flatMap((b) => b.items)
    .join("\n");
  assert.match(enReviews, /authentic reviews/i);
  assert.match(enReviews, /without offering incentives/i);
  assert.match(
    enReviews,
    /without offering incentives or selectively requesting only positive feedback/i
  );
});

test("digital visibility assessment scoring, eligibility and dependencies", () => {
  const zero = scoreDigitalVisibility({
    eligibility: "inPerson",
    answers: {},
  });
  assert.equal(zero.applicableCount, 10);
  assert.equal(zero.completedCount, 0);
  assert.equal(zero.scorePercent, 0);
  assert.equal(zero.band, "initial");

  const half = scoreDigitalVisibility({
    eligibility: "inPerson",
    answers: {
      hasProfile: true,
      profileVerified: true,
      profileUpdated: true,
      profilePhotos: true,
      profileReviews: true,
    },
  });
  assert.equal(half.completedCount, 5);
  assert.equal(half.scorePercent, 50);
  assert.equal(half.band, "developing");

  const full = scoreDigitalVisibility({
    eligibility: "inPerson",
    answers: Object.fromEntries(
      [
        "hasProfile",
        "profileVerified",
        "profileUpdated",
        "profilePhotos",
        "profileReviews",
        "hasWebsite",
        "websiteMobile",
        "websiteSeo",
        "easyContact",
        "tracksPresence",
      ].map((id) => [id, true])
    ),
  });
  assert.equal(full.scorePercent, 100);
  assert.equal(full.band, "consolidated");
  assert.ok(full.recommendations.includes("keepImproving"));

  const onlineThree = scoreDigitalVisibility({
    eligibility: "onlineOnly",
    answers: {
      hasWebsite: true,
      websiteMobile: true,
      websiteSeo: true,
      hasProfile: true,
    },
  });
  assert.equal(onlineThree.applicableCount, 5);
  assert.equal(onlineThree.completedCount, 3);
  assert.equal(onlineThree.scorePercent, 60);
  assert.ok(!onlineThree.applicableIds.includes("hasProfile"));

  const onlineFull = scoreDigitalVisibility({
    eligibility: "onlineOnly",
    answers: {
      hasWebsite: true,
      websiteMobile: true,
      websiteSeo: true,
      easyContact: true,
      tracksPresence: true,
    },
  });
  assert.equal(onlineFull.scorePercent, 100);

  const unsure = scoreDigitalVisibility({
    eligibility: "unsure",
    answers: { hasWebsite: true },
  });
  assert.equal(unsure.applicableCount, 5);
  assert.ok(unsure.recommendations.includes("checkEligibility"));

  const sanitized = sanitizeVisibilityAnswers({
    hasProfile: false,
    profileVerified: true,
    hasWebsite: false,
    websiteSeo: true,
  });
  assert.equal(sanitized.profileVerified, undefined);
  assert.equal(sanitized.websiteSeo, undefined);

  const dependent = scoreDigitalVisibility({
    eligibility: "inPerson",
    answers: { profileVerified: true, websiteMobile: true },
  });
  assert.equal(dependent.completedCount, 0);
  assert.ok(dependent.disabledIds.includes("profileVerified"));
  assert.ok(dependent.disabledIds.includes("websiteMobile"));
});

test("december 2026 visibility promo expiration helper", () => {
  assert.equal(
    isPromoActive(DECEMBER_2026_VISIBILITY_PROMO.endsAtIso, new Date("2026-12-14T23:00:00-05:00")),
    true
  );
  assert.equal(
    isPromoActive(DECEMBER_2026_VISIBILITY_PROMO.endsAtIso, new Date("2026-12-15T00:00:00-05:00")),
    false
  );
  assert.equal(
    DECEMBER_2026_VISIBILITY_PROMO.amountsCop.businessProfileSetup,
    100_000
  );
  assert.equal(DECEMBER_2026_VISIBILITY_PROMO.amountsCop.landingPage, 199_000);
  assert.equal(
    DECEMBER_2026_VISIBILITY_PROMO.amountsCop.professionalWebsite,
    399_000
  );
  assert.equal(DECEMBER_2026_VISIBILITY_PROMO.amountsCop.premiumWebsite, 699_000);
  // Current clock during Dec 4 2026 should still be active.
  assert.equal(isDecember2026VisibilityPromoActive(new Date("2026-12-04T15:00:00-05:00")), true);
});

/* ---------------------------------------------------------- article 006 */

const sixth = articles.find(
  (a) => a.id === "landing-page-vs-professional-website"
);

test("sixth article: metadata, category, figures, tables, FAQ and links", () => {
  assert.ok(sixth);
  assert.equal(sixth.status, "published");
  assert.equal(sixth.featured, false);
  assert.equal(sixth.category, "webDevelopment");
  assert.equal(sixth.author, "corevia");
  assert.equal(sixth.publishedAt, "2026-12-09");
  assert.equal(sixth.faqSchema, false);
  assert.deepEqual(sixth.related, [
    "website-cost-colombia-2026",
    "how-to-get-your-business-on-google-and-google-maps",
  ]);
  assert.equal(sixth.locales.es.slug, "landing-page-vs-pagina-web-profesional");
  assert.equal(sixth.locales.en.slug, "landing-page-vs-professional-website");
  assert.equal(getFeaturedArticle()?.id, "website-cost-colombia-2026");

  for (const locale of ["es", "en"]) {
    const c = sixth.locales[locale];
    assert.equal(c.faq.length, 8);
    assert.ok(c.imageDisclosure && /ilustrativ|Illustrative|IA|AI/i.test(c.imageDisclosure));
    assert.ok(c.cta?.button);
    assert.ok(c.seoTitle.length <= 60);
    assert.ok(c.metaDescription.length >= 90 && c.metaDescription.length <= 160);

    const h2 = c.body.filter((b) => b.type === "h2");
    assert.equal(h2.length, 12);
    assert.equal(c.closingBody.filter((b) => b.type === "h2").length, 1);

    const figures = c.body.filter((b) => b.type === "figure");
    assert.equal(figures.length, 2);
    for (const figure of figures) {
      const path = join(root, "public", figure.src);
      assert.ok(existsSync(path), `missing figure ${figure.src}`);
      assert.ok(statSync(path).size < 300_000);
    }

    const tables = c.body.filter((b) => b.type === "table");
    assert.equal(tables.length, 2);
  }

  const featuredPath = join(root, "public", sixth.image.src);
  const ogPath = join(root, "public", sixth.image.ogSrc);
  assert.ok(existsSync(featuredPath));
  assert.ok(existsSync(ogPath));
  assert.ok(statSync(featuredPath).size < 300_000);

  const esText = sixth.locales.es.body
    .filter((b) => b.type === "p")
    .map((b) => b.text)
    .join("\n");
  assert.match(esText, /Crèmebrûlée/);
  assert.match(esText, /Diana Conto Coach/);
  assert.match(esText, /cuanto-cuesta-una-pagina-web-en-colombia-2026/);
  assert.match(esText, /como-aparecer-en-google-y-google-maps/);
  assert.match(esText, /services#websites/);
  assert.doesNotMatch(esText, /\$199\.?000|199\.000|promo/i);

  const enText = sixth.locales.en.body
    .filter((b) => b.type === "p")
    .map((b) => b.text)
    .join("\n");
  assert.match(enText, /Crèmebrûlée/);
  assert.match(enText, /Diana Conto Coach/);
  assert.match(enText, /how-much-does-a-website-cost-in-colombia-2026/);
  assert.match(enText, /how-to-get-your-business-on-google-and-google-maps/);
  assert.match(enText, /services#websites/);
  assert.doesNotMatch(enText, /promotional pricing|December promo/i);
});

test("sixth article remains published in webDevelopment with Article 007 newer", () => {
  const published = getPublishedArticles();
  assert.ok(published.some((a) => a.id === "landing-page-vs-professional-website"));
  assert.ok(published.length >= 6);
  assert.equal(published[0].id, "pos-systems-for-small-businesses");
});

/* ---------------------------------------------------------- article 007 */

const seventh = articles.find((a) => a.id === "pos-systems-for-small-businesses");

test("seventh article: POS metadata, components, figures, tables and FAQ", () => {
  assert.ok(seventh);
  assert.equal(seventh.status, "published");
  assert.equal(seventh.featured, false);
  assert.equal(seventh.category, "businessSoftware");
  assert.equal(seventh.author, "corevia");
  assert.equal(seventh.publishedAt, "2026-12-09");
  assert.equal(seventh.faqSchema, false);
  assert.equal(seventh.locales.es.slug, "sistemas-pos-para-pequenos-negocios");
  assert.equal(seventh.locales.en.slug, "pos-systems-for-small-businesses");
  assert.equal(getFeaturedArticle()?.id, "website-cost-colombia-2026");
  assert.equal(
    messages.es.Insights.categories.businessSoftware,
    "Desarrollo de Software a Medida"
  );
  assert.equal(
    messages.en.Insights.categories.businessSoftware,
    "Custom Software Development"
  );

  for (const locale of ["es", "en"]) {
    const c = seventh.locales[locale];
    assert.equal(c.faq.length, 12);
    assert.ok(c.imageDisclosure);
    assert.ok(c.cta?.button);
    assert.ok(c.seoTitle.length <= 60);
    assert.ok(c.metaDescription.length >= 90 && c.metaDescription.length <= 160);

    const h2 = c.body.filter((b) => b.type === "h2");
    assert.equal(h2.length, 15);
    assert.equal(c.closingBody.filter((b) => b.type === "h2").length, 1);
    assert.ok(c.body.some((b) => b.type === "posWorkflow"));
    assert.ok(c.body.some((b) => b.type === "posGrowthLevels"));

    const figures = c.body.filter((b) => b.type === "figure");
    assert.equal(figures.length, 2);
    for (const figure of figures) {
      const path = join(root, "public", figure.src);
      assert.ok(existsSync(path), `missing figure ${figure.src}`);
      assert.ok(statSync(path).size < 300_000);
    }

    const tables = c.body.filter((b) => b.type === "table");
    assert.equal(tables.length, 3);

    const growth = c.body.find((b) => b.type === "posGrowthLevels");
    assert.equal(growth.levels.length, 3);
    const growthText = JSON.stringify(growth);
    assert.doesNotMatch(growthText, /\$|COP|USD|precio|price/i);
  }

  const featuredPath = join(root, "public", seventh.image.src);
  const ogPath = join(root, "public", seventh.image.ogSrc);
  assert.ok(existsSync(featuredPath));
  assert.ok(existsSync(ogPath));

  const esBlob = JSON.stringify(seventh.locales.es.body);
  assert.match(esBlob, /Gestionar un negocio implica/);
  assert.match(esBlob, /dian\.gov\.co/);
  assert.match(esBlob, /siigo\.com/);
  assert.match(esBlob, /software-inventarios-pequenas-empresas/);
  assert.match(esBlob, /excel-vs-software-a-la-medida/);
  assert.match(esBlob, /landing-page-vs-pagina-web-profesional/);
  assert.doesNotMatch(esBlob, /\$299|199\.000|399\.000|promo/i);

  const enBlob = JSON.stringify(seventh.locales.en.body);
  assert.match(enBlob, /Running a business involves/);
  assert.match(enBlob, /dian\.gov\.co/);
  assert.match(enBlob, /inventory-management-software-small-businesses/);
  assert.match(enBlob, /excel-vs-custom-software/);
  assert.match(enBlob, /landing-page-vs-professional-website/);
});

test("seventh article is newest published card", () => {
  const published = getPublishedArticles();
  assert.equal(published[0].id, "pos-systems-for-small-businesses");
  assert.equal(published.length, 7);
  assert.ok(published.some((a) => a.id === "landing-page-vs-professional-website"));
});
