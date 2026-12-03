# CoreVia Software — Phase 6F / 6G results

**Status:** Complete (validation + permanent project rule).  
**No REVIEW migration. No cinematic code changes. No historical deployment deletion.**

## Architecture verification (reuse of 6A–6E)

| Item | Verified |
|---|---|
| Sharp jobs | 151 (`generate` 121 · `direct` 23 · `preserve` 7) |
| Manifest outputs | 274 total; **244** under `public/images/optimized/*.webp` |
| External masters (Sharp offline) | 22 GENERATE jobs in `image-external-masters.json` |
| Drive backups | 26 entries (22 Sharp + 4 brand archives) |
| 6D permanent deletes | 7 files / 713,209 B |
| Output SHA-256 + same-size corruption | Implemented + self-test OK |
| Incremental optimize | `processed=0 skipped=151` ×2 |
| Portfolio | 12 projects · 97 screenshots · 12 demos |
| Static delivery | Production HTML `/images/optimized/*`; **0** `/_next/image` on home |

## Reconciled storage (exact bytes)

Definitions:

- **Public image-like:** one walk of `public/**` counting `.png|.jpg|.jpeg|.webp|.gif|.svg|.ico|.avif` (no double-count of nested dirs).
- **`public/images`:** includes `optimized/` (do not add optimized again).
- **MiB** = bytes / 1,048,576. **MB** (decimal) = bytes / 1,000,000.

| Metric | Bytes | MiB | MB |
|---|---:|---:|---:|
| Public image-like **before** 6D/6E | 63,244,101 | 60.31 | 63.24 |
| Public image-like **after** | 37,901,390 | 36.14 | 37.90 |
| Recovered working-tree | **25,342,711** | 24.17 | 25.34 |
| Of which 6D DELETE | 713,209 | 0.68 | 0.71 |
| Of which 6E EXTERNAL BACKUP (local removed) | 24,629,502 | 23.49 | 24.63 |
| Reduction vs before | **40.07%** | | |
| `public/images` after | 36,965,814 | 35.25 | 36.97 |
| … excluding optimized | 28,492,624 | 27.17 | 28.49 |
| optimized WebP | 8,473,190 | 8.08 | 8.47 |
| `public/logos` after | 478,833 | 0.46 | 0.48 |
| `public/cinematic` | 13,845,031 | 13.20 | 13.85 |
| Google Drive masters added | 24,629,502 | 23.49 | 24.63 |

**Not recovered:** historical Git objects; historical Vercel deployments (prior `dpl_*` still Ready). External relocation increases Drive storage.

## Drive read-only verification

- Account/owner: `coreviasoftware1@gmail.com`
- Project folder private (owner-only)
- Remote `BACKUP_MANIFEST.json` ↔ local snapshot: 26 paths, unique Drive IDs, all `localDeletionStatus=removed`, verification flags true
- Representative re-download `corevia-logo.png`: 64,533 B, SHA-256 match
- Master file `hero-devices` permissions: owner-only

## Offline integrity

- Optimize without masters present: skip 151
- Self-test: same-size corruption detected
- Isolated temp fixtures for size/same-size corrupt (production outputs untouched)
- Build/runtime do not require Drive credentials

## Permanent Cursor rule

- **Path:** `.cursor/rules/corevia-infrastructure.mdc`
- **Activation:** `alwaysApply: true` (this repository only)
- Inactive template retained: `.cursor/rules/infrastructure-optimization.INACTIVE.mdc` (points to docs; not active)

## Mobile LCP diagnostic (read-only)

Lighthouse mobile Perf ~72 / LCP ~7.3 s is **not** explained by static WebP delivery (0 `/_next/image` on tested home navigation).

Observed production home preloads:

- Mobile (`max-width: 767px`): `intro-mobile-poster.jpg` (~175,507 B) + `intro-mobile.mp4` (~4,894,423 B), both high priority alongside logo + Summit cover preloads
- Desktop: `intro-poster.jpg` + `intro.mp4` (~8,673,082 B)

Cinematic intro uses full-viewport overlay, `playbackRate` 1.75, and session skip after first play (`corevia_intro_seen_v1`). LCP on cold mobile Lab runs is dominated by **cinematic poster/video contention**, not Sharp-optimized portfolio cards.

**Phase 6H (recommendation only — not implemented):** poster recompress + responsive posters; evaluate mobile video bitrate/resolution; stage preload priority so intro LCP media wins without starving fonts; measure LCP with cinematic session cleared vs skipped; optional Lab metric excluding cinematic for static-delivery regression tracking. **Do not** change autoplay, transitions, or visual design without explicit approval.

## Vercel assessment (read-only)

- Production: `dpl_6bSbgfe77jCRUhzTtT6NBE5m3aZo` · commit `9a22d99…` · Ready · `source: git`
- GitHub auto-deploy confirmed for `main`
- Multiple historical Ready deployments retained (not deleted)
- Billing charges API: `costs_not_found` for queried windows — **team-wide image transform $ / storage retention not exposed** via available MCP/CLI for this period
- Navigation tests show **0** `/_next/image` — does **not** prove team-wide optimizer usage is zero

## REVIEW inventory

See updated `COREVIA_SOFTWARE_PHASE6DE_REVIEW.md` (classified). No uploads/deletes in 6F/6G.
