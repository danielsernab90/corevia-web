/**
 * Resource Center ("Insights" / "Recursos") content model.
 *
 * Articles are typed TypeScript modules in `content/insights/`. A new article is
 * published by adding one file there, registering it in `content/insights/index.ts`
 * and dropping its image into `public/images/insights/<id>/` — no layout code changes.
 * See docs/insights/PUBLISHING_ARTICLES.md.
 *
 * This module is dependency-free so it can be imported from tests and scripts.
 */

export const INSIGHT_LOCALES = ["en", "es"] as const;
export type InsightLocale = (typeof INSIGHT_LOCALES)[number];

/** Stable, locale-independent category ids. Labels live in messages (`Insights.categories.*`). */
export const INSIGHT_CATEGORY_IDS = [
  "webDevelopment",
  "artificialIntelligence",
  "businessAutomation",
  "businessSoftware",
  "digitalMarketing",
] as const;
export type InsightCategoryId = (typeof INSIGHT_CATEGORY_IDS)[number];

export type InsightAuthorId = "corevia";

export type InsightStatus = "draft" | "published";

/**
 * Body blocks. Text fields support a tiny inline syntax (see `inline.ts`):
 * `**bold**`, `*italic*` and `[label](/internal-path)` / `[label](https://…)`.
 */
export type InsightBlock =
  | { type: "h2"; id: string; text: string }
  | { type: "h3"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | {
      type: "callout";
      /** `price` is reserved for CoreVia's own pricing statement. */
      variant: "note" | "price";
      title?: string;
      paragraphs: string[];
    }
  | {
      type: "table";
      caption: string;
      columns: string[];
      /** First cell of every row is rendered as the row header. */
      rows: string[][];
    }
  | {
      type: "figure";
      /** Public path of an optimized WebP (or JPEG) supporting image. */
      src: string;
      width: number;
      height: number;
      /** Localized meaningful alt text for this placement. */
      alt: string;
      /** Prefer lazy-loading (default true). Featured hero is separate. */
      priority?: boolean;
    }
  | {
      /** Interactive automation time-savings calculator (client island). */
      type: "calculator";
    }
  | {
      /** Interactive inventory efficiency calculator (client island). */
      type: "inventoryCalculator";
    }
  | {
      /** Interactive Excel → custom-software readiness assessment (client island). */
      type: "assessment";
    }
  | {
      /** Interactive Google / local-visibility self-assessment (client island). */
      type: "digitalVisibilityAssessment";
    }
  | {
      /** Dec 2026 promotional pricing table with maintainable expiration. */
      type: "visibilityPricing";
    }
  | {
      /** Responsive POS connectivity workflow diagram (no chart library). */
      type: "posWorkflow";
      customerLabel: string;
      systemLabel: string;
      modules: [string, string, string, string];
      caption: string;
    }
  | {
      /** Illustrative POS implementation levels (not commercial packages). */
      type: "posGrowthLevels";
      heading: string;
      disclaimer: string;
      levels: {
        title: string;
        audience: string;
        features: string[];
      }[];
    };

export type InsightFaq = { question: string; answer: string };

export type InsightArticleCta = {
  title: string;
  /** Optional accent line rendered after the title (e.g. a second clause). */
  accent?: string;
  description: string;
  button: string;
  /** Optional secondary CTA (e.g. portfolio). Defaults to /work when set. */
  secondaryButton?: string;
  secondaryHref?: string;
};

export type InsightArticleLocale = {
  /** URL slug (lowercase ASCII, hyphen-separated). Unique per language. */
  slug: string;
  title: string;
  excerpt: string;
  /** <title> without the site suffix (the layout appends “| CoreVia”). */
  seoTitle: string;
  metaDescription: string;
  /** Optional Open Graph overrides; default to seoTitle / metaDescription. */
  ogTitle?: string;
  ogDescription?: string;
  /** Meaningful, localized description of the featured image. */
  imageAlt: string;
  /** Optional discreet disclosure under the featured image (e.g. AI editorial). */
  imageDisclosure?: string;
  body: InsightBlock[];
  /**
   * Optional blocks rendered after the FAQ and before the share/CTA band
   * (e.g. a numbered closing section that should follow the FAQ).
   */
  closingBody?: InsightBlock[];
  faq?: InsightFaq[];
  /** Optional FAQ section heading (defaults to Insights.article.faq). */
  faqTitle?: string;
  /** Optional end-of-article CTA copy (defaults to Insights.cta.article*). */
  cta?: InsightArticleCta;
};

export type InsightImage = {
  /** Public path of the optimized (WebP) featured image. */
  src: string;
  width: number;
  height: number;
  /** Public path of a widely supported (JPEG/PNG) Open Graph image. */
  ogSrc: string;
  ogWidth: number;
  ogHeight: number;
  ogType: "image/jpeg" | "image/png";
};

export type InsightArticle = {
  /** Unique, stable id (also the image folder name). Never reused. */
  id: string;
  /** Drafts never render, never appear in the sitemap and are never indexable. */
  status: InsightStatus;
  featured: boolean;
  category: InsightCategoryId;
  author: InsightAuthorId;
  /** ISO calendar date (YYYY-MM-DD) — the real publication date. */
  publishedAt: string;
  /** ISO calendar date (YYYY-MM-DD) — last substantive edit. */
  updatedAt: string;
  /** Optional override; otherwise derived from the text of the body. */
  readingMinutes?: Partial<Record<InsightLocale, number>>;
  image: InsightImage;
  /** Ids of related articles (only published ones are ever shown). */
  related?: string[];
  /** Emit FAQPage structured data for the visible FAQ (default true). */
  faqSchema?: boolean;
  locales: Record<InsightLocale, InsightArticleLocale>;
};

export const INSIGHT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
