# Image optimization workflow (CoreVia)

## Strategies

| Strategy | When to use |
|---|---|
| `direct` | Existing WebP/JPG already near display size and lean enough — no recompress, no duplicate file. |
| `generate` | Needs resize/compress; set lean `widths` from real CSS sizes × DPR (usually 1–3 widths). |
| `preserve` | Favicons, Open Graph/social share, cinematic posters, or branding masters that must stay unchanged. |

## Add a new image

1. Place the master under `public/images/...` (never delete masters after processing).
2. Register it:
   - Marketing/insights/brand: add a job to `MANUAL_JOBS` in `scripts/optimize-images.mjs`.
   - Portfolio screenshots: add the file to `lib/portfolio/registry.data.json` (jobs are derived with documented heuristics).
3. Run `npm run images:optimize`.
4. Render with `SiteImage` / `StaticImage` from `@/components/shared/site-image` so delivery bypasses `/_next/image`.
5. Re-run `npm run images:optimize` and confirm unchanged jobs report `skipped`.
6. Commit masters (if new), generated `public/images/optimized/*` (if any), and `image-manifest.json`.

## Portfolio heuristics

- Existing `.webp` → `direct`
- `.jpg` under 280 KB → `direct`
- Larger JPG/PNG → `generate` widths `[720, 1280]` (card + lightbox), quality 84

## Rules

- Do not upscale.
- Prefer `direct` when an existing WebP is already small and near display size.
- Generate multiple widths only when transfer savings justify storage.
- Preserve alpha for logos and transparent marketing art.
- Keep OG/favicon/cinematic assets as `preserve` unless explicitly approved for conversion.
- Orphan cleanup only deletes `public/images/optimized/*.webp` owned by this pipeline.
- Preview cleanup with `npm run images:optimize -- --dry-run`.
- Do **not** regenerate the full library on every Vercel build — run locally/CI when sources change.
- Every output records `sha256` + `bytes` + dimensions + format. Validation detects same-size corruption.
- Never regenerate from a lossy derivative when the original master is externally archived and unavailable.

## Verify static delivery

Production HTML for migrated pages should reference `/images/...` or `/images/optimized/...` directly (or `unoptimized` single-file paths), not `/_next/image?url=...` for those assets.

## Standards

See `docs/corevia/` for the full infrastructure optimization, lifecycle, and Drive backup standards.
