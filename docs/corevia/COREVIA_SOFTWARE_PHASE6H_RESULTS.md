# CoreVia Software — Phase 6H results

**Status:** Implemented — mobile cinematic bypass; desktop cinematic preserved.

## Strategy

| Surface | Behavior |
|---|---|
| Phones (`width < 768` Tailwind `md`) | No cinematic overlay, player, poster, or MP4 |
| Phone landscape (`height < 500` and `width < 1024`) | Same bypass (avoids desktop MP4 on rotated phones) |
| Tablet / desktop (`≥ 768` and not phone-landscape) | Existing desktop intro unchanged |

Detection: client `window.innerWidth` / `innerHeight` in `useLayoutEffect` before paint (`shouldBypassCinematicIntro` in `lib/cinematic.ts`). SSR/hydration: `CinematicIntro` returns `null` until mount; mobile never sets media. Preloads: desktop-only links with `media="(min-width: 768px)"`; mobile poster/MP4 `<link rel=preload>` removed.

Mobile archive assets remain on disk (`/cinematic/es/intro-mobile.*`) — not deleted, not requested.

## Desktop preservation

Unchanged: `/cinematic/en/intro.mp4`, poster, autoplay, 500 ms crossfade, session skip key, scrub mode, reduced-motion skip.

## Local verification (post-change)

Browser mobile `390×844 @3x` first visit: **0** cinematic resource requests, **0** `<video>`, homepage hero interactive, **0** `/_next/image`.

Browser desktop `1440×900` first visit: desktop poster + `intro.mp4` requested; overlay `data-cinematic-phase=autoplay` / `viewport=desktop`.

Lighthouse medians vs prior production baseline (local prod build; Lab throttling):

| Metric | Mobile before | Mobile after (median 3) | Desktop before | Desktop after (median 2) |
|---|---:|---:|---:|---:|
| Performance | 0.72 | **0.81** | 0.93 | **0.95** |
| LCP | 7.3 s | **~5.0 s** | 1.7 s | **~1.56 s** |
| FCP | 1.2 s | ~1.21 s | — | ~0.33 s |
| CLS | 0 | 0 | — | ~0.009 |
| TBT | 210 ms | **~88 ms** | — | 0 |
| Speed Index | — | ~1.21 s | — | ~0.64 s |

Mobile Lab network in LH: **0** cinematic URLs. Remaining ~5 s LCP is outside cinematic scope (JS + homepage imagery under throttling). Aspirational 90+ / ≤2.5 s LCP not fully met; further work needs separate approval.
