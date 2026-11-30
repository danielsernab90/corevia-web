/**
 * Minimal Node module-customization hooks for the test runner:
 *  - resolves the "@/…" path alias to the project root (tries .ts/.tsx/index.ts)
 *  - lets `import x from "…json"` work without an import attribute
 * Test-only; the production build never uses this.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolvePath(dirname(fileURLToPath(import.meta.url)), "../..");
const candidates = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const base = resolvePath(root, specifier.slice(2));
    const hit = candidates.map((c) => base + c).find((f) => existsSync(f) && !f.endsWith("/"));
    if (hit) return { url: pathToFileURL(hit).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.endsWith(".json") && context.importAttributes?.type !== "json") {
    const json = readFileSync(fileURLToPath(url), "utf8");
    return {
      format: "module",
      source: `export default ${json};`,
      shortCircuit: true,
    };
  }
  return nextLoad(url, context);
}
