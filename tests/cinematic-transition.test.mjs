import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  CINEMATIC_WHITE_COLOR,
  CINEMATIC_WHITE_EASING,
  CINEMATIC_WHITE_FADE_OUT_MS,
  CINEMATIC_WHITE_REVEAL_MS,
  resolveWhiteCrossfadeTimings,
} from "../lib/cinematic.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const intro = read("components/cinematic/cinematic-intro.tsx");

test("white crossfade is ~3 s: 1.5 s fade to white + 1.5 s reveal, pure #FFFFFF", () => {
  assert.equal(CINEMATIC_WHITE_COLOR, "#FFFFFF");
  assert.equal(CINEMATIC_WHITE_FADE_OUT_MS, 1500);
  assert.equal(CINEMATIC_WHITE_REVEAL_MS, 1500);
  assert.deepEqual(resolveWhiteCrossfadeTimings(false), {
    fadeOutMs: 1500,
    revealMs: 1500,
    totalMs: 3000,
  });
  // Continuous ease-in-out sine on both halves (no linear/ease-out hard edges).
  assert.equal(CINEMATIC_WHITE_EASING, "cubic-bezier(0.37, 0, 0.63, 1)");
});

test("reduced motion gets a substantially shorter crossfade", () => {
  const reduced = resolveWhiteCrossfadeTimings(true);
  assert.ok(reduced.totalMs <= 300, `reduced total ${reduced.totalMs}`);
  assert.ok(reduced.totalMs < resolveWhiteCrossfadeTimings(false).totalMs / 5);
});

test("autoplay no longer fades the overlay by media time; the veil owns the hand-off", () => {
  const sync = intro.slice(
    intro.indexOf("const syncOverlayVisuals"),
    intro.indexOf("const enterWebsiteMode")
  );
  assert.match(sync, /autoplaying/);
  assert.match(sync, /autoplaying \? 1 :/);
  // The old abrupt 0.23 s ease-out hand-off is gone.
  assert.equal(/CINEMATIC_FADE_DURATION\}s ease-out/.test(intro), false);
  assert.equal(/Math\.round\(CINEMATIC_FADE_DURATION \* 1000\)/.test(intro), false);
});

test("the veil exists only during the crossfade and is removed afterwards", () => {
  assert.match(intro, /\{whiteVeil \? \(/);
  assert.match(intro, /setWhiteVeil\(true\)/);
  assert.match(intro, /setWhiteVeil\(false\)/);
  // Overlay never blocks input once the reveal starts, and is cleaned up at the end.
  const effect = intro.slice(intro.indexOf("// White crossfade"), intro.indexOf("Wheel/touch"));
  assert.match(effect, /pointerEvents = "none"/);
  assert.match(effect, /overlay\.style\.transition = ""/);
  assert.match(effect, /enterWebsiteMode\(\)/);
  // Only opacity is animated (no layout properties).
  assert.equal(/transition = `(width|height|top|left|transform)/.test(effect), false);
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
