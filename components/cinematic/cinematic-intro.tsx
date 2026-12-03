"use client";

import { useReducedMotion } from "framer-motion";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  CINEMATIC_END,
  CINEMATIC_FADE_DURATION,
  CINEMATIC_HOMEPAGE_READY_TIMEOUT_MS,
  CINEMATIC_INIT_TIMEOUT_MS,
  CINEMATIC_MOBILE_MAX_WIDTH,
  CINEMATIC_PLAYBACK_MIN_DELTA_SEC,
  CINEMATIC_PLAYBACK_RATE,
  CINEMATIC_PLAYBACK_VERIFY_MS,
  CINEMATIC_SCROLL_SECONDS_PER_100PX,
  CINEMATIC_CROSSFADE_EASING,
  CINEMATIC_TOUCH_MAX_DELTA_PX,
  CINEMATIC_TOUCH_SECONDS_PER_100PX,
  clampCinematicTime,
  getCinematicViewportClass,
  hasCinematicIntroBeenSeen,
  markCinematicIntroSeen,
  resolvePlayableCinematicMedia,
  resolveCrossfadeDurationMs,
  resolveCrossfadeStartSec,
  resolveUsableEndSec,
  shouldBypassCinematicIntro,
  type CinematicMedia,
  type CinematicViewportClass,
} from "@/lib/cinematic";
import { cn } from "@/lib/utils";

/**
 * State machine (modes never mix timelines):
 * boot → initializing → autoplay → website
 * website ↔ cinematic (bidirectional scrub after first completion)
 * | skipped
 *
 * MODE 1 AUTOPLAY: native video.play() from 0 → video.duration.
 * Scroll is ignored (consumed) so it cannot interrupt the intro.
 * MODE 2 CINEMATIC: after completion only — scroll scrubs currentTime both ways.
 * No second reverse asset. No automatic replay loop.
 */
type IntroPhase =
  | "boot"
  | "initializing"
  | "autoplay"
  | "cinematic"
  | "website"
  | "skipped";

const TOP_SCROLL_EPSILON_PX = 2;
const END_EPSILON_SEC = 0.02;

/** Saved window.scrollY while body is position:fixed (iOS-safe lock). */
let lockedScrollY = 0;

function lockDocumentScroll() {
  const html = document.documentElement;
  const body = document.body;
  if (html.dataset.cinematicScrollLock === "1") return;

  lockedScrollY = window.scrollY || html.scrollTop || 0;
  html.dataset.cinematicScrollLock = "1";
  body.dataset.cinematicScrollLock = "1";
  html.style.overflow = "hidden";
  html.style.overscrollBehavior = "none";
  body.style.overflow = "hidden";
  body.style.overscrollBehavior = "none";
  body.style.position = "fixed";
  body.style.top = `-${lockedScrollY}px`;
  body.style.left = "0";
  body.style.right = "0";
  body.style.width = "100%";
}

function unlockDocumentScroll() {
  const html = document.documentElement;
  const body = document.body;
  if (html.dataset.cinematicScrollLock !== "1") return;

  delete html.dataset.cinematicScrollLock;
  delete body.dataset.cinematicScrollLock;
  html.style.overflow = "";
  html.style.overscrollBehavior = "";
  body.style.overflow = "";
  body.style.overscrollBehavior = "";
  body.style.position = "";
  body.style.top = "";
  body.style.left = "";
  body.style.right = "";
  body.style.width = "";
  window.scrollTo(0, lockedScrollY);
}

function fadeOpacityForTime(time: number, end: number): number {
  const fadeStart = end - CINEMATIC_FADE_DURATION;
  if (time <= fadeStart) return 1;
  if (time >= end) return 0;
  return 1 - (time - fadeStart) / CINEMATIC_FADE_DURATION;
}

function resolveVideoEnd(video: HTMLVideoElement): number {
  if (Number.isFinite(video.duration) && video.duration > 0) {
    return video.duration;
  }
  return CINEMATIC_END;
}

function isPageAtTop(): boolean {
  return (
    (window.scrollY || document.documentElement.scrollTop || 0) <=
    TOP_SCROLL_EPSILON_PX
  );
}

function applyCinematicPlaybackRate(video: HTMLVideoElement) {
  try {
    if (video.defaultPlaybackRate !== CINEMATIC_PLAYBACK_RATE) {
      video.defaultPlaybackRate = CINEMATIC_PLAYBACK_RATE;
    }
    if (video.playbackRate !== CINEMATIC_PLAYBACK_RATE) {
      video.playbackRate = CINEMATIC_PLAYBACK_RATE;
    }
  } catch {
    // Some browsers reject non-1 rates briefly; callers retry on play/metadata.
  }
}

function prepareVideoForMobileAutoplay(video: HTMLVideoElement) {
  // Order matters for iOS Safari: mute + inline attributes before any play().
  video.defaultMuted = true;
  video.muted = true;
  video.volume = 0;
  video.playsInline = true;
  video.setAttribute("muted", "");
  video.setAttribute("playsinline", "true");
  video.setAttribute("webkit-playsinline", "true");
  video.setAttribute("x5-playsinline", "true");
  video.setAttribute("x5-video-player-type", "h5");
  video.setAttribute("x5-video-player-fullscreen", "false");
  video.disablePictureInPicture = true;
  applyCinematicPlaybackRate(video);
}

function waitForEvent(
  target: EventTarget,
  eventName: string,
  timeoutMs: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      target.removeEventListener(eventName, onEvent);
      window.clearTimeout(timer);
    };
    const onEvent = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`timeout:${eventName}`));
    }, timeoutMs);
    target.addEventListener(eventName, onEvent);
  });
}

/** Confirm the timeline actually advances (iOS can resolve play() while frozen). */
function waitForPlaybackProgress(
  video: HTMLVideoElement,
  timeoutMs: number
): Promise<boolean> {
  const start = video.currentTime;
  return new Promise((resolve) => {
    let settled = false;
    let raf = 0;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      video.removeEventListener("timeupdate", onTick);
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      resolve(ok);
    };
    const onTick = () => {
      if (video.currentTime - start >= CINEMATIC_PLAYBACK_MIN_DELTA_SEC) {
        finish(true);
      }
    };
    const poll = () => {
      onTick();
      if (!settled) raf = requestAnimationFrame(poll);
    };
    const timer = window.setTimeout(() => finish(false), timeoutMs);
    video.addEventListener("timeupdate", onTick);
    raf = requestAnimationFrame(poll);
  });
}

/**
 * Resolves once the live homepage underneath the overlay can be revealed
 * without a visible pop-in: document + sub-resources loaded, web fonts ready
 * and two frames painted.
 */
function whenHomepageReady(): Promise<void> {
  const loaded: Promise<void> =
    document.readyState === "complete"
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          window.addEventListener("load", () => resolve(), { once: true });
        });
  const fonts: Promise<void> = document.fonts?.ready
    ? document.fonts.ready.then(
        () => undefined,
        () => undefined
      )
    : Promise.resolve();
  return Promise.all([loaded, fonts]).then(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );
}

function readViewportClass(): CinematicViewportClass {
  if (typeof window === "undefined") return "desktop";
  return getCinematicViewportClass(window.innerWidth);
}

function readShouldBypassCinematic(): boolean {
  if (typeof window === "undefined") return false;
  return shouldBypassCinematicIntro(window.innerWidth, window.innerHeight);
}

/** Phases where native autoplay may still be starting or running. */
function isNativeAutoplayPhase(phase: IntroPhase): boolean {
  return phase === "boot" || phase === "initializing" || phase === "autoplay";
}

/**
 * Full-viewport cinematic overlay for the homepage only.
 *
 * Mode 1 (first load): muted native autoplay 0 → duration. Scroll does not scrub.
 * Mode 2 (afterward): at document top, upward scroll re-enters at duration
 * and scrubs the same MP4 both directions. No second autoplay / no replay loop.
 */
export function CinematicIntro() {
  const reduceMotion = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const reduceMotionRef = useRef(false);
  const phaseRef = useRef<IntroPhase>("boot");
  const touchStartYRef = useRef<number | null>(null);
  const scrubRafRef = useRef<number | null>(null);
  const pendingScrubDeltaRef = useRef(0);
  const introCompletedRef = useRef(false);
  const frameReadyRef = useRef(false);
  const finishingRef = useRef(false);
  const mediaRef = useRef<CinematicMedia | null>(null);
  /** True once the end-of-intro crossfade has been triggered (never twice). */
  const fadeStartedRef = useRef(false);
  const unmountedRef = useRef(false);
  const homepageReadyRef = useRef(false);
  const homepageReadyPromiseRef = useRef<Promise<void> | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const crossfadeCleanupRef = useRef<(() => void) | null>(null);

  const [phase, setPhase] = useState<IntroPhase>("boot");
  const [mounted, setMounted] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const [viewportClass, setViewportClass] =
    useState<CinematicViewportClass | null>(null);
  const [media, setMedia] = useState<CinematicMedia | null>(null);

  const setIntroPhase = useCallback((next: IntroPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const markFrameReady = useCallback(() => {
    if (frameReadyRef.current) return;
    frameReadyRef.current = true;
    setFrameReady(true);
  }, []);

  const skipIntro = useCallback(() => {
    setIntroPhase("skipped");
    unlockDocumentScroll();
    if (scrubRafRef.current != null) {
      cancelAnimationFrame(scrubRafRef.current);
      scrubRafRef.current = null;
    }
    pendingScrubDeltaRef.current = 0;
  }, [setIntroPhase]);

  const syncOverlayVisuals = useCallback((time: number, end: number) => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    // The crossfade transition owns the overlay opacity once it has started.
    if (fadeStartedRef.current && phaseRef.current === "autoplay") return;
    // Autoplay never fades by media time: the final frame is held and the
    // crossfade (see finishAutoplayWithFade) owns the hand-off.
    const autoplaying =
      phaseRef.current === "autoplay" || phaseRef.current === "initializing";
    const opacity = autoplaying ? 1 : fadeOpacityForTime(time, end);
    overlay.style.opacity = String(opacity);
    overlay.style.pointerEvents =
      (phaseRef.current === "cinematic" ||
        phaseRef.current === "autoplay" ||
        phaseRef.current === "initializing") &&
      opacity > 0.001
        ? "auto"
        : "none";
  }, []);

  const enterWebsiteMode = useCallback(() => {
    const video = videoRef.current;
    const overlay = overlayRef.current;
    if (video) {
      const end = resolveVideoEnd(video);
      try {
        video.pause();
        video.currentTime = end;
      } catch {
        // ignore seek errors
      }
    }
    if (overlay) {
      overlay.style.opacity = "0";
      overlay.style.pointerEvents = "none";
    }
    pendingScrubDeltaRef.current = 0;
    introCompletedRef.current = true;
    setIntroPhase("website");
    lockedScrollY = 0;
    unlockDocumentScroll();
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [setIntroPhase]);

  /**
   * The crossfade: the overlay (video layer) fades 1 → 0 over the homepage that
   * is already rendered underneath. One compositor-friendly opacity
   * transition; completion is driven by `transitionend` with a timer fallback.
   * Safe to call repeatedly — it only ever runs once.
   */
  const beginCrossfade = useCallback(() => {
    if (fadeStartedRef.current || introCompletedRef.current) return;
    if (unmountedRef.current || phaseRef.current !== "autoplay") return;
    fadeStartedRef.current = true;
    finishingRef.current = true;

    const overlay = overlayRef.current;
    if (!overlay) {
      enterWebsiteMode();
      return;
    }

    const durationMs = resolveCrossfadeDurationMs(reduceMotionRef.current);
    const timers: number[] = [];
    let completed = false;

    const teardown = () => {
      completed = true;
      timers.forEach((id) => window.clearTimeout(id));
      overlay.removeEventListener("transitionend", onTransitionEnd);
      crossfadeCleanupRef.current = null;
    };
    const complete = () => {
      if (completed) return;
      teardown();
      overlay.style.transition = "";
      enterWebsiteMode();
    };
    function onTransitionEnd(event: TransitionEvent) {
      if (event.target === overlay && event.propertyName === "opacity") {
        complete();
      }
    }
    crossfadeCleanupRef.current = teardown;

    if (durationMs <= 0) {
      complete();
      return;
    }

    // Commit opacity:1 first so the first frame is the untouched video.
    overlay.style.opacity = "1";
    void overlay.offsetWidth;
    overlay.style.transition = `opacity ${durationMs}ms ${CINEMATIC_CROSSFADE_EASING}`;
    overlay.style.opacity = "0";
    overlay.addEventListener("transitionend", onTransitionEnd);

    // Past the midpoint the homepage is predominantly visible: let clicks through.
    timers.push(
      window.setTimeout(() => {
        overlay.style.pointerEvents = "none";
      }, durationMs / 2)
    );
    // Fallback if transitionend never fires (hidden tab, interrupted transition).
    timers.push(window.setTimeout(complete, durationMs + 80));
  }, [enterWebsiteMode]);

  /**
   * Fallback hand-off (the video ran out, or the homepage was not ready when
   * the fade was due): hold the last USABLE frame — never a trailing black
   * frame — until the homepage is ready, then crossfade.
   */
  const finishAutoplayWithFade = useCallback(() => {
    if (finishingRef.current || introCompletedRef.current) return;
    if (phaseRef.current !== "autoplay") return;

    finishingRef.current = true;

    const run = async () => {
      const video = videoRef.current;
      if (video) {
        try {
          video.pause();
        } catch {
          // ignore
        }
        const limit = resolveUsableEndSec(
          mediaRef.current?.usableEndSec,
          resolveVideoEnd(video)
        );
        if (video.currentTime > limit + 0.01) {
          // Already past the last usable frame (ended / throttled tab).
          try {
            video.currentTime = limit;
            await waitForEvent(video, "seeked", 400).catch(() => undefined);
          } catch {
            // ignore
          }
        }
      }
      if (unmountedRef.current) return;

      if (!homepageReadyRef.current) {
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(
            resolve,
            CINEMATIC_HOMEPAGE_READY_TIMEOUT_MS
          );
          holdTimerRef.current = timer;
          (homepageReadyPromiseRef.current ?? Promise.resolve()).then(() => {
            window.clearTimeout(timer);
            resolve();
          });
        });
        holdTimerRef.current = null;
      }
      if (unmountedRef.current || introCompletedRef.current) return;
      beginCrossfade();
    };
    void run();
  }, [beginCrossfade]);

  const enterCinematicMode = useCallback(
    (atTime?: number) => {
      const video = videoRef.current;
      if (!video) return;
      const end = resolveVideoEnd(video);
      const next = clampCinematicTime(atTime ?? video.currentTime, 0, end);
      try {
        video.pause();
        video.currentTime = next;
      } catch {
        // ignore
      }
      markFrameReady();
      lockDocumentScroll();
      setIntroPhase("cinematic");
      syncOverlayVisuals(next, end);
    },
    [markFrameReady, setIntroPhase, syncOverlayVisuals]
  );

  /**
   * Interactive scrubbing — only active after the first autoplay has completed.
   * Bidirectional: scroll up decreases currentTime, scroll down increases it.
   */
  const applyScrubTime = useCallback(
    (nextTime: number) => {
      if (phaseRef.current !== "cinematic") return;
      if (!introCompletedRef.current) return;
      const video = videoRef.current;
      if (!video) return;

      const end = resolveVideoEnd(video);
      const prev = video.currentTime;
      const clamped = clampCinematicTime(nextTime, 0, end);
      const movingForward = clamped > prev;

      if (Math.abs(prev - clamped) > 0.001) {
        try {
          video.currentTime = clamped;
        } catch {
          return;
        }
      }

      syncOverlayVisuals(clamped, end);

      if (movingForward && clamped >= end - END_EPSILON_SEC) {
        enterWebsiteMode();
      }
    },
    [enterWebsiteMode, syncOverlayVisuals]
  );

  const advanceByScrollDelta = useCallback(
    (deltaY: number, secondsPer100px: number) => {
      if (phaseRef.current !== "cinematic") return;
      if (!introCompletedRef.current) return;
      const video = videoRef.current;
      if (!video) return;
      if (deltaY === 0) return;

      const seconds = (deltaY / 100) * secondsPer100px;
      applyScrubTime(video.currentTime + seconds);
    },
    [applyScrubTime]
  );

  const handleScrollIntent = useCallback(
    (deltaY: number, secondsPer100px: number) => {
      const phaseNow = phaseRef.current;

      // Mode 1: consume scroll during autoplay but never scrub / pause.
      // The intro must play through with native video.play() uninterrupted.
      if (phaseNow === "autoplay" || phaseNow === "initializing") {
        return true;
      }

      // Mode 2: bidirectional scrub after the first cinematic completed.
      if (phaseNow === "cinematic") {
        advanceByScrollDelta(deltaY, secondsPer100px);
        return true;
      }

      // Re-entry: only after the initial intro finished. Do NOT autoplay again.
      if (
        phaseNow === "website" &&
        introCompletedRef.current &&
        deltaY < 0 &&
        isPageAtTop()
      ) {
        const video = videoRef.current;
        if (!video) return false;
        const end = resolveVideoEnd(video);
        enterCinematicMode(end);
        advanceByScrollDelta(deltaY, secondsPer100px);
        return true;
      }

      return false;
    },
    [advanceByScrollDelta, enterCinematicMode]
  );

  const queueScrubDelta = useCallback(
    (deltaY: number, secondsPer100px: number) => {
      pendingScrubDeltaRef.current += deltaY;
      if (scrubRafRef.current != null) return;

      scrubRafRef.current = requestAnimationFrame(() => {
        scrubRafRef.current = null;
        const batched = pendingScrubDeltaRef.current;
        pendingScrubDeltaRef.current = 0;
        if (batched === 0) return;
        handleScrollIntent(batched, secondsPer100px);
      });
    },
    [handleScrollIntent]
  );

  useLayoutEffect(() => {
    // Resolve viewport + mount before paint so the <video> can start loading
    // immediately instead of waiting for a post-paint useEffect tick.
    //
    // Session / reduced-motion / mobile-bypass gates run in the same layout
    // pass so phones and returning visitors never paint the black overlay or
    // request cinematic media.
    const prefersReducedMotion = () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const clearMedia = () => {
      mediaRef.current = null;
      setMedia(null);
    };

    const startDesktopIntro = () => {
      const next = readViewportClass();
      const resolved = resolvePlayableCinematicMedia();
      mediaRef.current = resolved;
      setViewportClass(next);
      setMedia(resolved);
      if (phaseRef.current === "skipped" || phaseRef.current === "boot") {
        setIntroPhase("boot");
      }
    };

    const tearDownToSkipped = (persistSeen: boolean) => {
      if (persistSeen) markCinematicIntroSeen();
      const video = videoRef.current;
      if (video) {
        try {
          video.pause();
          video.removeAttribute("src");
          video.load();
        } catch {
          // ignore
        }
      }
      clearMedia();
      setViewportClass(readViewportClass());
      skipIntro();
    };

    const alreadySeen = hasCinematicIntroBeenSeen();
    const bypassMobile = readShouldBypassCinematic();

    setMounted(true);

    if (alreadySeen || prefersReducedMotion() || bypassMobile) {
      clearMedia();
      setViewportClass(readViewportClass());
      setIntroPhase("skipped");
      unlockDocumentScroll();
    } else {
      startDesktopIntro();
    }

    const onResize = () => {
      const bypass = readShouldBypassCinematic();
      setViewportClass(readViewportClass());

      if (bypass) {
        if (
          phaseRef.current === "autoplay" ||
          phaseRef.current === "initializing" ||
          phaseRef.current === "boot" ||
          (phaseRef.current === "skipped" && mediaRef.current)
        ) {
          // Never swap to mobile assets — drop the intro instead.
          tearDownToSkipped(phaseRef.current !== "skipped");
        }
        return;
      }

      // Phone → desktop/tablet (session not seen, motion OK): start desktop intro.
      if (
        phaseRef.current === "skipped" &&
        !hasCinematicIntroBeenSeen() &&
        !prefersReducedMotion() &&
        !mediaRef.current
      ) {
        startDesktopIntro();
      }
    };

    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [setIntroPhase, skipIntro]);

  // Desktop media is stable; only re-assert before intro completes if cleared.
  useLayoutEffect(() => {
    if (!mounted || viewportClass == null) return;
    if (introCompletedRef.current) return;
    if (phaseRef.current === "skipped") return;
    if (readShouldBypassCinematic()) return;
    if (
      phaseRef.current === "autoplay" ||
      phaseRef.current === "cinematic" ||
      phaseRef.current === "website"
    ) {
      return;
    }
    const resolved = resolvePlayableCinematicMedia();
    mediaRef.current = resolved;
    setMedia((prev) => {
      if (
        prev?.video === resolved.video &&
        prev?.poster === resolved.poster &&
        prev?.orientation === resolved.orientation
      ) {
        return prev;
      }
      return resolved;
    });
  }, [mounted, viewportClass]);

  // Kick the browser to fetch the desktop asset ASAP (never mobile).
  useLayoutEffect(() => {
    if (!media?.video) return;
    if (readShouldBypassCinematic()) return;
    if (phaseRef.current === "skipped") return;
    const href = media.video;
    if (document.querySelector(`link[data-cinematic-preload="${href}"]`)) {
      return;
    }
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "video";
    link.href = href;
    link.type = "video/mp4";
    link.media = `(min-width: ${CINEMATIC_MOBILE_MAX_WIDTH}px)`;
    link.setAttribute("data-cinematic-preload", href);
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, [media?.video]);

  // Reduced motion → skip. Media is always resolvable by viewport.
  useEffect(() => {
    if (!mounted || viewportClass == null) return;
    if (reduceMotion === true) {
      skipIntro();
    }
  }, [mounted, viewportClass, reduceMotion, skipIntro]);

  // Prefer a boolean dep so null → false does not tear down a healthy autoplay.
  const preferReducedMotion = reduceMotion === true;
  reduceMotionRef.current = preferReducedMotion;

  // Media init → muted native autoplay through FULL duration → fade into live HTML
  useEffect(() => {
    if (!mounted || !media || preferReducedMotion) return;
    if (
      introCompletedRef.current ||
      phaseRef.current === "skipped" ||
      phaseRef.current === "website" ||
      phaseRef.current === "cinematic"
    ) {
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    finishingRef.current = false;
    // Do not mark sessionStorage until play starts successfully (or we skip).
    setIntroPhase("initializing");
    prepareVideoForMobileAutoplay(video);
    // src + preload="auto" already kick the network — do not call load() here
    // (it aborts and restarts the fetch).

    const dismissAfterAutoplayFailure = () => {
      if (cancelled || introCompletedRef.current) return;
      // Persist so a blocked autoplay does not trap the visitor on retries.
      markCinematicIntroSeen();
      try {
        video.pause();
      } catch {
        // ignore
      }
      skipIntro();
    };

    const onLoadedMetadata = () => {
      prepareVideoForMobileAutoplay(video);
    };

    const onRateChange = () => {
      // Prevent accidental resets to 1× after metadata / play / rerenders.
      applyCinematicPlaybackRate(video);
    };

    const onLoadedData = () => {
      applyCinematicPlaybackRate(video);
      if (video.videoWidth > 0) markFrameReady();
    };

    const onPlaying = () => {
      applyCinematicPlaybackRate(video);
      markFrameReady();
    };

    const onSeeked = () => {
      if (video.videoWidth > 0) markFrameReady();
    };

    const maybeFinishAutoplay = () => {
      if (cancelled) return;
      if (phaseRef.current !== "autoplay") return;
      if (finishingRef.current || introCompletedRef.current) return;
      const end = resolveVideoEnd(video);
      // Always end on the real media duration — never a hardcoded midpoint.
      if (end > 0 && video.currentTime >= end - END_EPSILON_SEC) {
        finishAutoplayWithFade();
      }
    };

    const onEnded = () => {
      if (cancelled) return;
      // Only natural autoplay completion — scrub mode finishes via currentTime.
      if (phaseRef.current !== "autoplay") return;
      finishAutoplayWithFade();
    };

    const onTimeUpdate = () => {
      if (cancelled || phaseRef.current !== "autoplay") return;
      if (finishingRef.current || introCompletedRef.current) return;
      const end = resolveVideoEnd(video);
      syncOverlayVisuals(video.currentTime, end);
      maybeFinishAutoplay();
    };

    const onPause = () => {
      // Keep native Mode-1 autoplay alive until the video ends or finishes.
      // Scroll never takes over during the first intro, so resume any unexpected pause.
      // Defer one frame so intentional finish / skip settle before we decide.
      window.requestAnimationFrame(() => {
        if (cancelled) return;
        if (phaseRef.current !== "autoplay") return;
        if (finishingRef.current || introCompletedRef.current) return;
        if (video.ended) return;
        const end = resolveVideoEnd(video);
        // Near the real duration, finish — do not call play() again.
        if (end > 0 && video.currentTime >= end - END_EPSILON_SEC) {
          finishAutoplayWithFade();
          return;
        }
        prepareVideoForMobileAutoplay(video);
        void video.play().catch(() => undefined);
      });
    };

    const onWaiting = () => {
      if (phaseRef.current === "autoplay") markFrameReady();
    };

    const onStalled = () => {
      // Fail-open via init timeout if playback never recovers.
    };

    const initTimeout = window.setTimeout(() => {
      if (cancelled || introCompletedRef.current) return;

      const phaseNow = phaseRef.current;
      if (
        phaseNow === "website" ||
        phaseNow === "skipped" ||
        phaseNow === "cinematic"
      ) {
        return;
      }

      if (phaseNow === "autoplay") {
        if (video.currentTime < CINEMATIC_PLAYBACK_MIN_DELTA_SEC) {
          dismissAfterAutoplayFailure();
        }
        // Healthy long autoplay — never abort mid-flight at an arbitrary second.
        return;
      }

      dismissAfterAutoplayFailure();
    }, CINEMATIC_INIT_TIMEOUT_MS);

    const ensureStartAtZero = async () => {
      // Only correct a restored near-end position. Do NOT rewind a healthy
      // autoplay that has already advanced a few hundred ms.
      if (!video.ended && video.currentTime <= 0.35) return;

      try {
        video.pause();
        video.currentTime = 0;
        await waitForEvent(video, "seeked", 1200).catch(() => undefined);
      } catch {
        // ignore
      }

      // Only reload when a seek alone cannot recover a cached near-end position.
      if (video.ended || video.currentTime > 0.05) {
        try {
          video.load();
          await waitForEvent(video, "loadedmetadata", 4000).catch(
            () => undefined
          );
          prepareVideoForMobileAutoplay(video);
          video.currentTime = 0;
          await waitForEvent(video, "seeked", 1200).catch(() => undefined);
        } catch {
          // ignore
        }
      }
    };

    const startPlayback = async () => {
      const enterAutoplay = () => {
        // Mark only once muted playback has actually started.
        markCinematicIntroSeen();
        prepareVideoForMobileAutoplay(video);
        markFrameReady();
        lockDocumentScroll();
        setIntroPhase("autoplay");
        syncOverlayVisuals(video.currentTime, resolveVideoEnd(video));
      };

      /** Retry muted inline play; return true only when the timeline is running. */
      const retryMutedPlay = async (attempts = 3) => {
        for (let i = 0; i < attempts; i++) {
          if (cancelled || introCompletedRef.current) return false;
          if (
            !isNativeAutoplayPhase(phaseRef.current) &&
            phaseRef.current !== "initializing"
          ) {
            return false;
          }
          prepareVideoForMobileAutoplay(video);
          try {
            await video.play();
            if (!video.paused) return true;
          } catch {
            // Autoplay may be briefly blocked; retry, then fail open.
          }
          await new Promise<void>((r) => window.setTimeout(r, 200 + i * 200));
        }
        return !video.paused;
      };

      try {
        // Metadata is enough to seek/play — do NOT wait for canplay/canplaythrough.
        if (video.readyState < 1) {
          await Promise.race([
            waitForEvent(video, "loadedmetadata", 5000),
            waitForEvent(video, "loadeddata", 5000),
          ]).catch(() => undefined);
        }
        if (cancelled || introCompletedRef.current) return;
        if (!isNativeAutoplayPhase(phaseRef.current)) return;

        prepareVideoForMobileAutoplay(video);
        await ensureStartAtZero();
        if (cancelled || introCompletedRef.current) return;
        if (!isNativeAutoplayPhase(phaseRef.current)) return;

        // Reveal the first decoded frame as soon as it exists (poster match).
        if (video.readyState >= 2 && video.videoWidth > 0) {
          markFrameReady();
        }

        lockDocumentScroll();

        // Native autoPlay may already be running — do not pause/restart it.
        if (!video.paused && !video.ended && video.currentTime <= 0.35) {
          enterAutoplay();

          const progressedEarly = await waitForPlaybackProgress(
            video,
            CINEMATIC_PLAYBACK_VERIFY_MS
          );
          if (cancelled || introCompletedRef.current) return;
          if (phaseRef.current !== "autoplay") return;
          if (!progressedEarly) {
            const recovered = await retryMutedPlay();
            if (
              !recovered &&
              video.currentTime < CINEMATIC_PLAYBACK_MIN_DELTA_SEC
            ) {
              dismissAfterAutoplayFailure();
            }
          }
          return;
        }

        // Explicit muted play() — required when the autoPlay attribute is ignored.
        prepareVideoForMobileAutoplay(video);
        const playAttempt = video.play();
        if (playAttempt !== undefined) {
          try {
            await Promise.race([
              playAttempt,
              new Promise<never>((_, reject) => {
                window.setTimeout(
                  () => reject(new Error("timeout:play")),
                  CINEMATIC_PLAYBACK_VERIFY_MS
                );
              }),
            ]);
          } catch {
            if (cancelled || introCompletedRef.current) return;
            const recovered = await retryMutedPlay();
            if (!recovered) {
              dismissAfterAutoplayFailure();
              return;
            }
          }
        }
        if (cancelled || introCompletedRef.current) return;
        if (!isNativeAutoplayPhase(phaseRef.current)) {
          return;
        }

        // Guard against browsers that resume near the end after play().
        if (video.ended || video.currentTime > 0.35) {
          await ensureStartAtZero();
          if (cancelled || introCompletedRef.current) return;
          if (!isNativeAutoplayPhase(phaseRef.current)) return;
          prepareVideoForMobileAutoplay(video);
          try {
            await video.play();
          } catch {
            const recovered = await retryMutedPlay();
            if (!recovered) {
              dismissAfterAutoplayFailure();
              return;
            }
          }
        }
        if (cancelled || introCompletedRef.current) return;
        if (!isNativeAutoplayPhase(phaseRef.current)) {
          return;
        }

        if (video.paused) {
          const recovered = await retryMutedPlay();
          if (!recovered) {
            dismissAfterAutoplayFailure();
            return;
          }
        }

        // Enter autoplay only after muted play is running.
        enterAutoplay();

        const progressed = await waitForPlaybackProgress(
          video,
          CINEMATIC_PLAYBACK_VERIFY_MS
        );
        if (cancelled || introCompletedRef.current) return;
        if (phaseRef.current !== "autoplay") return;

        if (!progressed) {
          const recovered = await retryMutedPlay();
          if (
            !recovered &&
            video.currentTime < CINEMATIC_PLAYBACK_MIN_DELTA_SEC
          ) {
            dismissAfterAutoplayFailure();
          }
        }
      } catch {
        if (cancelled || introCompletedRef.current) return;
        try {
          const recovered = await retryMutedPlay();
          if (recovered) {
            enterAutoplay();
            return;
          }
        } catch {
          // fall through to dismiss
        }
        dismissAfterAutoplayFailure();
      }
    };

    const onFatalError = () => {
      if (!cancelled) dismissAfterAutoplayFailure();
    };

    const onPreventFullscreen = (event: Event) => {
      event.preventDefault();
    };

    video.addEventListener("loadedmetadata", onLoadedMetadata);
    video.addEventListener("ratechange", onRateChange);
    video.addEventListener("loadeddata", onLoadedData);
    video.addEventListener("playing", onPlaying);
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("ended", onEnded);
    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("pause", onPause);
    video.addEventListener("waiting", onWaiting);
    video.addEventListener("stalled", onStalled);
    video.addEventListener("error", onFatalError);
    video.addEventListener("webkitbeginfullscreen", onPreventFullscreen);
    void startPlayback();

    return () => {
      cancelled = true;
      window.clearTimeout(initTimeout);
      video.removeEventListener("loadedmetadata", onLoadedMetadata);
      video.removeEventListener("ratechange", onRateChange);
      video.removeEventListener("loadeddata", onLoadedData);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("waiting", onWaiting);
      video.removeEventListener("stalled", onStalled);
      video.removeEventListener("error", onFatalError);
      video.removeEventListener("webkitbeginfullscreen", onPreventFullscreen);
      try {
        video.pause();
      } catch {
        // ignore
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- media object identity; preferReducedMotion avoids null→false remount
  }, [
    mounted,
    media?.video,
    media?.poster,
    preferReducedMotion,
    setIntroPhase,
    syncOverlayVisuals,
    markFrameReady,
    skipIntro,
    finishAutoplayWithFade,
  ]);

  // Homepage readiness + lifecycle cleanup of the crossfade machinery.
  useEffect(() => {
    unmountedRef.current = false;
    const ready = whenHomepageReady();
    homepageReadyPromiseRef.current = ready;
    void ready.then(() => {
      homepageReadyRef.current = true;
    });
    return () => {
      unmountedRef.current = true;
      crossfadeCleanupRef.current?.();
      if (holdTimerRef.current != null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    };
  }, []);

  // Autoplay clock: start the crossfade from the video's own timeline so it
  // overlaps the last playing frames and completes on the last usable frame
  // (never the trailing black frame). `timeupdate` is too coarse (~4 Hz).
  useEffect(() => {
    if (phase !== "autoplay") return;
    const video = videoRef.current;
    if (!video) return;

    let raf = 0;
    const tick = () => {
      if (unmountedRef.current || introCompletedRef.current) return;
      raf = requestAnimationFrame(tick);

      const duration = resolveVideoEnd(video);
      const usableEnd = resolveUsableEndSec(
        mediaRef.current?.usableEndSec,
        duration
      );
      const startAt = resolveCrossfadeStartSec(
        usableEnd,
        video.playbackRate || CINEMATIC_PLAYBACK_RATE,
        resolveCrossfadeDurationMs(reduceMotionRef.current)
      );
      const time = video.currentTime;

      if (
        !fadeStartedRef.current &&
        !finishingRef.current &&
        homepageReadyRef.current &&
        time >= startAt
      ) {
        beginCrossfade();
      }

      if (time >= usableEnd) {
        // Never let playback reach a trailing frame; hold the last usable one.
        if (!video.paused) {
          try {
            video.pause();
          } catch {
            // ignore
          }
        }
        if (!fadeStartedRef.current && !finishingRef.current) {
          finishAutoplayWithFade();
        }
        cancelAnimationFrame(raf);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, beginCrossfade, finishAutoplayWithFade]);

  /**
   * Wheel/touch: during Mode 1 autoplay, consume events so the page stays locked
   * but never scrub. After completion, Mode 2 bidirectional scrub + reverse re-entry.
   */
  useEffect(() => {
    if (
      phase !== "autoplay" &&
      phase !== "cinematic" &&
      phase !== "website"
    ) {
      return;
    }

    const onWheel = (event: WheelEvent) => {
      // Normalize high-res trackpad / mouse wheel deltas into pixel-ish units.
      let deltaY = event.deltaY;
      if (event.deltaMode === 1) deltaY *= 16;
      if (event.deltaMode === 2) deltaY *= 800;

      const consumed = handleScrollIntent(
        deltaY,
        CINEMATIC_SCROLL_SECONDS_PER_100PX
      );
      if (consumed) {
        event.preventDefault();
      }
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      touchStartYRef.current = event.touches[0]?.clientY ?? null;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (touchStartYRef.current == null || event.touches.length !== 1) return;
      const y = event.touches[0]?.clientY;
      if (y == null) return;

      let deltaY = touchStartYRef.current - y;
      touchStartYRef.current = y;
      if (Math.abs(deltaY) < 0.5) return;

      deltaY = Math.max(
        -CINEMATIC_TOUCH_MAX_DELTA_PX,
        Math.min(CINEMATIC_TOUCH_MAX_DELTA_PX, deltaY)
      );

      const phaseNow = phaseRef.current;
      const shouldConsume =
        phaseNow === "autoplay" ||
        phaseNow === "cinematic" ||
        (phaseNow === "website" &&
          introCompletedRef.current &&
          deltaY < 0 &&
          isPageAtTop());

      if (!shouldConsume) return;

      event.preventDefault();

      // Mode 1: lock gestures only — do not scrub while autoplay is running.
      if (phaseNow === "autoplay") return;

      queueScrubDelta(deltaY, CINEMATIC_TOUCH_SECONDS_PER_100PX);
    };

    const onTouchEnd = () => {
      touchStartYRef.current = null;
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      if (scrubRafRef.current != null) {
        cancelAnimationFrame(scrubRafRef.current);
        scrubRafRef.current = null;
      }
      pendingScrubDeltaRef.current = 0;
    };
  }, [phase, handleScrollIntent, queueScrubDelta]);

  useEffect(() => {
    return () => {
      unlockDocumentScroll();
    };
  }, []);

  // Session-skip / reduced-motion: never paint the overlay (avoids black flash).
  if (phase === "skipped" || reduceMotion === true) {
    return null;
  }

  if (!mounted || viewportClass == null) {
    return null;
  }

  // Unknown reduced-motion preference: still mount so media can start.
  // Missing asset → no overlay.
  if (!media) {
    return null;
  }

  const showPosterCover = Boolean(media.poster) && !frameReady;
  const poster = media.poster;

  return (
    <div
      ref={overlayRef}
      aria-hidden
      className={cn(
        "fixed inset-0 z-[80] h-[100dvh] w-full overflow-hidden bg-black",
        phase === "website" ? "pointer-events-none" : "touch-none select-none"
      )}
      style={
        poster
          ? {
              backgroundImage: `url(${poster})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : undefined
      }
      data-cinematic-orientation={media.orientation}
      data-cinematic-viewport={viewportClass}
      data-cinematic-phase={phase}
    >
      <video
        ref={(node) => {
          videoRef.current = node;
          if (node) prepareVideoForMobileAutoplay(node);
        }}
        key={media.video}
        className={cn(
          "absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-200",
          frameReady ? "opacity-100" : "opacity-0"
        )}
        src={media.video}
        poster={poster ?? undefined}
        muted
        autoPlay
        playsInline
        preload="auto"
        controls={false}
        disablePictureInPicture
        disableRemotePlayback
        // Legacy iOS / WeChat inline attributes (React does not map these props).
        {...({
          "webkit-playsinline": "true",
          "x5-playsinline": "true",
          "x5-video-player-type": "h5",
          "x5-video-player-fullscreen": "false",
        } as Record<string, string>)}
      />

      {showPosterCover ? (
        // Explicit image layer: iOS often paints a black <video> over poster=
        // until the first decoded frame.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={poster ?? undefined}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
          draggable={false}
        />
      ) : null}
    </div>
  );
}

// Re-export breakpoint for tests / docs
export { CINEMATIC_MOBILE_MAX_WIDTH };
