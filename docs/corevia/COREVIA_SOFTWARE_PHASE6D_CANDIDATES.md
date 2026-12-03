# CoreVia Software — Phase 6D redundant asset candidates

**Status:** Phase 6D high-confidence deletions **completed** (2026-12-03). Remaining brand exact-dup pair retained by design. See `COREVIA_SOFTWARE_PHASE6DE_RESULTS.md`.

Measured during Phase 6C; executed in Phase 6D. EN/ES share binaries (not duplicate files).

## Classification legend

| Class | Meaning |
|---|---|
| EXACT_DUP | Identical SHA-256 bytes in multiple paths |
| UNREFERENCED | Not a manifest source/output and no code/registry string reference found |
| LEGACY_COMPONENT | Asset tied to components not mounted on current page experiences |
| SUPERSEDED_DERIVATIVE | Older non-pipeline derivative or alternate encoding |
| REVIEW | Needs human confirmation before removal |

## Exact binary duplicates (retained)

| Paths | Size each | SHA-256 (prefix) | Action |
|---|---|---|---|
| `public/logos/corevia-logo-3d-white.png` · `public/logos/corevia-nav-logo-dark.png` | 120,344 B | `dbefc4ddaacaf22d…` | **KEPT** — independently required branding roles |

Decoded-pixel duplicate analysis (Sharp): no additional non-logo identical-pixel pairs requiring deletion.

## Permanently deleted in Phase 6D (no Drive upload — redundant)

| Path | Bytes | Class | Retained equivalent |
|---|---|---|---|
| `public/images/portfolio/as-maderas/Screenshot 2026-11-08 at 1.32.47 PM.jpg` | 76,446 | UNREFERENCED leftover | Registry uses other AS Maderas assets |
| `public/images/portfolio/as-maderas/Screenshot 2026-11-08 at 1.32.57 PM.jpg` | 80,913 | UNREFERENCED leftover | Same |
| `public/images/portfolio/as-maderas/Screenshot 2026-11-08 at 1.33.04 PM.jpg` | 90,974 | UNREFERENCED leftover | Same |
| `public/images/portfolio/as-maderas/Screenshot 2026-11-08 at 1.33.15 PM.jpg` | 89,105 | UNREFERENCED leftover | Same |
| `public/images/portfolio/as-maderas/Screenshot 2026-11-08 at 1.33.33 PM.jpg` | 86,112 | UNREFERENCED leftover | Same |
| `public/images/home/built-around-business-en.jpg` | 145,411 | SUPERSEDED | Transparent PNG master → GENERATE WebPs (then 6E) |
| `public/images/home/built-around-business-es.jpg` | 144,248 | SUPERSEDED | Same |

**Actual 6D deleted bytes:** 713,209 B (~0.68 MiB).

## Brand archives moved via Phase 6E (not 6D-delete-only)

Unreferenced logo/favicon masters (`COREVIA LOGO SVG.png`, favicon archives, `public/corevia-logo.png`) were **backed up to Drive then removed** under Batch A branding — see Phase 6E results / `BACKUP_MANIFEST`.
