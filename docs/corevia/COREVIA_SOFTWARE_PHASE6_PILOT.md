# CoreVia Software — Phase 6B controlled pilot

Selected assets (≤5) for integrity + static-delivery measurement. Strategies confirmed against live files and `image-manifest.json`.

| # | Asset | Strategy | Rationale |
|---|---|---|---|
| 1 | `public/images/portfolio/cgs-operations-hub/cgs-operations-project-management.webp` | **DIRECT** | Lean WebP (~51 KB); no recompress |
| 2 | `public/images/portfolio/ath-fitness/ath-fitness-homepage-hero.jpg` | **DIRECT** | JPG under 280 KB (~98 KB); card/cover |
| 3 | `public/images/insights/website-cost-colombia-2026/featured.webp` | **DIRECT** | Insights featured WebP (~76 KB) |
| 4 | `public/images/portfolio/summit-and-stone/image-3.00.30.jpg` | **GENERATE** | Cover/thumb + lightbox needs; variants `@720`/`@1280` |
| 5 | `public/logos/corevia-nav-logo-light.png` | **GENERATE** | Branding mark with alpha; small DPR widths `@111`/`@222` (materially different from screenshots) |

**Note:** `hero-devices.png` remains a GENERATE job in the pipeline for legacy `HeroVisual`, but the current homepage uses `HomeExperience` (not that hero). Pilot #5 therefore uses the live nav logo path observed in production HTML.

Open Graph / cinematic posters remain **PRESERVE** (out of pilot mutation). Original masters remain untouched in-repo.
