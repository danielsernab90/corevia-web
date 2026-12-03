# CoreVia Software — Phase 6E external master candidates (read-only)

**Status:** Inventory only. **Do not create Drive folders, upload, or delete locals** until Phase 6E is explicitly approved.

Authorized Drive root (existing): `COREVIA PROJECT ASSETS` / `1i0u1WUhhl5CcSrJky3eoj_zw0ayU2rmA`  
Proposed project folder (not created): `CoreVia Software/Original Image Masters/{Branding,Portfolio,Insights,Screenshots,Other}`

## Rules for later migration

1. Upload original → independently download → verify SHA-256 + bytes → only then consider local removal.  
2. Sharp must be able to regenerate from the restored master (or keep masters local).  
3. Public display of a screenshot does **not** by itself authorize long-term external retention of a higher-fidelity master containing sensitive UI data.  
4. Avoid double-counting bytes already listed as Phase 6D unreferenced leftovers.

## Candidate summary

| Category | Approx. source bytes (GENERATE masters) | Drive folder | Confidentiality |
|---|---|---|---|
| Portfolio PNG/JPG screenshots (active registry) | Large share of ~33.9 MB GENERATE sources | `Portfolio/` / `Screenshots/` | **REVIEW** — may show fictional demo data, client-branded UI, contact info, maps |
| Legacy `work-*.png` product shots | ~12+ MB | `Screenshots/` / `Other/` | REVIEW — product UI; confirm ownership |
| Hero / marketing PNG masters (`hero-devices`, `hero-illustration`, built-around transparent) | ~5+ MB | `Branding/` / `Other/` | Brand-owned |
| Team / founder photos | ~0.75 MB | `Branding/` | Personal likeness — ownership/consent |
| Logo PNG masters still required for DIRECT/GENERATE | Variable | `Branding/` | Brand-owned |
| Insights WebP/JPG | Mostly DIRECT/PRESERVE already lean | `Insights/` | Generally brand/editorial |

**All GENERATE strategy source bytes (manifest):** ~33.9 MB (34,703,551 B).  
After successful external backup + local removal of only approved masters, **estimated recoverable working-tree bytes ≈ those approved source sizes**, while optimized WebPs (~8.1 MB today) and DIRECT/PRESERVE assets remain.

## High-priority large GENERATE masters (illustrative)

| Source path | Source bytes | Related outputs | Active runtime? | Proposed Drive category | Risk |
|---|---|---|---|---|---|
| `public/images/hero-devices.png` | 2,076,677 | `@640/@960/@1280` | Legacy hero (not on `HomeExperience`) | Branding/Other | Low product risk; keep until hero decision |
| `public/images/hero-illustration.png` | 2,043,321 | `@640/@960/@1280` | Legacy consultation visual | Branding/Other | Low |
| `public/images/work-lending-route.png` | 1,501,362 | `@750/@1280` | Legacy FeaturedWork/WorkCases | Screenshots | REVIEW |
| `public/images/work-alchones-*.png` (4) | ~4.9 MB combined | `@750/@1280` | Legacy | Screenshots | REVIEW |
| `public/images/home/built-around-business-*-transparent.png` | ~1.59 MB | `@640/@1024` | Legacy home section | Branding | Low |
| `public/images/portfolio/glamping-el-paraiso/*.png` | ~1.8 MB | `@720/@1024` | **Active** project pages | Portfolio | REVIEW (hospitality site UI) |
| `public/images/portfolio/montana-inmobiliaria/*.png` | ~2.8 MB | `@720/@1024` | **Active** | Portfolio | REVIEW (property/contact UI) |
| `public/images/portfolio/cremebrulee/*.png` | ~2.0 MB | `@720/@1024` | **Active** | Portfolio | REVIEW |
| `public/images/portfolio/odontologia-miguel-maya/*.png` | ~1.8 MB | `@720/@1024` | **Active** | Portfolio | **HIGH REVIEW** (healthcare branding/UI) |
| `public/images/portfolio/as-maderas/*.png` | ~2.2 MB | `@720/@1024` | **Active** | Portfolio | REVIEW |
| `public/images/portfolio/summit-and-stone/*.jpg` (GENERATE set) | varies | `@720/@1280` | **Active** | Portfolio | REVIEW (construction CRM demo data — fictional but business-like) |
| `public/images/team/*.png|jpg` | ~0.75 MB | `@420` + intrinsic | **Active** About | Branding | Personal likeness |

Full per-file SHA-256 values live in `image-manifest.json` (`sourceHash`).

## Privacy / ownership flags

- **Odontología Miguel Maya**, **Montaña Inmobiliaria**, **ATH Fitness**, **AS Maderas**, **Glamping**, **Crèmebrûlée**: client or concept brand UIs — require owner authorization before external retention policies beyond the public site.  
- **Summit / CGS / Cotinga / Dixie / Perritos / Gallinita**: CoreVia demonstration products with fictional data — still treat CRM/finance screens as sensitive demo content.  
- **Team photos**: personal images — consent/ownership check before Drive archival policies.  
- **Do not assume** public website display authorizes unrestricted master backup retention.

## Estimated recoverable bytes after 6E (potential)

| Scope | Estimate | Notes |
|---|---|---|
| If all GENERATE masters externalized and removed locally | **~33.9 MB** | Requires offline restore path; builds must not need missing masters |
| Practical first tranche (legacy work-* + unused heroes) | **~15–20 MB** | Lower runtime risk |
| Active portfolio masters only | **~12–18 MB** | Higher authorization bar |

Overlap with 6D unreferenced leftovers is minimal (those are mostly non-manifest files).
