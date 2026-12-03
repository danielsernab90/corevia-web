import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(root, "image-manifest.json");

test("image-manifest exists and lists migrated strategies", () => {
  assert.equal(existsSync(manifestPath), true);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.version, 2);
  assert.ok(manifest.images);
  const strategies = new Set(
    Object.values(manifest.images).map((entry) => entry.strategy)
  );
  assert.ok(strategies.has("direct"));
  assert.ok(strategies.has("generate"));
  assert.ok(strategies.has("preserve"));
});

test("generate outputs exist under public/images/optimized", () => {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  let generateCount = 0;
  for (const entry of Object.values(manifest.images)) {
    if (entry.strategy !== "generate") continue;
    generateCount += 1;
    for (const out of entry.outputs) {
      const abs = join(root, "public", out.path.replace(/^\//, ""));
      assert.equal(existsSync(abs), true, `missing ${out.path}`);
      assert.ok(out.bytes > 0);
    }
  }
  assert.ok(generateCount > 0);
});

test("insights featured webp is registered as direct", () => {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const featured = manifest.images["insights-website-cost-featured"];
  assert.equal(featured?.strategy, "direct");
  assert.equal(
    featured?.outputs?.[0]?.path,
    "/images/insights/website-cost-colombia-2026/featured.webp"
  );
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
});
