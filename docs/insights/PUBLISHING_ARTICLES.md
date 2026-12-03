# Resource Center — publishing bilingual articles

The Resource Center lives at **`/en/insights`** (English) and **`/es/recursos`** (Spanish).
Articles are typed TypeScript modules, so a new article needs **no layout or routing change**:
the index cards, filters, article page, table of contents, FAQ, related links, structured data,
canonical/hreflang tags and sitemap entries are all generated from the article data.

| Piece | Location |
|---|---|
| Article content (one file per article) | `content/insights/<id>.ts` |
| Article list (registration) | `content/insights/index.ts` |
| Featured image + Open Graph image | `public/images/insights/<id>/` |
| Types, categories, routes, registry | `lib/insights/*` |
| UI | `components/insights/*` |
| UI strings (hero, filters, labels, categories) | `messages/en.json`, `messages/es.json` → `Insights` |
| Route files | `app/[locale]/insights/**`, `app/[locale]/recursos/**` (thin wrappers — do not edit per article) |
| Integrity tests | `tests/insights.test.mjs` |

## Publish a new article — checklist

1. **Choose the id** — lowercase kebab-case, never reused (e.g. `excel-vs-custom-software`).
   It is also the image folder name.
2. **Prepare the image** (one per article, shared by both languages):
   * Photograph/illustration, ideally ≥ 1200 px wide, 16:9.
   * `featured.webp` (WebP, quality ≈ 82–86, < 150 KB) and `og.jpg` (JPEG, ≈ 1200×630 or the same
     16:9 image, < 250 KB — social crawlers handle JPEG/PNG more reliably than WebP).
   * Put both in `public/images/insights/<id>/`. Prefer the CoreVia Sharp workflow in
     `docs/IMAGE_OPTIMIZATION.md` (`npm run images:optimize`) and register the featured/inline
     WebP as `direct` jobs; keep `og.jpg` as `preserve`. One-off conversion if needed:
     ```bash
     node -e "const s=require('sharp');(async()=>{await s('source.jpg').webp({quality:84,effort:6}).toFile('featured.webp');await s('source.jpg').jpeg({quality:84,mozjpeg:true}).toFile('og.jpg')})()"
     ```
   * Record the real pixel sizes in `image.width/height` and `image.ogWidth/ogHeight`.
   * Write **localized alt text** (`imageAlt`, 30–160 chars) that describes what the image shows.
     No keyword stuffing; do not repeat the title.
   * Article UI uses `SiteImage` so lean WebP is served statically (no `/_next/image`).
3. **Create `content/insights/<id>.ts`** — copy `website-cost-colombia-2026.ts` and edit. Required:
   * `id`, `status` (`"draft"` while writing), `featured`, `category`, `author`,
     `publishedAt` / `updatedAt` (real `YYYY-MM-DD` dates), `image`.
   * For **both** `es` and `en`: `slug` (unique across *both* languages, lowercase ASCII),
     `title`, `excerpt`, `seoTitle` (≤ 60 chars, no “| CoreVia” — the layout adds it),
     `metaDescription` (90–160 chars), `imageAlt`, `body`, and `faq` (≥ 3 Q&As).
   * Optional: `ogTitle`/`ogDescription`, `readingMinutes` (otherwise computed from the text),
     `related` (ids of other articles), `faqSchema: false` to skip FAQPage markup.
4. **Body blocks**: `h2` (needs a unique kebab-case `id`; feeds the table of contents), `h3`, `p`,
   `ul`, `ol`, `callout` (`note` or `price`), `table` (first column becomes the row header).
   Inline text supports only `**bold**`, `*italic*`, `[label](/internal-path)` and
   `[label](https://external)`. Internal links need no locale prefix (`/services`, `/work/summit`,
   `/book-consultation`) — the visitor's language is kept automatically.
5. **Register it** in `content/insights/index.ts` (import + add to `articles`).
6. **Categories** — the four ids (`webDevelopment`, `artificialIntelligence`, `businessAutomation`,
   `businessSoftware`) are already translated (`Insights.categories.*`). A filter pill appears
   automatically once a category has at least one *published* article; empty categories are hidden.
   To add a new category: add its id to `INSIGHT_CATEGORY_IDS` (`lib/insights/types.ts`), a label in
   both message files and an icon in `components/insights/insights-browser.tsx`.
7. **Publish** — switch `status` to `"published"`. Then run:
   ```bash
   npm test && npm run typecheck && npm run lint
   NEXT_PUBLIC_GTM_ID=GTM-W2454D4V npm run build && npm run start:local &
   node scripts/validate-seo.mjs --base http://127.0.0.1:3002 --gtm GTM-W2454D4V
   ```
   Commit and push to `main`; Vercel deploys production. The article then appears on the index
   (as the newest card, or in the featured slot when `featured: true`), in `sitemap.xml` with its
   real `<lastmod>`, and with its own canonical, hreflang pair, Open Graph and BlogPosting /
   BreadcrumbList / FAQPage structured data.

### Rules the tests enforce
* Drafts never render, never get a static page, never appear in the sitemap, cards or related links.
* Both languages exist, slugs are unique and URL-safe, H2 ids are unique, the image files exist.
* No `%` statistics and no prices other than CoreVia's approved starting price in the first article —
  **do not publish invented market averages**. Pricing statements must come from approved copy.
* Only one article should be `featured: true` at a time (the newest featured one is shown).

### Planned (not written — do not add placeholders)
* 10 Business Processes You Can Automate
* Excel vs. Custom Software: When Is It Time to Upgrade?

### URLs and language switching
* English: `/en/insights` and `/en/insights/<en-slug>`; Spanish: `/es/recursos` and `/es/recursos/<es-slug>`.
* `/es/insights` → 308 → `/es/recursos`, `/en/recursos` → 308 → `/en/insights`; an article slug used under
  the wrong language redirects (308) to its canonical URL; unknown or draft slugs return 404.
* The language switcher reads the page's own `<link rel="alternate" hreflang>` tags, so it lands on the
  matching article in the other language automatically.

### Analytics
Resource Center pages get the existing consent-aware GTM/Meta PageView automatically (route change).
The consultation CTA is a plain link to `/book-consultation`, which the global click tracker already
reports as a consultation CTA. Share controls are `<button>`s on purpose: links to `facebook.com` or
`wa.me` would be misclassified as social/WhatsApp-contact clicks. No article-specific events exist.
