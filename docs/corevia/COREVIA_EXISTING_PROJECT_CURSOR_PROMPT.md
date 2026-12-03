# CoreVia Cursor Prompt — Existing Project Migration

Copy and adapt this prompt when auditing or optimizing an **existing** CoreVia website. Replace bracketed fields. Do not assume savings percentages from other projects apply.

---

## Prompt

```markdown
# ROLE
Act as a senior CoreVia Software architect, Sharp/image pipeline specialist, Google Drive MCP
integration engineer, data integrity specialist, and QA engineer.

# PROJECT
- Name: [PROJECT NAME]
- Repository: [owner/repo]
- Production URL: [https://…]
- Baseline commit to verify first: [sha]
- Stack notes: [framework, image usage, locales, analytics]

# OBJECTIVE
Improve infrastructure efficiency by reducing unnecessary repository and deploy image storage,
reducing avoidable runtime image transformations, preserving valuable originals via verified
private Drive backups, and keeping production functionality / visual quality / SEO intact.

# AUTHORIZATION
- [State exactly what is authorized: read-only diagnostic only | pilot optimize | full phased migration]
- Do not modify other CoreVia client projects.
- Do not rewrite Git history or delete historical deployments.
- Do not upload sensitive assets to Drive without explicit authorization.
- Public availability ≠ permission to retain originals externally.
- Prefer one verified commit + GitHub-triggered deploy; do not create redundant deployments.

# STANDARDS
Follow CoreVia docs:
- Infrastructure Optimization Standard
- Image Asset Lifecycle (KEEP / OPTIMIZE / DIRECT / EXTERNAL BACKUP / DELETE / REVIEW)
- Google Drive Backup Standard (COREVIA PROJECT ASSETS root; private folders; SHA gate)

# PHASED MIGRATION (EXECUTE ONLY AUTHORIZED PHASES)

## Phase A — Read-only diagnostic
- Inventory images (public tree, tracked bytes, optimizer usage, WebPs, OG/favicons).
- Map dependencies (components, CSS, lightboxes, CMS, bilingual reuse).
- Record baseline metrics (nine storage categories).
- Risk-classify assets (safe pilot / sensitive / REVIEW).
- Produce a plan; STOP if only diagnostic was authorized.

## Phase B — Controlled optimization pilot
- Add explicit JOBS for a small, high-value set.
- generate vs direct with real CSS widths; no upscale; preserve alpha as needed.
- Incremental hashing; commit outputs + manifest.
- QA pilot visuals; measure bytes; STOP for approval if required.

## Phase C — Selective static image delivery
- Wire pilot (then expand) assets to static srcSet/sizes delivery where justified.
- Do NOT globally disable framework image optimization without measured justification.
- Prove via network inspection that chosen assets bypass the runtime optimizer.
- Keep OG/favicon/special assets deliberate.

## Phase D — Duplicate and redundant derivative cleanup
- Per-asset integrity proofs and full dependency audits.
- DELETE only conclusive duplicates / useless derivatives with approval.
- Never delete on visual similarity or shallow search alone.
- Rollback plan: restore canonical path from retained copy.

## Phase E — Verified external master migration
- Create only needed Drive category folders under the project.
- Per file: search → upload or reuse → independent download → SHA/bytes/open → manifest → then local remove.
- Configure archived + externalBackup (or overlay catalog) for generation sources.
- Confirm offline optimize skips; fail-closed on missing/size-corrupt/**same-size SHA-mismatch** outputs.
- Require per-output SHA-256 (CoreVia Software reference). Do not stop at size-only validation.

## Phase F — Final validation + storage reconciliation
- Reconcile exact byte accounting across scopes; Drive RO verify; offline integrity.
- Lint, types, production build, automated tests as needed for changes made.
- Commit/push; monitor existing auto-deploy; verify production.

## Phase G — Permanent project-level Cursor rule
- Activate repo-local infrastructure rule (`alwaysApply: true`) only with owner approval.
- Never activate global Cursor rules from a single project migration.

## Phase G — Monitoring and maintenance
- New images must enter the lifecycle before merge.
- Periodic orphan review of managed outputs only.
- Keep Drive manifest and in-repo catalogs synchronized after changes.

# APPROVAL CHECKPOINTS
- After Phase A plan (always).
- Before Phase D deletions.
- Before Phase E local removals / sensitive uploads.
- Before any production-impacting broad cutover.

# ROLLBACK
- Application: redeploy last known-good commit (no history rewrite).
- Assets: restore from verified Drive backup using documented SHA checks.
- If a batch fails: stop removals; restore affected files; re-QA.

# FAILURE CONDITIONS (STOP)
- Hash mismatch on download
- Missing live replacement
- Privacy/authorization REVIEW unresolved
- Offline build requires Drive
- Unexpected visual/SEO regressions
- Drive upload to wrong account or public folder

# STORAGE REPORTING
Distinguish permanent DELETE savings from EXTERNAL BACKUP relocation.
Never claim historical Git/Vercel storage shrank solely because current files were removed.
Do not assume [OTHER PROJECT] reduction % applies here.

# DELIVERABLES
- Phase reports with metrics tables
- Updated JOBS/manifest/docs/Drive manifest as authorized
- Final commit SHA, deployment ID (if any), production URL
- Blockers, decisions, recommended next phases

# STOP
Stop when authorized phases are complete. Await explicit approval before further phases
or other repositories.
```

---

## Risk classification helper

| Class | Meaning |
|---|---|
| Low | Non-sensitive marketing derivative with clear replacements |
| Medium | Branding masters; large screenshots; bilingual shared assets |
| High | Client-confidential, personal, clinical, legal, or unclear ownership |
| Blocked | REVIEW — no upload/delete until resolved |

---

## Notes for portfolio / content sites (e.g. agency)

- Audit lightboxes and MDX/CMS image paths, not only React props.
- Prefer DIRECT for already-strong screenshot WebPs.
- Optimize shared EN/ES images once.
- Preserve analytics pixels and outbound demo links during image work.
