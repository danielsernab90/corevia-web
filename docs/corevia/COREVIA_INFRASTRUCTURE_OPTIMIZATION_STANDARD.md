# CoreVia Infrastructure Optimization Standard

**Version:** 1.1  
**Status:** Production-proven on CoreVia Software (`corevia-web`) through Phases 6A–6G  
**Scope:** Reusable CoreVia Software guidance for image asset efficiency, deployment payload reduction, and private external master preservation  

This document is the master standard. Companion documents:

| Document | Purpose |
|---|---|
| [COREVIA_IMAGE_ASSET_LIFECYCLE.md](./COREVIA_IMAGE_ASSET_LIFECYCLE.md) | KEEP / OPTIMIZE / DIRECT / EXTERNAL BACKUP / DELETE / REVIEW |
| [COREVIA_GOOGLE_DRIVE_BACKUP_STANDARD.md](./COREVIA_GOOGLE_DRIVE_BACKUP_STANDARD.md) | MCP backup, integrity, restoration, privacy |
| [COREVIA_NEW_PROJECT_CURSOR_PROMPT.md](./COREVIA_NEW_PROJECT_CURSOR_PROMPT.md) | Greenfield Cursor prompt |
| [COREVIA_EXISTING_PROJECT_CURSOR_PROMPT.md](./COREVIA_EXISTING_PROJECT_CURSOR_PROMPT.md) | Migration Cursor prompt |
| [COREVIA_INFRASTRUCTURE_CURSOR_RULE.mdc](./COREVIA_INFRASTRUCTURE_CURSOR_RULE.mdc) | Rule template (activate **per repository** only with approval) |
| CoreVia Software active rule | `.cursor/rules/corevia-infrastructure.mdc` (`alwaysApply: true` in this repo only) |

**Dra. Lida reference note:** The Dra. Lida pipeline remains a valid architectural reference for Sharp jobs + static delivery + Drive masters, but it still requires the **improved per-output SHA-256 / same-size corruption** implementation proven on CoreVia Software before claiming hash-level output integrity. Do not modify the Dra. Lida repository from this project.

---

## 1. Goals

1. Reduce **application working-tree** and **deployed public** image storage.
2. Reduce **unnecessary runtime image transformations** (especially `/_next/image` and equivalent CDNs).
3. Preserve **valuable original masters** in private external storage after verified backup.
4. Keep **production builds offline** with respect to Google Drive (no credentials, no fetches).
5. Preserve branding, visual quality, SEO/OG assets, accessibility, and responsiveness.
6. Measure storage honestly — never double-count reductions or claim historical Git/Vercel shrinkage from current-tree deletes.

---

## 2. Architecture overview (reusable)

```
┌─────────────────────────────┐
│ Explicit JOBS registry      │  generate | direct | archived + externalBackup
├─────────────────────────────┤
│ Local Sharp pipeline        │  content hash + config hash + output checks
├─────────────────────────────┤
│ image-manifest.json         │  committed outputs metadata
├─────────────────────────────┤
│ Static delivery component   │  native <img srcSet/sizes> (project-specific name OK)
├─────────────────────────────┤
│ Public optimized/static     │  what Vercel actually deploys
├─────────────────────────────┤
│ Private Google Drive        │  original masters + BACKUP_MANIFEST.json
└─────────────────────────────┘
```

### Reusable vs project-specific

| Reusable pattern | Typically project-specific |
|---|---|
| Explicit job registry (no blind globs) | Job IDs, widths, qualities, folder names |
| `generate` vs `direct` strategies | Framework (Next.js, Astro, etc.) |
| Content + config hashing | Component API (`StaticImage` vs other) |
| Output existence + size validation | CSS `sizes` strings tied to layout |
| Offline archived masters | Exact public path layout |
| Drive folder + manifest lifecycle | Brand tokens, bilingual content, analytics |
| Storage accounting categories | Clinical/privacy rules per client |
| Phased migration A–G | Portfolio/lightbox/video stacks |

**Do not assume every CoreVia project uses Next.js or the same image component.** Adapt delivery to the framework while keeping the lifecycle and integrity rules intact.

---

## 3. Non-negotiable rules

1. Never delete an original based only on filename, size, upload acknowledgment, or visual similarity.
2. Independently download every external backup and verify SHA-256 + byte-for-byte equality before local removal.
3. Production / CI / Vercel builds must never fetch private Drive masters.
4. Never silently regenerate from a lossy optimized derivative when the true master is required.
5. Prefer `direct` when an existing optimized asset is already near display size and quality targets.
6. Do not upscale. Do not invent widths larger than intrinsic dimensions.
7. Do not globally disable Next.js (or other) image optimization without project-specific justification and measurement.
8. Orphan cleanup must only touch **managed generated** outputs for known job IDs — never arbitrary public media.
9. Public availability of an image does **not** by itself authorize retaining its original master in an external CoreVia account — require appropriate client/privacy authorization for confidential, clinical, personal, or sensitive assets.
10. Documentation and manifests must never store OAuth tokens, secrets, or base64 image payloads.

---

## 4. Sharp optimization standard (summary)

See also lifecycle + prompts for full procedures.

### Job shape (illustrative)

```js
{
  id: "header-logo",
  strategy: "generate", // or "direct"
  source: "assets/image-masters/branding/logo.png",
  archived: true,
  externalBackup: {
    provider: "google-drive",
    driveFileId: "<id>",
    driveParentFolderId: "<folderId>",
    expectedSha256: "<hex>",
    expectedBytes: 12345,
    restorePath: "assets/image-masters/branding/logo.png",
    originalRepositoryPath: "public/images/logo.png",
  },
  widths: [360, 540, 894], // CSS display × DPR, capped by intrinsic
  quality: 88,
  preserveAlpha: true,
}
```

### Required behaviors

| Behavior | Requirement |
|---|---|
| Incremental skip | Skip when source SHA-256, config hash, and outputs match |
| Config hash | Include strategy, source, archived, externalBackup identity fields, widths, quality, alpha |
| No upscale | `withoutEnlargement: true` (or equivalent) |
| Orientation | Apply embedded orientation (`rotate()`) before resize |
| Alpha | Preserve for logos/ornaments; set `alphaQuality` appropriately |
| Filenames | Deterministic: `{id}@{width}.webp` under a managed optimized directory |
| Offline masters | Prefer in-repo overlay catalog (e.g. `image-external-masters.json`) merging `archived` + Drive IDs + expected SHA/bytes; validate outputs; skip or fail with restore instructions |
| Width clamping | Cap GENERATE widths at intrinsic dimensions (lightbox/gallery quality without upscales) |
| Fail closed | Missing / size-corrupt / **same-size SHA-mismatch** outputs + offline master → error with Drive restore text |
| Orphan cleanup | Only `{id}@*.webp` for generate jobs currently in the registry |
| High-res galleries | Keep widths sufficient for cards **and** full-size lightbox; do not replace lightbox sources with tiny thumbs |

### Integrity capability (honest status)

**Implemented in the reference pipeline today:**

- Source SHA-256 vs `externalBackup.expectedSha256` when the master is present.
- Output **existence** and **byte-length** checks against manifest `outputs[].bytes`.
- Config-hash mismatch while offline → fail (do not regenerate without master).

**Reference Dra. Lida pipeline (historical):** size + existence checks only — same-size corruption not detected there.

**CoreVia Software (`corevia-web`) Phase 6 implementation:**

- Persist **SHA-256 per output** in `image-manifest.json` (`outputs[].sha256`).
- Validate path + byte length + SHA-256 on incremental skip and final validation.
- Detect **same-size binary corruption**; regenerate only when the verified original source is available.
- Automated self-test covers same-size corruption detection (`npm run images:optimize:self-test`).

Do not claim hash-level output integrity for other projects unless they implement and test the same checks.

---

## 5. Static delivery standard

Goals: stable layout, correct responsive selection, minimal runtime transforms.

1. Pre-generate or register static assets at build/commit time.
2. Serve with native `src` / `srcSet` / `sizes` / intrinsic `width` / `height`.
3. Derive `sizes` from real CSS layout (not guesses).
4. Use a thin app-layer mapping from the image manifest to UI (typed exports recommended).
5. Keep Open Graph, favicon, and special-purpose assets on deliberate paths (often outside the Sharp multi-width pipeline).
6. Add automated tests that assert critical images are **not** requested via `/_next/image` (or the project’s equivalent optimizer) when static delivery is the chosen strategy for those assets.

---

## 6. External master + Drive standard

Full procedure: [COREVIA_GOOGLE_DRIVE_BACKUP_STANDARD.md](./COREVIA_GOOGLE_DRIVE_BACKUP_STANDARD.md).

Canonical lifecycle:

`KEEP → OPTIMIZE → VERIFY → EXTERNAL BACKUP → INDEPENDENT DOWNLOAD → CHECKSUM VALIDATION → LOCAL REMOVAL → PRODUCTION QA`

---

## 7. Storage accounting standard

Measure **separately**. Never merge categories into one “saved” number.

| # | Metric | What it means |
|---|---|---|
| 1 | Public image directory bytes | Files under the deployed public image tree |
| 2 | Tracked repository image bytes | Git-tracked image binaries at HEAD |
| 3 | Working-tree asset bytes | On-disk assets including untracked |
| 4 | Generated optimized asset bytes | Managed Sharp/output variants only |
| 5 | External Drive backup bytes | Sum of verified private backups |
| 6 | Deployment asset payload | What the host uploads/serves (e.g. exclude `.vercelignore`) |
| 7 | Historical Git object storage | Not reduced by deleting current files without history rewrite (forbidden) |
| 8 | Historical Vercel deployment storage | Prior deployments retain old assets until platform retention |
| 9 | Runtime transformation consumption | Optimizer invocations / bandwidth when `/_next/image` (etc.) is used |

**Accounting rules:**

- Permanent **DELETE** of a true duplicate reduces categories 1–3 without increasing category 5.
- **EXTERNAL BACKUP** relocation reduces 1–3/6 and **increases** 5 — report both; do not call Drive growth “savings.”
- Do not count the same byte reduction twice across categories.
- Do not claim Git or Vercel historical storage shrank unless independently measured after retention/GC (usually it has not).

---

## 8. New-project workflow

See [COREVIA_NEW_PROJECT_CURSOR_PROMPT.md](./COREVIA_NEW_PROJECT_CURSOR_PROMPT.md).

Summary: inventorize → optimize before integration → prefer direct when sufficient → verify quality → backup masters → independent verify → remove only when authorized → offline build QA → commit → monitor GitHub-triggered deploy → verify production.

---

## 9. Existing-project migration workflow

See [COREVIA_EXISTING_PROJECT_CURSOR_PROMPT.md](./COREVIA_EXISTING_PROJECT_CURSOR_PROMPT.md).

| Phase | Name | Gate |
|---|---|---|
| A | Read-only diagnostic | Inventory + baseline metrics + risk class |
| B | Controlled optimization + integrity (SHA-256) | Small JOBS set; quality OK |
| C | Site-wide static delivery + width clamp | No broken images; network proof |
| D | Duplicate / redundant cleanup | Per-asset dependency + integrity checks |
| E | Verified external master migration | Independent download SHA gate before each local delete |
| F | Final infrastructure validation + storage reconciliation | Offline build; Drive RO verify; honest accounting |
| G | Permanent **project-level** Cursor rule + standards freeze | Repo-only `alwaysApply`; no global activation |
| H+ | Optional (e.g. cinematic LCP) | Separate approval; do not bundle with D/E |

Approval checkpoints are required before Phases D and E, REVIEW uploads, and Phase H cinematic changes. Rollback = restore from verified Drive backup + redeploy last known-good commit (no history rewrite).

---

## 10. Quality assurance standard

### Required

- ESLint / TypeScript (or project equivalents)
- Production build
- Automated browser tests for critical routes and images
- Fresh checkout / offline-master build **without** Drive credentials
- Mobile, tablet, desktop, high-DPR visual checks
- Transparency / branding checks for logos and ornaments
- Responsive source selection spot-checks
- Broken-image detection
- Layout stability (CLS-sensitive heroes)
- SEO + Open Graph + favicon availability
- Accessibility (alt text, focus, reduced motion)
- Network inspection: expected static URLs; no unexpected optimizer or Drive calls
- Missing-output and size-corrupt-output failure tests
- Representative external restore + regenerate test
- Duplicate-prevention search before upload

### Distinguish

- **Measured:** Lighthouse scores, bytes on disk, HTTP status, Playwright results.
- **Estimated:** Future bandwidth savings, hypothetical optimizer cost — label as estimates only.

### Known flaky tests (reference implementation)

During Phase 4E production verification, Playwright reported **flaky** failures on mobile/tablet navigation for viewports **430×932** and **768×1024**: after clicking the menu toggle, `aria-expanded` did not become `"true"` within the poll timeout on the first attempt; retries passed. Local suite against the same commit was stable (26/26).

**Recommendation:** If reproducible, investigate menu open animation/timing (wait for `aria-expanded` transition or visible nav links before asserting), avoid relying on a single click without waiting for the open state, and consider `expect(toggle).toHaveAttribute("aria-expanded", "true")` with an explicit timeout tied to CSS transition duration. Do not weaken assertions; stabilize the wait.

---

## 11. Deployment hygiene

1. Prefer GitHub → Vercel automatic deployments for the commit under test.
2. If a deployment is already queued/running/successful for that SHA, **do not** create another.
3. Exclude restore-staging master directories from deploy payloads (e.g. `.vercelignore`).
4. Never rewrite Git history or delete historical deployments for “storage cleanup” without separate explicit approval.

---

## 12. Proposed migration plan: CoreVia Software (plan only)

**Target:** https://corevia-software.com/  
**Authorization:** Documentation / planning only in this phase. **Do not modify the CoreVia Software repository until separately approved.**

### 12.1 Likely asset classes

| Class | Examples | Notes |
|---|---|---|
| Branding | Logos, marks, icons | High KEEP / OPTIMIZE priority; alpha critical |
| Portfolio screenshots | Project cards, detail galleries, lightboxes | Often large; measure before multi-width generation |
| Thumbnails | Listing grids | Strong `direct` or lean generate candidates |
| Insights / Resource Center | Article heroes, inline figures | Shared EN/ES images → one optimized set, two locales |
| OG / social | Open Graph, Twitter cards | Usually KEEP outside multi-width pipeline |
| Video posters | Poster frames | Direct WebP/JPEG often enough |
| Existing WebPs | Prior optimizations | Prefer `direct`; avoid recompressing |
| Demos / external links | Embeds, outbound portfolio demos | Confirm whether images are local or remote |
| Analytics | Meta Pixel, analytics scripts | Out of image lifecycle; do not break pixels/tags during image work |

### 12.2 Suggested approach (when approved)

1. **Phase A diagnostic** on the live site + repo: inventory public images, Next/image usage, WebP coverage, bilingual duplication, lightbox sources, deployment size.
2. **Do not assume** percentage savings from the clinical marketing reference site apply to a portfolio/agency site — baselines differ (screenshot density, article volume, shared assets).
3. Pilot **one** portfolio section or Insights template with JOBS + static delivery.
4. Classify screenshots carefully: many are valuable masters → EXTERNAL BACKUP candidates only after quality-preserving optimized derivatives exist and UI references them.
5. EN/ES: optimize once; reuse identical binaries across locales; avoid duplicate uploads.
6. Preserve Meta Pixel, analytics, SEO, indexing, and all outbound demo links during any migration.
7. Clinical/personal privacy rules are less likely; still require authorization before storing any client-confidential screenshots in the CoreVia Drive account.
8. After pilot QA, expand section-by-section (Phases C–F), then maintenance (G).

### 12.3 Risk highlights

- Lightboxes may hard-code full-resolution paths — audit JS/CSS, not only React props.
- Portfolio “before/after” or UI screenshots can be sensitive to compression artifacts — prefer higher quality / `direct`.
- Bilingual routes must keep OG images correct per locale if they differ.
- Do not batch-delete screenshot masters without per-asset dependency proofs.

---

## 13. Adoption checklist for any CoreVia project

- [ ] Lifecycle classes assigned for every significant image
- [ ] Explicit JOBS (or equivalent) — no blind folder globs for deletion/optimization
- [ ] Manifest + incremental hashing
- [ ] Static delivery where justified; optimizer retained where justified
- [ ] Drive project folder + categories as needed
- [ ] Independent download SHA gate before local master removal
- [ ] Offline build verified without Drive credentials
- [ ] Storage metrics recorded in the nine categories above
- [ ] QA suite green including network image checks
- [ ] Docs updated; no secrets committed

---

## 14. Reference provenance

This standard was extracted from a production Next.js reference implementation that completed controlled Sharp static delivery, selective cleanup, and verified private Drive master migration. Project-specific filenames, clinical assets, and exact Drive file IDs belong in that project’s own restoration docs — not in reusable prompts copied to unrelated clients.
