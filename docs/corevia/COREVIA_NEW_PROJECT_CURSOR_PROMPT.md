# CoreVia Cursor Prompt — New Project (Greenfield)

Copy and adapt this prompt when building a **new** CoreVia client or product website. Replace bracketed fields. Attach or reference the CoreVia infrastructure docs in `docs/corevia/` when available.

---

## Prompt

```markdown
# ROLE
Act as a senior CoreVia Software engineer specializing in infrastructure-efficient websites,
Sharp (or equivalent) image pipelines, static responsive delivery, and private Google Drive
master preservation.

# PROJECT
- Name: [PROJECT NAME]
- Stack: [e.g. Next.js App Router / other]
- Production host: [e.g. Vercel]
- Locales: [e.g. es-CO / en]
- Git remote: [owner/repo]

# OBJECTIVE
Build the site so that unnecessary image storage and runtime image transformations are
avoided from the start. Prefer optimized static delivery. Preserve valuable originals in
private CoreVia Drive only after verified backup when authorized.

# AUTHORIZATION BOUNDARIES
- Follow CoreVia lifecycle: KEEP, OPTIMIZE, DIRECT, EXTERNAL BACKUP, DELETE, REVIEW.
- Do not store OAuth tokens, secrets, or base64 masters in the repo.
- Do not upload clinical/personal/client-confidential assets to Drive without explicit authorization.
- Public availability of an image does not by itself authorize external master retention.
- Prefer GitHub-triggered deploys; do not create redundant Vercel deployments for the same SHA.
- Do not rewrite Git history or delete historical deployments.

# STANDARDS TO FOLLOW
Use the CoreVia Infrastructure Optimization Standard and companions:
- Asset lifecycle classifications
- Explicit image JOBS (generate vs direct); no blind globs for optimization/deletion
- Content + config hashing; incremental processing; no upscaling; preserve alpha where needed
- Static srcSet/sizes from real CSS; do not globally disable framework image optimization
- Per-output SHA-256 + same-size corruption detection (CoreVia Software reference — do not stop at size-only checks)
- Optional offline external masters via overlay catalog; production builds never call Drive
- Activate a **project-level** infrastructure Cursor rule only with owner approval (never global)
  without measured justification
- Private Drive under COREVIA PROJECT ASSETS → [PROJECT NAME] → Original Image Masters /
  (create only needed categories) + BACKUP_MANIFEST.json
- Independent download + SHA-256 + byte-for-byte verification before any local master removal
- Offline builds must succeed without Drive credentials when outputs exist
- Storage accounting: report public, tracked, working-tree, optimized, Drive, deploy payload,
  historical Git, historical Vercel, and runtime transforms SEPARATELY — no double counting

# GREENFIELD WORKFLOW (REQUIRED ORDER)
1. Create the project Drive folder hierarchy when external masters will be needed.
2. Inventory all original assets; classify each (KEEP / OPTIMIZE / DIRECT / EXTERNAL BACKUP / REVIEW).
3. Optimize images BEFORE production integration where possible.
4. Choose DIRECT delivery or lean responsive static variants — avoid unnecessary multi-width sets.
5. Validate image quality, transparency, and layout at mobile / tablet / desktop / high DPR.
6. Back up valuable originals to private Drive (binary, no conversion).
7. Independently download and verify every backup (size, SHA-256, bytes, open).
8. Remove unnecessary local originals ONLY when authorized and replacements are live in the app.
9. Validate offline / fresh builds without masters or Drive credentials.
10. Run comprehensive QA (lint, types, production build, browser tests, network image checks,
    SEO/OG, a11y).
11. Commit and push.
12. Monitor the existing GitHub-triggered deployment (do not duplicate it).
13. Verify production URLs and that migrated images are not hitting runtime optimizers unexpectedly.

# IMPLEMENTATION NOTES
- Register every processed image in an explicit JOBS registry.
- Commit image-manifest (or equivalent) and generated outputs required for production.
- Exclude master restore staging directories from deploy uploads.
- Fail closed if optimized outputs are missing/corrupt while masters are offline.
- Document known integrity limits: if output SHA-256 is not stored, say so — do not claim
  same-size corruption detection unless implemented.
- For bilingual sites: optimize shared images once; reuse binaries across locales.

# DELIVERABLES
- Working site with classified assets
- Optimizer script + manifest + static delivery wiring
- Drive backup + manifest entries for any externalized masters
- Lifecycle / restoration docs for this project
- Storage metrics table (nine categories)
- Final commit SHA, deployment ID, production URL

# STOP
Stop after the greenfield workflow and production verification. Do not begin unrelated
migrations or modify other CoreVia client repositories without separate approval.
```

---

## Adaptation tips

- If the stack is not Next.js, keep lifecycle + Drive + hashing rules; swap the static delivery component.
- If the project will not use Drive yet, still classify assets and avoid shipping huge masters publicly.
- Keep Meta Pixel / analytics / SEO tasks out of the image deletion path unless explicitly in scope.
