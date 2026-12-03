# CoreVia Image Asset Lifecycle

**Version:** 1.0  
**Companion:** [COREVIA_INFRASTRUCTURE_OPTIMIZATION_STANDARD.md](./COREVIA_INFRASTRUCTURE_OPTIMIZATION_STANDARD.md)

---

## Purpose

Give every image a single primary classification and a clear next action. Prevent accidental deletion, duplicate work, and unnecessary variants.

Canonical sequence for valuable masters that leave the repo:

`KEEP → OPTIMIZE → VERIFY → EXTERNAL BACKUP → INDEPENDENT DOWNLOAD → CHECKSUM VALIDATION → LOCAL REMOVAL → PRODUCTION QA`

**Phase 6D/6E (Batch A):** Completed for CoreVia-owned legacy heroes, `work-*` masters, built-around transparent sources, and unreferenced brand archives. Catalog: `image-external-masters.json`. Drive: `CoreVia Software` / `BACKUP_MANIFEST.json`. Results: `COREVIA_SOFTWARE_PHASE6DE_RESULTS.md`. REVIEW assets remain local — `COREVIA_SOFTWARE_PHASE6DE_REVIEW.md`.

**Phase 6F/6G:** Storage reconciled; Drive RO verified; permanent project rule `.cursor/rules/corevia-infrastructure.mdc` activated. Results: `COREVIA_SOFTWARE_PHASE6FG_RESULTS.md`. Cinematic mobile LCP deferred to Phase 6H recommendation only.

---

## Classifications

### KEEP

**Definition:** Required by production delivery, SEO/branding special cases, or future processing that cannot yet be safely externalized.

**Examples:** Active feathered/special PNG, Open Graph JPEG, favicons, currently referenced static outputs, active `direct` WebPs still needed on the public path.

**Actions:** Leave in the deployable tree (or approved special path). Do not relocate to Drive solely to “tidy” if production still needs the bytes.

---

### OPTIMIZE

**Definition:** Benefits from local compression, resizing, responsive variants, and/or format conversion before static delivery.

**Actions:**

1. Register an explicit job (`strategy: "generate"`).
2. Choose widths from real CSS display size × DPR, capped by intrinsic width.
3. Preserve alpha for logos/ornaments.
4. Commit generated outputs + manifest.
5. Wire UI to static `srcSet`/`sizes`.

**Avoid:** Upscaling; inventing many widths when transfer savings do not justify storage; recompressing an already-good WebP.

---

### DIRECT

**Definition:** An existing optimized asset that should be served as-is without additional variants or runtime transformations.

**Actions:**

1. Register `strategy: "direct"` pointing at the public file.
2. Record it in the manifest for inventory and tests.
3. Serve via the static image component (or equivalent).

**Prefer DIRECT when:** The asset is already WebP/AVIF (or appropriately compressed), near display size, and multi-width sets would add more bytes than they save.

---

### EXTERNAL BACKUP

**Definition:** Valuable original master that may leave the repository **only after** verified private external backup and authorization.

**Actions:**

1. Confirm optimized/live replacements exist and are referenced by production.
2. Upload original binary without conversion/recompression.
3. Independently download; verify size, SHA-256, byte equality, image open.
4. Record Drive file ID, paths, hashes in Drive `BACKUP_MANIFEST.json` and lightweight in-repo catalog/docs.
5. Point the job at the restore path; set `archived: true` + `externalBackup`.
6. Run the optimizer once with the master present if config/source paths change.
7. Remove the local binary only after checks pass.
8. Confirm offline optimize skips and production build succeeds without Drive credentials.

**Never:** Fetch Drive during Vercel builds; regenerate from lossy optimized derivatives as if they were masters.

---

### DELETE

**Definition:** Conclusive duplicates, redundant lossy derivatives, or unnecessary generated outputs that passed dependency and safety checks.

**Minimum gates before permanent deletion:**

1. Independent integrity proof (byte-identical duplicate **or** documented redundant derivative with retained canonical).
2. Full dependency audit: application code, CSS, manifests, tests, SEO/OG, docs, scripts, dynamic imports.
3. Confirm no unresolved external URL requirement for the path.
4. Explicit approval for the deletion batch.
5. Do **not** “archive” DELETE candidates into project folders as a substitute for decision-making.

**Forbidden justifications alone:** “Looks similar”; “not found by a quick grep”; “old file”; “large file.”

---

### REVIEW

**Definition:** Unresolved dependencies, ownership, confidentiality, quality, restoration, or authorization concerns.

**Actions:** Retain locally. Document the blocker. Do not upload sensitive assets to Drive and do not delete. Escalate for human approval.

**Triggers:** Clinical/personal/client-confidential content without written authorization; unclear which file is canonical; conflicting checksums on Drive; UI still references the path; uncertain bilingual sharing rules.

---

## Decision tree (short)

```
Is it required live as this exact file?
  YES → KEEP (or DIRECT if already optimized & registered)
  NO ↓
Does production need a processed derivative of it?
  YES → OPTIMIZE (generate) or DIRECT (existing good derivative)
  NO ↓
Is it a valuable unique original?
  YES → EXTERNAL BACKUP (after verify) or REVIEW if sensitive/unclear
  NO ↓
Is it a proven duplicate / useless derivative?
  YES → DELETE (after gates)
  NO → REVIEW
```

---

## Dependency audit checklist

For every candidate OPTIMIZE / EXTERNAL BACKUP / DELETE:

- [ ] Application / component references
- [ ] CSS `url()` and background images
- [ ] Manifests and typed image maps
- [ ] Tests and visual baselines
- [ ] Metadata / OG / JSON-LD / sitemap-related assets
- [ ] Scripts and docs
- [ ] Dynamic or CMS-driven paths
- [ ] Hard-coded absolute production URLs

---

## Restoration (EXTERNAL BACKUP)

1. Download Drive file via authorized MCP (`download_file_content`) or approved tooling.
2. Write to `restorePath` (preferred staging under a non-deployed masters directory).
3. Verify SHA-256 and byte length against the catalog/manifest.
4. Run the local optimizer if outputs must be regenerated.
5. Never treat a smaller optimized WebP as the regeneration source when a true master exists.
6. Remove restored binaries from the working tree when finished if policy requires Drive-only masters.

---

## Sharp job strategies (lifecycle mapping)

| Lifecycle intent | Typical strategy |
|---|---|
| KEEP live special asset | Often outside JOBS; or DIRECT |
| OPTIMIZE multi-width | `generate` |
| Already good public asset | `direct` |
| Master removed after backup | `generate` + `archived` + `externalBackup` |

---

## Quality bar before classification changes

- Visual check at mobile / tablet / desktop / high DPR
- Transparency preserved where required
- No layout shift from missing width/height
- No broken `<img>`
- Network shows expected static URLs for migrated assets
