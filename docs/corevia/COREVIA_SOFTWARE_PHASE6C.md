# CoreVia Software — Phase 6C site-wide static delivery

**Status:** Complete (verification + selective GENERATE completion).  
**Does not authorize:** original deletion, Drive uploads/folders, permanent rule activation.

## Delivery outcome

- All active image UI paths continue to use `SiteImage` → `StaticImage` when registered.
- The only `next/image` import remains the `SiteImage` fallback for unregistered sources.
- Active runtime sources for mounted pages are registered as `direct` or `generate` (OG/social/cinematic remain `preserve` / CSS / metadata).
- Portfolio JPG/PNG screenshots now **GENERATE** `[720, 1280]` (clamped to intrinsic) so flagship/gallery thumbs do not download full 1920px masters.
- Existing WebP screenshots remain **DIRECT**.

## Width clamp

Requested GENERATE widths larger than the source clamp to intrinsic width (deduped). Example: 1024px Montana PNG → `[720, 1024]` lightbox-capable srcSet.

## Route inventory (active)

EN/ES: `/`, `/work`, `/work/[prototypeId]` (12 projects), `/about`, `/services`, `/contact`, `/book-consultation`, `/empezar`, `/referral`, `/privacy`, `/terms`, Insights (`/en/insights` + 3 articles), Recursos (`/es/recursos` + 3 articles). Shared header/footer logos on all.

## Legacy / inactive (do not delete in 6C)

Components present but not mounted on current page experiences: `FeaturedWork`, `WorkCases`, `HeroContent`/`HeroVisual`, `ConsultationVisual`, `AboutStory`, `BuiltAroundBusiness` (homepage uses `HomeExperience` instead). Related `work-*.png` / hero masters remain GENERATE jobs for potential reuse.

## Related inventories

- Phase 6D cleanup candidates: `docs/corevia/COREVIA_SOFTWARE_PHASE6D_CANDIDATES.md`
- Phase 6E external master candidates: `docs/corevia/COREVIA_SOFTWARE_PHASE6E_CANDIDATES.md`
