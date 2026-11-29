#!/usr/bin/env node
/**
 * Phase 1 integrity check: registry paths, covers, and 60-file account.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const registry = JSON.parse(
  readFileSync(join(root, "lib/portfolio/registry.data.json"), "utf8")
);
const manifest = readFileSync(
  join(root, "reference/redesign-v2/asset-manifest.csv"),
  "utf8"
)
  .trim()
  .split("\n")
  .slice(1)
  .filter(Boolean);

const expectedCounts = {
  "summit-and-stone": 16,
  "cotinga-hotel-spa": 14,
  "dixie-remodeling": 10,
  "perritos-gourmet": 8,
  "la-gallinita": 12,
  "montana-inmobiliaria": 8,
  "odontologia-miguel-maya": 7,
  "dra-lida-uribe-berrio": 6,
  "as-maderas": 7,
  "glamping-el-paraiso": 4,
  "cremebrulee": 5,
  "cgs-operations-hub": 3,
  "ath-fitness": 3,
};
const expectedProjectTotal = Object.keys(expectedCounts).length;
const expectedScreenshotTotal = Object.values(expectedCounts).reduce(
  (sum, count) => sum + count,
  0
);

const errors = [];
const seenAssetIds = new Set();
const seenOriginals = new Set();

if (registry.projects.length !== expectedProjectTotal) {
  errors.push(
    `Expected ${expectedProjectTotal} projects, got ${registry.projects.length}`
  );
}

if (manifest.length !== 60) {
  errors.push(`Expected 60 redesign-v2 manifest rows, got ${manifest.length}`);
}

let screenshotTotal = 0;

for (const project of registry.projects) {
  const expected = expectedCounts[project.id];
  if (expected == null) {
    errors.push(`Unexpected project id: ${project.id}`);
    continue;
  }
  if (project.screenshots.length !== expected) {
    errors.push(
      `${project.id}: expected ${expected} screenshots, got ${project.screenshots.length}`
    );
  }

  const coverPath = join(root, "public", project.coverImage.replace(/^\//, ""));
  if (!existsSync(coverPath)) {
    errors.push(`Missing cover: ${project.coverImage}`);
  }

  const coverShot = project.screenshots.find(
    (shot) => shot.assetId === project.coverAssetId
  );
  if (!coverShot) {
    errors.push(`${project.id}: coverAssetId ${project.coverAssetId} not in screenshots`);
  }

  if (!project.demo?.url) {
    errors.push(`${project.id}: missing demo URL`);
  }

  for (const shot of project.screenshots) {
    screenshotTotal += 1;
    if (seenAssetIds.has(shot.assetId)) {
      errors.push(`Duplicate assetId: ${shot.assetId}`);
    }
    seenAssetIds.add(shot.assetId);

    if (seenOriginals.has(shot.exactOriginalFilename)) {
      errors.push(`Duplicate original filename: ${shot.exactOriginalFilename}`);
    }
    seenOriginals.add(shot.exactOriginalFilename);

    const abs = join(root, "public", shot.src.replace(/^\//, ""));
    if (!existsSync(abs)) {
      errors.push(`Missing file: ${shot.src}`);
    }
  }
}

if (screenshotTotal !== expectedScreenshotTotal) {
  errors.push(
    `Expected ${expectedScreenshotTotal} registry screenshots, got ${screenshotTotal}`
  );
}

// --- Ordering: unique + contiguous displayOrder; Summit & Stone stays flagship.
const orders = registry.projects
  .map((project) => project.displayOrder)
  .sort((a, b) => a - b);
orders.forEach((order, index) => {
  if (order !== index + 1) {
    errors.push(`displayOrder must be unique and contiguous (got ${orders})`);
  }
});
const byOrder = (n) => registry.projects.find((p) => p.displayOrder === n);
if (byOrder(1)?.id !== "summit-and-stone") {
  errors.push("Summit & Stone must remain the flagship (displayOrder 1)");
}

// --- Bilingual completeness for every project.
const bilingual = (value) =>
  value && typeof value.en === "string" && value.en.trim() && typeof value.es === "string" && value.es.trim();
for (const project of registry.projects) {
  for (const key of ["name", "industry", "eyebrow", "shortDescription", "detailedDescription", "caseStudySummary"]) {
    if (!bilingual(project[key])) errors.push(`${project.id}: ${key} missing en/es`);
  }
  for (const feature of project.featureHighlights) {
    if (!bilingual(feature)) errors.push(`${project.id}: featureHighlight missing en/es`);
  }
  for (const shot of project.screenshots) {
    if (!bilingual(shot.alt)) errors.push(`${project.id}/${shot.assetId}: alt missing en/es`);
  }
}

// --- CGS Operations Hub registration.
const cgs = registry.projects.find((p) => p.id === "cgs-operations-hub");
if (!cgs) {
  errors.push("cgs-operations-hub is not registered");
} else {
  if (cgs.displayOrder !== 2) errors.push("cgs-operations-hub must be displayOrder 2");
  if (JSON.stringify(cgs.categoryTags) !== JSON.stringify(["software"])) {
    errors.push("cgs-operations-hub must be tagged software only");
  }
  if (cgs.demo.url !== "https://cgs-operations.vercel.app") {
    errors.push(`cgs-operations-hub demo URL is ${cgs.demo.url}`);
  }
  if (cgs.name.en !== "CGS Operations Hub" || cgs.name.es !== "CGS Operations Hub") {
    errors.push("cgs-operations-hub name must be identical in EN and ES");
  }
  if (!cgs.capabilities || cgs.capabilities.length !== 10) {
    errors.push("cgs-operations-hub must list 10 capabilities");
  } else {
    for (const capability of cgs.capabilities) {
      if (!bilingual(capability.title) || !bilingual(capability.description)) {
        errors.push("cgs-operations-hub capability missing en/es");
      }
    }
  }
  if (!/QuickBooks/.test(cgs.demo.disclaimer.en) || !/QuickBooks/.test(cgs.demo.disclaimer.es)) {
    errors.push("cgs-operations-hub demo disclaimer must state the QuickBooks limitation");
  }
  const claimText = JSON.stringify(cgs).replace(/"src":"[^"]*"/g, "");
  for (const pattern of [/\d+\s?%/, /\bsav(e|ed|es|ings)\b/i, /ahorr/i, /\bcertif/i]) {
    // The only percentages allowed would be inside screenshots, never in copy.
    if (pattern.test(claimText)) errors.push(`cgs-operations-hub copy matches unsupported-claim pattern ${pattern}`);
  }

  const captions = readFileSync(join(root, "lib/portfolio/shot-captions.ts"), "utf8");
  for (const shot of cgs.screenshots) {
    const key = `"${shot.assetId}"`;
    if (captions.split(key).length - 1 < 2) {
      errors.push(`${shot.assetId}: missing title and description in shot-captions.ts`);
    }
  }
  const grid = readFileSync(join(root, "components/sections/home/home-project-grid.tsx"), "utf8");
  if (!grid.includes(`"${cgs.id}"`)) errors.push("cgs-operations-hub missing from home grid");
  for (const locale of ["en", "es"]) {
    const messages = JSON.parse(readFileSync(join(root, `messages/${locale}.json`), "utf8"));
    const home = messages.Home.projects;
    if (!home.categories[cgs.id] || !home.blurbs[cgs.id]) {
      errors.push(`${locale}: Home.projects category/blurb missing for ${cgs.id}`);
    }
  }
}

// --- ATH Fitness registration.
const ath = registry.projects.find((p) => p.id === "ath-fitness");
if (!ath) {
  errors.push("ath-fitness is not registered");
} else {
  if (JSON.stringify(ath.categoryTags) !== JSON.stringify(["websites"])) {
    errors.push("ath-fitness must be tagged websites only");
  }
  if (ath.demo.url !== "https://ath-fitness.vercel.app") {
    errors.push(`ath-fitness demo URL is ${ath.demo.url}`);
  }
  if (ath.demo.ctaLabel?.en !== "Visit Live Website" || ath.demo.ctaLabel?.es !== "Visitar sitio web") {
    errors.push("ath-fitness demo ctaLabel must be Visit Live Website / Visitar sitio web");
  }
  if (ath.featureHighlights.length !== 7) errors.push("ath-fitness must list 7 features");
  if (ath.screenshots[0]?.assetId !== ath.coverAssetId) {
    errors.push("ath-fitness hero must be the cover and first screenshot");
  }
  const captions = readFileSync(join(root, "lib/portfolio/shot-captions.ts"), "utf8");
  for (const shot of ath.screenshots) {
    if (!captions.includes(`"${shot.assetId}"`)) errors.push(`${shot.assetId}: missing caption`);
  }
  const grid = readFileSync(join(root, "components/sections/home/home-project-grid.tsx"), "utf8");
  if (!grid.includes(`"${ath.id}"`)) errors.push("ath-fitness missing from home grid");
  for (const locale of ["en", "es"]) {
    const home = JSON.parse(readFileSync(join(root, `messages/${locale}.json`), "utf8")).Home.projects;
    if (!home.categories[ath.id] || !home.blurbs[ath.id]) {
      errors.push(`${locale}: Home.projects category/blurb missing for ${ath.id}`);
    }
  }
}

// --- Work hero/meta counts must be derived, never hardcoded.
for (const locale of ["en", "es"]) {
  const messages = JSON.parse(readFileSync(join(root, `messages/${locale}.json`), "utf8"));
  for (const [label, text] of [
    ["Work.meta.description", messages.Work.meta.description],
    ["Work.hero.description", messages.Work.hero.description],
  ]) {
    if (!text.includes("{count}")) errors.push(`${locale}: ${label} must use {count}`);
    if (/\b(five|six|cinco|seis|eleven|once|twelve|doce)\b/i.test(text)) {
      errors.push(`${locale}: ${label} contains a hardcoded count word`);
    }
  }
}

if (errors.length) {
  console.error("Portfolio asset validation FAILED:");
  for (const error of errors) {
    console.error(`  - ${error}`);
  }
  process.exit(1);
}

console.log("Portfolio asset validation OK");
console.log(`  projects: ${registry.projects.length}`);
console.log(`  screenshots: ${screenshotTotal}`);
console.log(`  covers: ${registry.projects.length}`);
console.log(
  `  demos: ${registry.projects.map((p) => p.demo.url).join(", ")}`
);
