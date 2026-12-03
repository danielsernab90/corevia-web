/**
 * Homepage cinematic intro — timing, viewport breakpoints, and asset paths.
 * Video selection is device-based only (not locale).
 */

/** Nominal total intro duration fallback when media duration is not yet known. */
export const CINEMATIC_END = 10.0;

/**
 * HTML video playbackRate for the first-session intro autoplay.
 * 1.75 = 1.75× the original authored timeline (source asset unchanged).
 */
export const CINEMATIC_PLAYBACK_RATE = 1.75;

/**
 * sessionStorage key: intro already started (or completed) in this browser tab session.
 * Shared across locales and devices so EN ↔ ES and Home revisits do not replay.
 */
export const CINEMATIC_INTRO_SEEN_KEY = "corevia_intro_seen_v1";

/**
 * Opacity fade when leaving the cinematic into live HTML.
 * Base handoff was ~0.4s; scaled by 1 / PLAYBACK_RATE so the CSS transition
 * matches the faster intro pacing.
 */
export const CINEMATIC_FADE_DURATION = 0.4 / CINEMATIC_PLAYBACK_RATE;

/**
 * Crossfade at the end of the FIRST (autoplay) intro.
 *
 * The homepage is already rendered underneath the overlay. The overlay (video
 * layer) fades 1 → 0 over this duration while the video is STILL PLAYING its
 * last frames, so the video and the homepage visibly overlap. The fade is
 * scheduled from the video's own clock (see `resolveCrossfadeStartSec`) so it
 * finishes on the last usable frame. There is no intermediate colour layer.
 * One ease-in-out sine curve for the full duration.
 *
 * History: 3 s white veil → 1.5 s direct crossfade (after the video ended,
 * starting from a black trailing frame) → 0.5 s overlapping crossfade.
 */
export const CINEMATIC_CROSSFADE_MS = 500;
/** easeInOutSine as a CSS cubic-bezier. */
export const CINEMATIC_CROSSFADE_EASING = "cubic-bezier(0.37, 0, 0.63, 1)";
/** prefers-reduced-motion (only reachable if toggled mid-intro): reveal immediately. */
export const CINEMATIC_CROSSFADE_REDUCED_MS = 0;

export function resolveCrossfadeDurationMs(reducedMotion: boolean): number {
  return reducedMotion ? CINEMATIC_CROSSFADE_REDUCED_MS : CINEMATIC_CROSSFADE_MS;
}

/**
 * Last media time (seconds) that is safe to show. The desktop asset ends on a
 * single near-black frame (frame 239 at 9.958 s, mean luma ≈ 9) — anything
 * after this point must never be visible. `undefined` = the asset has no
 * trailing junk, so only the final frame interval is excluded.
 */
export const CINEMATIC_DESKTOP_USABLE_END_SEC = 9.9;

/** Spare time kept below the real duration when an asset has no explicit limit. */
export const CINEMATIC_DEFAULT_END_GUARD_SEC = 0.06;

/**
 * Upper bound on how long the final usable frame is held while the homepage
 * finishes loading before the crossfade starts anyway.
 */
export const CINEMATIC_HOMEPAGE_READY_TIMEOUT_MS = 4000;

/** The last media time that may be displayed for an asset of `duration` s. */
export function resolveUsableEndSec(
  usableEndSec: number | undefined,
  duration: number
): number {
  const fallback = Math.max(0, duration - CINEMATIC_DEFAULT_END_GUARD_SEC);
  if (usableEndSec == null) return fallback;
  return Math.min(usableEndSec, fallback);
}

/**
 * Media time at which the crossfade must begin so that — at `playbackRate` —
 * it completes exactly when playback reaches `usableEndSec`.
 */
export function resolveCrossfadeStartSec(
  usableEndSec: number,
  playbackRate: number,
  crossfadeMs: number = CINEMATIC_CROSSFADE_MS
): number {
  const lead = (crossfadeMs / 1000) * Math.max(playbackRate, 0.01);
  return Math.max(0, usableEndSec - lead);
}

/**
 * Scroll sensitivity: how many seconds of video progress per 100px of scroll delta.
 * Higher = reaches the end with less scrolling.
 */
export const CINEMATIC_SCROLL_SECONDS_PER_100PX = 0.55;

/**
 * Touch scrub sensitivity (mobile). Slightly higher than wheel so a normal
 * swipe can finish the remaining timeline without extreme finger travel.
 */
export const CINEMATIC_TOUCH_SECONDS_PER_100PX = 0.85;

/** Clamp a single touchmove sample so one event cannot jump the timeline. */
export const CINEMATIC_TOUCH_MAX_DELTA_PX = 48;

/**
 * Max time to wait for the first painted cinematic frame before falling back
 * to the normal homepage (avoids permanent black-screen lock on mobile).
 */
export const CINEMATIC_INIT_TIMEOUT_MS = 12000;

/**
 * After play() resolves, require currentTime to advance within this window.
 * iOS Safari can resolve play() while the timeline stays frozen.
 */
export const CINEMATIC_PLAYBACK_VERIFY_MS = 2500;

/** Minimum currentTime delta that counts as real playback progress. */
export const CINEMATIC_PLAYBACK_MIN_DELTA_SEC = 0.05;

/**
 * Tailwind `md` (768px). Widths strictly below this are phone / small-mobile.
 * Tablet and desktop (≥ 768px) keep the landscape cinematic unless phone-landscape
 * heuristics apply (see `shouldBypassCinematicIntro`).
 *
 * Phase 6H: phones bypass the cinematic entirely (no overlay, no media requests).
 * Desktop/tablet behavior is unchanged.
 */
export const CINEMATIC_MOBILE_MAX_WIDTH = 768;

/**
 * Phone-landscape heuristic: short CSS height with a sub-laptop width.
 * Catches phones rotated to landscape (width often ≥ 768) without treating
 * iPad / desktop landscape as mobile.
 */
export const CINEMATIC_PHONE_LANDSCAPE_MAX_HEIGHT = 500;
export const CINEMATIC_PHONE_LANDSCAPE_MAX_WIDTH = 1024;

export type CinematicViewportClass = "mobile" | "desktop";

export type CinematicMedia = {
  video: string;
  poster: string | null;
  /** Portrait 9:16 asset designed for phone viewports. */
  orientation: "landscape" | "portrait";
  /** Last safe media time (s); later frames (e.g. a trailing black frame) are never shown. */
  usableEndSec?: number;
};

/** Shared desktop/tablet landscape intro (used for /en and /es). */
const DESKTOP_INTRO: CinematicMedia = {
  video: "/cinematic/en/intro.mp4",
  poster: "/cinematic/en/intro-poster.jpg",
  orientation: "landscape",
  usableEndSec: CINEMATIC_DESKTOP_USABLE_END_SEC,
};

/**
 * Retained on disk for archive / possible future use. Phase 6H does **not**
 * preload, mount, or play this asset — mobile bypasses the intro entirely.
 */
export const MOBILE_CINEMATIC_ARCHIVE: CinematicMedia = {
  video: "/cinematic/es/intro-mobile.mp4",
  poster: "/cinematic/es/intro-mobile-poster.jpg",
  orientation: "portrait",
};

/** Classify a viewport width into phone vs tablet/desktop cinematic buckets. */
export function getCinematicViewportClass(
  width: number
): CinematicViewportClass {
  return width < CINEMATIC_MOBILE_MAX_WIDTH ? "mobile" : "desktop";
}

/**
 * Phase 6H — whether this viewport must skip the cinematic (no player, no
 * poster/MP4 network requests). Phones in portrait and landscape bypass;
 * tablets and desktops do not.
 */
export function shouldBypassCinematicIntro(
  width: number,
  height?: number
): boolean {
  if (width < CINEMATIC_MOBILE_MAX_WIDTH) return true;
  const h =
    height ??
    (typeof window !== "undefined" ? window.innerHeight : Number.POSITIVE_INFINITY);
  if (
    Number.isFinite(h) &&
    h > 0 &&
    h < CINEMATIC_PHONE_LANDSCAPE_MAX_HEIGHT &&
    width < CINEMATIC_PHONE_LANDSCAPE_MAX_WIDTH
  ) {
    return true;
  }
  return false;
}

/**
 * Resolve cinematic media by viewport class. Phase 6H: mobile assets remain on
 * disk for archive only — callers must not mount/play them. Live intro uses
 * desktop media exclusively after `shouldBypassCinematicIntro` is false.
 */
export function resolveCinematicMedia(
  viewportClass: CinematicViewportClass
): CinematicMedia {
  return viewportClass === "mobile" ? MOBILE_CINEMATIC_ARCHIVE : DESKTOP_INTRO;
}

/** Desktop/tablet playable intro (the only media used after Phase 6H). */
export function resolvePlayableCinematicMedia(): CinematicMedia {
  return DESKTOP_INTRO;
}

/** Whether this viewport size should attempt a cinematic intro. */
export function hasCinematicIntro(width: number, height?: number): boolean {
  return !shouldBypassCinematicIntro(width, height);
}

/** @deprecated Prefer resolveCinematicMedia — kept for narrow call sites. */
export function getCinematicIntroSrc(
  viewportClass: CinematicViewportClass = "desktop"
): string {
  return resolveCinematicMedia(viewportClass).video;
}

/** @deprecated Prefer resolveCinematicMedia */
export function getCinematicIntroPoster(
  viewportClass: CinematicViewportClass = "desktop"
): string | null {
  return resolveCinematicMedia(viewportClass).poster;
}

/** Clamp helper for scrubbing within [min, max]. */
export function clampCinematicTime(
  time: number,
  min = 0,
  max = CINEMATIC_END
): number {
  return Math.min(max, Math.max(min, time));
}

/** True when this browser session has already started the homepage intro. */
export function hasCinematicIntroBeenSeen(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(CINEMATIC_INTRO_SEEN_KEY) === "1";
  } catch {
    // Private mode / blocked storage — treat as unseen and fail open.
    return false;
  }
}

/**
 * Persist that this session has handled the intro (successful start or graceful skip).
 * Call only after playback begins successfully, or when autoplay is blocked and the
 * overlay is dismissed — never before the first play() attempt settles.
 */
export function markCinematicIntroSeen(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(CINEMATIC_INTRO_SEEN_KEY, "1");
  } catch {
    // Ignore quota / privacy errors — intro still plays this visit.
  }
}
