import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  CINEMATIC_CROSSFADE_EASING,
  CINEMATIC_CROSSFADE_MS,
  CINEMATIC_DESKTOP_USABLE_END_SEC,
  CINEMATIC_PLAYBACK_RATE,
  resolveCinematicMedia,
  resolveCrossfadeDurationMs,
  resolveCrossfadeStartSec,
  resolveUsableEndSec,
} from "../lib/cinematic.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const intro = read("components/cinematic/cinematic-intro.tsx");
const cinematicLib = read("lib/cinematic.ts");

test("crossfade is exactly 500 ms with ease-in-out sine", () => {
  assert.equal(CINEMATIC_CROSSFADE_MS, 500);
  assert.equal(resolveCrossfadeDurationMs(false), 500);
  assert.equal(CINEMATIC_CROSSFADE_EASING, "cubic-bezier(0.37, 0, 0.63, 1)");
});

test("reduced motion reveals immediately", () => {
  assert.equal(resolveCrossfadeDurationMs(true), 0);
});

test("no white/black overlay logic or obsolete constants remain", () => {
  const code = (intro + cinematicLib).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.equal(/WHITE|[Vv]eil|whiteVeil|#FFFFFF|#fff\b/.test(code), false);
  assert.equal(/data-cinematic-veil/.test(code), false);
});

test("autoplay holds the final frame; the crossfade owns the hand-off", () => {
  const sync = intro.slice(
    intro.indexOf("const syncOverlayVisuals"),
    intro.indexOf("const enterWebsiteMode")
  );
  assert.match(sync, /autoplaying \? 1 :/);
  assert.equal(/CINEMATIC_FADE_DURATION\}s ease-out/.test(intro), false);
});

test("the crossfade starts before the end of the video, from the video clock", () => {
  // 500 ms of real time at 1.75x = 0.875 s of media time before the usable end.
  assert.equal(CINEMATIC_PLAYBACK_RATE, 1.75);
  assert.ok(
    Math.abs(resolveCrossfadeStartSec(9.9, 1.75) - (9.9 - 0.875)) < 1e-9
  );
  assert.equal(resolveCrossfadeStartSec(0.1, 1.75), 0);
  // Driven by requestAnimationFrame + currentTime, not a bare timeout.
  assert.match(intro, /resolveCrossfadeStartSec\(/);
  assert.match(intro, /requestAnimationFrame\(tick\)/);
  assert.match(intro, /time >= startAt/);
});

test("the trailing black frame of the desktop asset is never shown", () => {
  // The desktop MP4's last frame (#239 @ 9.958 s) is near-black.
  assert.ok(CINEMATIC_DESKTOP_USABLE_END_SEC < 9.958);
  assert.equal(resolveCinematicMedia("desktop").usableEndSec, CINEMATIC_DESKTOP_USABLE_END_SEC);
  assert.equal(resolveUsableEndSec(CINEMATIC_DESKTOP_USABLE_END_SEC, 10), 9.9);
  // Assets without an explicit limit stop just before the real duration.
  assert.ok(resolveUsableEndSec(undefined, 9.96) < 9.96);
  assert.equal(resolveCinematicMedia("mobile").usableEndSec, undefined);
});

test("the overlay itself fades 1 -> 0 once over the live video, then hands off cleanly", () => {
  const fn = intro.slice(
    intro.indexOf("const beginCrossfade"),
    intro.indexOf("const finishAutoplayWithFade")
  );
  assert.match(fn, /fadeStartedRef\.current \|\| introCompletedRef\.current\) return/);
  assert.match(fn, /overlay\.style\.opacity = "1"/);
  assert.match(fn, /overlay\.style\.opacity = "0"/);
  assert.match(fn, /opacity \$\{durationMs\}ms \$\{CINEMATIC_CROSSFADE_EASING\}/);
  assert.match(fn, /pointerEvents = "none"/);
  assert.match(fn, /overlay\.style\.transition = ""/);
  assert.match(fn, /transitionend/);
  assert.match(fn, /enterWebsiteMode\(\)/);
  assert.match(fn, /removeEventListener\("transitionend"/);
  // Only opacity is animated (no layout properties).
  assert.equal(/transition = `(width|height|top|left|transform)/.test(fn), false);
  // The video keeps playing during the fade (not paused by beginCrossfade).
  assert.equal(/\.pause\(\)/.test(fn), false);
  // The held-frame fallback waits for the homepage but is capped.
  assert.match(intro, /CINEMATIC_HOMEPAGE_READY_TIMEOUT_MS/);
  assert.match(intro, /whenHomepageReady/);
});

test("the media-time sync never fights the running transition", () => {
  const sync = intro.slice(
    intro.indexOf("const syncOverlayVisuals"),
    intro.indexOf("const enterWebsiteMode")
  );
  assert.match(sync, /fadeStartedRef\.current && phaseRef\.current === "autoplay"/);
});

test("existing playback, skip and scrub rules are untouched", () => {
  assert.match(intro, /if \(alreadySeen \|\| prefersReduced\)/);
  assert.match(intro, /markCinematicIntroSeen\(\)/);
  assert.match(intro, /dismissAfterAutoplayFailure/);
  assert.match(intro, /CINEMATIC_INIT_TIMEOUT_MS/);
  assert.match(intro, /handleScrollIntent/);
  assert.match(intro, /enterCinematicMode/);
});

test("the intro never touches analytics, consent or history", () => {
  const code = intro.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.equal(/dataLayer|pushGtmEvent|gtag|analytics|history\.(push|replace)State|router\./.test(code), false);
});
