import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  matchRemovedProjectPath,
  renderGonePage,
  REMOVED_PROJECT_SLUGS,
} from "../lib/removed-routes.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(root, p), "utf8");
const SLUG = "dra-lida-uribe-berrio";

// ── Removed project is gone everywhere ───────────────────────────────────────

test("the removed slug is registered for permanent removal", () => {
  assert.ok(REMOVED_PROJECT_SLUGS.includes(SLUG));
});

test("registry no longer contains the project and order stays contiguous", () => {
  const registry = JSON.parse(read("lib/portfolio/registry.data.json"));
  const ids = registry.projects.map((p) => p.id);
  assert.ok(!ids.includes(SLUG));
  assert.equal(ids.length, 12);
  assert.deepEqual(
    registry.projects.map((p) => p.displayOrder).sort((a, b) => a - b),
    Array.from({ length: 12 }, (_, i) => i + 1)
  );
  // Unrelated projects must still be present.
  for (const keep of [
    "montana-inmobiliaria",
    "odontologia-miguel-maya",
    "as-maderas",
    "summit-and-stone",
  ]) {
    assert.ok(ids.includes(keep), `${keep} must remain`);
  }
});

test("no source, message or registry file references the removed project", () => {
  const needles = [SLUG, "Lida Uribe", "dra-lida"];
  const skip = new Set(["node_modules", ".next", ".git", "dist", "test-results"]);
  const hits = [];
  const walk = (dir) => {
    for (const name of readdirSync(join(root, dir))) {
      if (skip.has(name)) continue;
      const rel = join(dir, name);
      const abs = join(root, rel);
      if (statSync(abs).isDirectory()) {
        walk(rel);
      } else if (/\.(ts|tsx|mjs|json|md|css)$/.test(name)) {
        // The slug list + this test legitimately mention the slug.
        if (rel === "lib/removed-routes.ts" || rel === "tests/portfolio-removal.test.mjs") continue;
        const text = readFileSync(abs, "utf8");
        if (needles.some((n) => text.includes(n))) hits.push(rel);
      }
    }
  };
  for (const dir of ["app", "components", "lib", "messages", "scripts", "tests", "public"]) {
    walk(dir);
  }
  assert.deepEqual(hits, []);
});

test("project assets and gallery manifest were deleted", () => {
  assert.equal(existsSync(join(root, "public/images/portfolio", SLUG)), false);
  assert.equal(existsSync(join(root, "dra-lida-gallery-manifest.json")), false);
});

test("home grid, messages and validator no longer list the project", () => {
  assert.doesNotMatch(read("components/sections/home/home-project-grid.tsx"), new RegExp(SLUG));
  for (const locale of ["en", "es"]) {
    const home = JSON.parse(read(`messages/${locale}.json`)).Home.projects;
    assert.equal(home.categories[SLUG], undefined);
    assert.equal(home.blurbs[SLUG], undefined);
    // every remaining home card still has copy
    for (const id of Object.keys(home.categories)) assert.ok(home.blurbs[id], `${locale}:${id}`);
  }
  assert.doesNotMatch(read("scripts/validate-portfolio-assets.mjs"), new RegExp(SLUG));
});

// ── 410 Gone handling ────────────────────────────────────────────────────────

test("removed project URLs resolve to a Gone locale in EN, ES and bare paths", () => {
  assert.equal(matchRemovedProjectPath(`/en/work/${SLUG}`), "en");
  assert.equal(matchRemovedProjectPath(`/es/work/${SLUG}`), "es");
  assert.equal(matchRemovedProjectPath(`/work/${SLUG}`), "en");
  assert.equal(matchRemovedProjectPath(`/es/work/${SLUG}/`), "es");
  assert.equal(matchRemovedProjectPath(`/es/work/${SLUG.toUpperCase()}`), "es");
});

test("other portfolio URLs are never treated as removed", () => {
  for (const path of [
    "/en/work",
    "/es/work",
    "/en/work/montana-inmobiliaria",
    "/es/work/odontologia-miguel-maya",
    "/en/work/as-maderas",
    "/en/services",
    "/",
    `/en/blog/${SLUG}`,
    `/en/work-${SLUG}`,
  ]) {
    assert.equal(matchRemovedProjectPath(path), null, path);
  }
});

test("the Gone page is bilingual, noindex, script-free and links to the portfolio", () => {
  const en = renderGonePage("en");
  const es = renderGonePage("es");
  assert.match(en, /<html lang="en">/);
  assert.match(es, /<html lang="es">/);
  assert.match(en, /href="\/en\/work"/);
  assert.match(es, /href="\/es\/work"/);
  assert.match(en, /noindex/);
  for (const page of [en, es]) {
    assert.doesNotMatch(page, /<script/i);
    assert.doesNotMatch(page, /googletagmanager|gtag|dataLayer/i);
  }
});

test("middleware answers 410 for removed projects before i18n routing", () => {
  const mw = read("middleware.ts");
  assert.match(mw, /status: 410/);
  assert.ok(mw.indexOf("matchRemovedProjectPath") < mw.indexOf("intlMiddleware(request)"));
});

test("hard-coded project counts in copy match the registry (12)", () => {
  const en = JSON.parse(read("messages/en.json")).Home.projects.title;
  const es = JSON.parse(read("messages/es.json")).Home.projects.title;
  assert.match(en, /Twelve businesses\..*Twelve different solutions\./);
  assert.match(es, /Doce negocios\..*Doce soluciones distintas\./);
  assert.match(en, /<accent>Custom built\.<\/accent>/);
  assert.match(es, /A la <accent>medida\.<\/accent>/);
  assert.doesNotMatch(en + es, /Thirteen|Trece/);
});

// ── Grid balance ─────────────────────────────────────────────────────────────

test("grids give a trailing odd card the full row (no orphan)", () => {
  const home = read("components/sections/home/home-project-grid.tsx");
  assert.match(home, /projects\.length % 2 === 1 && index === projects\.length - 1/);
  assert.match(home, /sm:col-span-2/);
  const work = read("components/sections/work/work-portfolio.tsx");
  assert.match(work, /pairedCount % 2 === 1 && index === filtered\.length - 1/);
  assert.match(work, /isWide && "md:col-span-2"/);
});

// ── Contact email recipient + logging ────────────────────────────────────────

test("notification recipient defaults to the new address and the old one is gone", () => {
  const route = read("app/api/inquiry/route.ts");
  assert.match(route, /INQUIRY_NOTIFY_EMAIL\?\.trim\(\) \|\| "coreviasoftware1@gmail\.com"/);
  assert.match(read(".env.example"), /^INQUIRY_NOTIFY_EMAIL=coreviasoftware1@gmail\.com$/m);
  for (const file of [
    "app/api/inquiry/route.ts",
    ".env.example",
    "scripts/send-test-inquiry-email.mts",
    "lib/inquiry-email.ts",
  ]) {
    assert.doesNotMatch(read(file), /danielsernab/i, file);
  }
});

test("the Resend sender default is unchanged", () => {
  assert.match(
    read("app/api/inquiry/route.ts"),
    /INQUIRY_FROM_EMAIL\?\.trim\(\) \|\| "Corevia Inquiries <onboarding@resend\.dev>"/
  );
});

test("no API key material or recipient is logged", () => {
  for (const file of ["app/api/inquiry/route.ts", "scripts/send-test-inquiry-email.mts"]) {
    const src = read(file);
    assert.doesNotMatch(src, /maskedKey|masked\b/, file);
    assert.doesNotMatch(src, /apiKey\.slice|apiKey\.length/, file);
    assert.doesNotMatch(src, /\$\{apiKey/, file);
  }
  const route = read("app/api/inquiry/route.ts");
  // no log line interpolates the recipient or sender
  for (const line of route.split("\n").filter((l) => /console\.(log|warn|error)/.test(l))) {
    assert.doesNotMatch(line, /\$\{(to|from)\}/, line);
  }
});
