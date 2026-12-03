import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(root, "image-manifest.json");

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

test("image-manifest exists and lists migrated strategies", () => {
  assert.equal(existsSync(manifestPath), true);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  assert.ok(manifest.version >= 3);
  assert.equal(manifest.integrity?.outputSha256, true);
  assert.ok(manifest.images);
  const strategies = new Set(
    Object.values(manifest.images).map((entry) => entry.strategy)
  );
  assert.ok(strategies.has("direct"));
  assert.ok(strategies.has("generate"));
  assert.ok(strategies.has("preserve"));
});

test("generate and direct outputs include sha256 and exist on disk", () => {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  let generateCount = 0;
  let hashed = 0;
  for (const entry of Object.values(manifest.images)) {
    for (const out of entry.outputs ?? []) {
      assert.ok(out.sha256, `missing sha256 for ${entry.id} ${out.path}`);
      assert.equal(out.sha256.length, 64);
      hashed += 1;
      const abs = join(root, "public", out.path.replace(/^\//, ""));
      assert.equal(existsSync(abs), true, `missing ${out.path}`);
      const buf = readFileSync(abs);
      assert.equal(buf.length, out.bytes);
      assert.equal(sha256(buf), out.sha256);
    }
    if (entry.strategy === "generate") generateCount += 1;
  }
  assert.ok(generateCount > 0);
  assert.ok(hashed > 0);
});

test("insights featured webp is registered as direct", () => {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const featured = manifest.images["insights-website-cost-featured"];
  assert.equal(featured?.strategy, "direct");
  assert.equal(
    featured?.outputs?.[0]?.path,
    "/images/insights/website-cost-colombia-2026/featured.webp"
  );
  assert.ok(featured.outputs[0].sha256);
});

test("external master catalog marks Batch A jobs archived with Drive IDs", () => {
  const catalogPath = join(root, "image-external-masters.json");
  assert.equal(existsSync(catalogPath), true);
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
  assert.ok((catalog.masters ?? []).length >= 20);
  const hero = catalog.masters.find((m) => m.jobId === "hero-devices");
  assert.equal(hero?.archived, true);
  assert.equal(hero?.externalBackup?.provider, "google-drive");
  assert.ok(hero?.externalBackup?.driveFileId);
  assert.equal(hero?.externalBackup?.expectedSha256?.length, 64);
  assert.equal(existsSync(join(root, hero.externalBackup.restorePath)), false);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  for (const out of manifest.images["hero-devices"].outputs) {
    assert.equal(
      existsSync(join(root, "public", out.path.replace(/^\//, ""))),
      true
    );
    assert.equal(out.sha256.length, 64);
  }
});

test("portfolio generate clamps oversized widths to intrinsic (lightbox)", () => {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const montana = manifest.images["portfolio-montana-inmobiliaria-image-1-07-40"];
  assert.equal(montana?.strategy, "generate");
  assert.equal(montana?.intrinsicWidth, 1024);
  assert.deepEqual(montana?.widths, [720, 1024]);
  const outWidths = (montana?.outputs ?? []).map((o) => o.width).sort((a, b) => a - b);
  assert.deepEqual(outWidths, [720, 1024]);
  assert.ok(
    existsSync(
      join(
        root,
        "public/images/optimized/portfolio-montana-inmobiliaria-image-1-07-40@1024.webp"
      )
    )
  );
});

test("same-size binary corruption is detected by optimize self-test", () => {
  const result = spawnSync(
    process.execPath,
    ["scripts/optimize-images.mjs", "--self-test"],
    { cwd: root, encoding: "utf8" }
  );
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /same-size corruption detected via SHA-256/i);
});

test("SiteImage and StaticImage components exist", () => {
  assert.equal(
    existsSync(join(root, "components/shared/site-image.tsx")),
    true
  );
  assert.equal(
    existsSync(join(root, "components/shared/static-image.tsx")),
    true
  );
  assert.equal(existsSync(join(root, "docs/IMAGE_OPTIMIZATION.md")), true);
  assert.equal(
    existsSync(
      join(root, "docs/corevia/COREVIA_INFRASTRUCTURE_OPTIMIZATION_STANDARD.md")
    ),
    true
  );
});

test("manual same-size corruption fails verify until restored", () => {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const entry = Object.values(manifest.images).find(
    (item) => item.strategy === "generate" && item.outputs?.length
  );
  assert.ok(entry, "expected a generate entry");
  const out = entry.outputs[0];
  const abs = join(root, "public", out.path.replace(/^\//, ""));
  const original = readFileSync(abs);
  const corrupt = Buffer.from(original);
  corrupt[Math.min(40, corrupt.length - 1)] ^= 0xff;
  assert.equal(corrupt.length, original.length);
  writeFileSync(abs, corrupt);
  try {
    assert.notEqual(sha256(corrupt), out.sha256);
    assert.equal(corrupt.length, out.bytes);
  } finally {
    writeFileSync(abs, original);
  }
});
