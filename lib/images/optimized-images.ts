import manifest from "@/image-manifest.json";

export type OptimizedVariant = {
  width: number;
  height: number;
  path: string;
  bytes?: number;
};

export type OptimizedImageEntry = {
  id: string;
  strategy: "direct" | "generate" | "preserve";
  source: string;
  intrinsicWidth: number;
  intrinsicHeight: number;
  outputs: OptimizedVariant[];
};

type ManifestImage = OptimizedImageEntry & {
  sourceHash?: string;
  configHash?: string;
  sourceBytes?: number;
  note?: string;
};

const images = (manifest as { images: Record<string, ManifestImage> }).images;

/** Public URL (/images/...) → optimized entry for migrated delivery. */
const byPublicSource = new Map<string, OptimizedImageEntry>();

for (const entry of Object.values(images)) {
  if (!entry?.outputs?.length) continue;
  if (entry.strategy === "preserve") continue;
  const publicSource = entry.source.replace(/^public/, "") || entry.source;
  const normalized = publicSource.startsWith("/")
    ? publicSource
    : `/${publicSource}`;
  byPublicSource.set(normalized, entry);
}

export function getOptimizedBySource(
  src: string | undefined | null
): OptimizedImageEntry | null {
  if (!src) return null;
  const normalized = src.startsWith("/") ? src : `/${src}`;
  return byPublicSource.get(normalized) ?? null;
}

export function requireOptimized(id: string): OptimizedImageEntry {
  const entry = images[id];
  if (!entry?.outputs?.length) {
    throw new Error(
      `Missing optimized variants for "${id}". Run: npm run images:optimize`
    );
  }
  return entry;
}

export const optimizedImages = {
  heroDevices: () => requireOptimized("hero-devices"),
  heroIllustration: () => requireOptimized("hero-illustration"),
  builtAroundEn: () => requireOptimized("built-around-business-en"),
  builtAroundEs: () => requireOptimized("built-around-business-es"),
  logoNavLight: () => requireOptimized("logo-nav-light"),
  logoNavDark: () => requireOptimized("logo-nav-dark"),
} as const;
