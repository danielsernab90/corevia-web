# CoreVia Software — Phase 6D redundant asset candidates (read-only)

**Status:** Inventory only. **Do not delete** until Phase 6D is explicitly approved.  
Measured during Phase 6C. EN/ES share binaries (not duplicate files).

## Classification legend

| Class | Meaning |
|---|---|
| EXACT_DUP | Identical SHA-256 bytes in multiple paths |
| UNREFERENCED | Not a manifest source/output and no code/registry string reference found |
| LEGACY_COMPONENT | Asset tied to components not mounted on current page experiences |
| SUPERSEDED_DERIVATIVE | Older non-pipeline derivative or alternate encoding |
| REVIEW | Needs human confirmation before removal |

## Exact binary duplicates

| Paths | Size each | SHA-256 (prefix) | Recoverable if keep one | Risk | Notes |
|---|---|---|---|---|---|
| `public/logos/corevia-logo-3d-white.png` · `public/logos/corevia-nav-logo-dark.png` | 120,344 B | `dbefc4ddaacaf22d…` | **120,344 B** | **HIGH / REVIEW** | Same bytes, different semantic roles (About hero vs nav dark). Do **not** delete without replacing references and verifying dark/light theming. |

**Exact-dup estimated recoverable (keep one copy):** ~120 KB — **not recommended** without redesign.

## Unreferenced / likely leftover files

Evidence: absent from `image-manifest.json` sources/outputs and from string references under `app/`, `components/`, `lib/`, `content/`, plus portfolio registry `src` values. Still may be manual brand archives.

| Path | Bytes | Proposed class | Risk | Recoverable |
|---|---|---|---|---|
| `public/logos/COREVIA LOGO SVG.png` | 2,090,332 | UNREFERENCED / REVIEW | Medium | 2,090,332 |
| `public/logos/COREVIA FLAVICON SQUARE.png` | 858,056 | UNREFERENCED / REVIEW | Medium | 858,056 |
| `public/logos/COREVIA FLAVICON 1200X630.png` | 706,881 | UNREFERENCED / REVIEW | Medium | 706,881 |
| `public/icon-512.png` | 196,159 | REVIEW (may relate to PWA/icons) | Medium | 196,159 |
| `public/images/home/built-around-business-en.jpg` | 145,411 | SUPERSEDED (transparent PNG + GENERATE variants are active) | Low–Med | 145,411 |
| `public/images/home/built-around-business-es.jpg` | 144,248 | SUPERSEDED | Low–Med | 144,248 |
| `public/logos/corevia-og-1200x630.png` | 90,919 | REVIEW vs `public/images/social/*` PRESERVE | Medium | 90,919 |
| `public/corevia-logo.png` | 64,533 | UNREFERENCED / REVIEW | Medium | 64,533 |
| `public/images/portfolio/as-maderas/Screenshot 2026-11-08 at 1.32.47 PM.jpg` | 76,446 | UNREFERENCED leftover screenshot | Low | 76,446 |
| `public/images/portfolio/as-maderas/Screenshot 2026-11-08 at 1.32.57 PM.jpg` | 80,913 | UNREFERENCED leftover screenshot | Low | 80,913 |
| `public/images/portfolio/as-maderas/Screenshot 2026-11-08 at 1.33.04 PM.jpg` | 90,974 | UNREFERENCED leftover screenshot | Low | 90,974 |
| `public/images/portfolio/as-maderas/Screenshot 2026-11-08 at 1.33.15 PM.jpg` | 89,105 | UNREFERENCED leftover screenshot | Low | 89,105 |
| `public/images/portfolio/as-maderas/Screenshot 2026-11-08 at 1.33.33 PM.jpg` | 86,112 | UNREFERENCED leftover screenshot | Low | 86,112 |
| `public/qr/corevia-business-card.svg` | 3,163 | REVIEW (QR may be offline/print) | Low | 3,163 |

**Sum of listed unreferenced/review candidates:** ~4.72 MB (do not double-count with 6E masters).

## Legacy component asset families (keep until product confirms)

Mounted pages use `HomeExperience` / current About / Work experiences. These families remain in the Sharp JOBS registry for potential reuse:

- `public/images/work-*.png` (Alchones, CleaningOS, Lending, etc.) — `FeaturedWork` / `WorkCases` not mounted
- `public/images/hero-devices.png`, `hero-illustration.png` — legacy hero / consultation visual
- `public/images/home/built-around-business-*-transparent.png` — `BuiltAroundBusiness` not on current home

Classify as **LEGACY_COMPONENT** for cleanup *or* remount decisions — not automatic deletes.

## Estimated Phase 6D recoverable bytes (conservative)

| Bucket | Estimate | Confidence |
|---|---|---|
| AS Maderas leftover Screenshots (5) | ~0.42 MB | High (unreferenced) |
| Superseded built-around JPG pair | ~0.28 MB | Medium–High |
| Unreferenced logo/favicon masters (if approved) | ~3.7 MB | Medium (brand archive risk) |
| Exact dup logo pair | ~0.12 MB | Low recommendation |
| **Practical near-term 6D (leftovers + superseded JPGs)** | **~0.7 MB** | High |
| **Upper bound if brand leftovers approved** | **~4.7 MB** | Medium |

Does **not** include Git history or Vercel blob reclaim. Does **not** include 6E external-master migration.
