# Phase 6H recommendation — Mobile LCP / cinematic performance

**Status:** Primary mobile bypass **implemented** (see `COREVIA_SOFTWARE_PHASE6H_RESULTS.md`). Remaining optional tuning (poster recompress, desktop bitrate) still needs separate approval.

## Problem statement

Lab Lighthouse (mobile) on `/en`: Performance ~72, LCP ~7.3 s, FCP ~1.2 s, CLS 0, TBT ~210 ms. Desktop LCP ~1.7 s / Perf ~93.

Static Sharp delivery is healthy: production home uses `/images/optimized/*` with **0** `/_next/image` in tested navigation. Mobile LCP is therefore **not** primarily an image-optimizer or portfolio-WebP issue.

## Likely primary cause

Homepage **cinematic intro** on cold first visit:

| Asset | Approx bytes | Preload |
|---|---:|---|
| `public/cinematic/es/intro-mobile.mp4` | 4,894,423 | `as=video` · `max-width: 767px` |
| `public/cinematic/es/intro-mobile-poster.jpg` | 175,507 | `as=image` · `fetchPriority=high` |
| `public/cinematic/en/intro.mp4` | 8,673,082 | desktop video preload |
| `public/cinematic/en/intro-poster.jpg` | 102,019 | desktop poster |

Concurrent high-priority preloads also include nav logos and Summit flagship cover. Full-viewport cinematic overlay + large mobile MP4 under Lab throttling explains multi-second LCP. After first session (`corevia_intro_seen_v1`), intro may skip — Lab/cold users still pay the cost.

## Recommended work (authorized Phase 6H only)

1. Measure LCP element with cinematic session cleared vs skipped; separate cinematic LCP from post-intro homepage LCP.
2. Re-encode mobile poster (and optionally desktop) to smaller WebP/AVIF **without** visual regression; keep JPG fallback if needed.
3. Evaluate mobile MP4 resolution/bitrate (preserve look/length/autoplay policy).
4. Review preload contention: ensure intro LCP media wins; defer non-critical image preloads until after intro complete or first paint.
5. Confirm font preload cost vs cinematic; do not remove required brand fonts casually.
6. Optional: document a “static delivery regression” Lighthouse path that skips cinematic for CI comparisons.

## Out of scope unless separately approved

- Changing crossfade timing, playback rate, or scroll scrub behavior for aesthetic reasons alone.
- Deleting cinematic assets.
- Global Next.js image optimizer disable.
- REVIEW asset Drive migration.
