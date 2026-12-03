import { CINEMATIC_MOBILE_MAX_WIDTH } from "@/lib/cinematic";

const DESKTOP_MIN = `(min-width: ${CINEMATIC_MOBILE_MAX_WIDTH}px)`;

/**
 * Early head preload for the desktop/tablet cinematic only.
 *
 * Phase 6H: mobile cinematic poster/MP4 preloads are intentionally omitted so
 * phones never request those bytes. Media queries keep desktop assets from
 * matching on small viewports; do not reintroduce unconditional mobile links.
 */
export function CinematicPreload() {
  return (
    <>
      <link
        rel="preload"
        as="image"
        href="/cinematic/en/intro-poster.jpg"
        fetchPriority="high"
        media={DESKTOP_MIN}
      />
      <link
        rel="preload"
        as="video"
        href="/cinematic/en/intro.mp4"
        type="video/mp4"
        media={DESKTOP_MIN}
      />
    </>
  );
}
