# CoreVia Software — SEO Monitoring

Living reference for technical SEO, Search Console, and Google Business Profile alignment.

**Official production domain:** https://corevia-software.com  
**Organization entity `@id`:** https://corevia-software.com/#organization  
**Website entity `@id`:** https://corevia-software.com/#website

## Initial Google Search Console baseline

Observed manually on **3 December 2026** (approx. three-month window; visible activity 29 Nov–1 Dec 2026):

| Metric | Value |
| --- | ---: |
| Total clicks | 1 |
| Total impressions | 27 |
| Average CTR | 3.7% |
| Average position | 23.7 |

Visible queries (not statistically meaningful yet):

- `core via` — 10 impressions, avg. position 25.3  
- `corevia technologies` — 1 impression, avg. position 48.0  

Primary branded objective: **CoreVia Software** (also CoreVia, CoreVia Software Medellín, CoreVia Software Colombia).

Treat this as a historical baseline only. Do not treat short windows as ranking proof.

## Important public URLs

### Spanish

- https://corevia-software.com/es  
- https://corevia-software.com/es/services  
- https://corevia-software.com/es/work  
- https://corevia-software.com/es/about  
- https://corevia-software.com/es/contact  
- https://corevia-software.com/es/book-consultation  
- https://corevia-software.com/es/recursos  
- Article example: discover live slugs from the sitemap (`/es/recursos/…`)

### English

- https://corevia-software.com/en  
- https://corevia-software.com/en/services  
- https://corevia-software.com/en/work  
- https://corevia-software.com/en/about  
- https://corevia-software.com/en/contact  
- https://corevia-software.com/en/book-consultation  
- https://corevia-software.com/en/insights  
- Article example: discover live slugs from the sitemap (`/en/insights/…`)

### Crawl control

- Sitemap: https://corevia-software.com/sitemap.xml  
- Robots: https://corevia-software.com/robots.txt  

Validate locally or against production:

```bash
npm run validate:seo -- --base https://corevia-software.com --site https://corevia-software.com
```

## Structured data architecture

| Type | Where |
| --- | --- |
| `Organization` + `WebSite` | Every page JSON-LD graph (`#organization`, `#website`) |
| `WebPage` / `AboutPage` / `ContactPage` / `CollectionPage` | Page-level |
| `BreadcrumbList` | Non-home pages |
| `Service` (×6) | `/services` only |
| `BlogPosting` (+ FAQ when visible) | Published Insights / Recursos articles |

No invented street address, reviews, aggregate ratings, or self-serving star markup.

## Priority search topics (candidates, not verified volumes)

**Brand:** CoreVia Software, CoreVia, CoreVia Software Medellín  

**Services (ES):** desarrollo de software a la medida; diseño de páginas web profesionales; automatización de procesos; inteligencia artificial para empresas; plataformas empresariales e integraciones  

**Services (EN):** custom software development; professional website design; business process automation; AI solutions for businesses; enterprise platforms and integrations  

**Local (Medellín + nearby):** Envigado, Sabaneta, Bello, Itagüí, La Estrella, Rionegro — local in-person coverage; remote service also covers Colombia and the United States.

## Google Business Profile tracking

Recommended destinations:

| Purpose | URL |
| --- | --- |
| Profile website | https://corevia-software.com/es |
| Appointment / booking | https://corevia-software.com/es/book-consultation |

Optional UTM variants (canonicals ignore query params; do not create duplicate sitemap entries):

- Website: `https://corevia-software.com/es?utm_source=google&utm_medium=organic&utm_campaign=gbp&utm_content=website`  
- Booking: `https://corevia-software.com/es/book-consultation?utm_source=google&utm_medium=organic&utm_campaign=gbp&utm_content=book-consultation`

## Manual indexing checklist

After meaningful SEO deploys:

1. Confirm production deploy SHA matches `origin/main`.  
2. Re-fetch sitemap.xml and robots.txt.  
3. In Google Search Console → URL Inspection, inspect priority URLs (homepages, services, book-consultation, top Insights articles).  
4. Request indexing only for URLs that changed materially and are ready for discovery.  
5. Submit / re-submit the sitemap if the URL set changed.  

Do not claim a URL is indexed until Search Console shows coverage evidence.

## Weekly monitoring

- [ ] Impressions / clicks / CTR / average position (branded vs non-branded)  
- [ ] Coverage / indexing anomalies  
- [ ] Soft 404 or unexpected noindex  
- [ ] Book-consultation and contact form availability  
- [ ] GBP website / direction / call / booking interactions (when available)

## Monthly monitoring

- [ ] Organic landing pages by country and device  
- [ ] Branded query movement for “CoreVia Software”  
- [ ] Top service / Insights pages  
- [ ] Consultation bookings attributed to organic / GBP (analytics, not fabricated)  
- [ ] Run `npm run validate:seo` against production  
- [ ] Review Core Web Vitals field data if available in Search Console  

## Known limitations

- Early Search Console data is sparse; avoid over-interpreting.  
- Laboratory Lighthouse scores are not field Core Web Vitals.  
- No GA4 property is assumed in this document unless separately authorized and configured.  
- Meta Pixel Lead / Schedule events remain the production conversion signals; do not duplicate pixels.  
- Do not create city doorway pages or invent a US office address.

## Recommended future SEO initiatives

1. Publish additional bilingual educational articles (custom software cost, automation, CRM need, digital catalogs) after editorial approval.  
2. Expand service-cluster landing content only when unique value exists (avoid thin duplicates).  
3. Build verified citation / directory consistency for Medellín (NAP without private residential address).  
4. Connect Search Console insights to inquiry quality (not vanity rankings).  
5. Improve case-study metadata where titles exceed ~70 characters, without rewriting approved body copy.
