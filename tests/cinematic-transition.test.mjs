import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  CINEMATIC_CROSSFADE_EASING,
  CINEMATIC_CROSSFADE_MS,
  resolveCrossfadeDurationMs,
} from "../lib/cinematic.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const intro = read("components/cinematic/cinematic-intro.tsx");
const cinematicLib = read("lib/cinematic.ts");

test("direct crossfade is exactly 1500 ms with ease-in-out sine", () => {
  assert.equal(CINEMATIC_CROSSFADE_MS, 1500);
  assert.equal(resolveCrossfadeDurationMs(false), 1500);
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

test("the overlay itself fades 1 -> 0 once, then hands off cleanly", () => {
  assert.match(intro, /setCrossfading\(true\)/);
  assert.match(intro, /setCrossfading\(false\)/);
  const effect = intro.slice(intro.indexOf("// Direct crossfade"), intro.indexOf("Wheel/touch"));
  assert.match(effect, /overlay\.style\.opacity = "1"/);
  assert.match(effect, /overlay\.style\.opacity = "0"/);
  assert.match(effect, /opacity \$\{durationMs\}ms \$\{CINEMATIC_CROSSFADE_EASING\}/);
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
