import os from "node:os";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

/**
 * Allow LAN hosts to request /_next/* during `next dev`.
 * Next.js 15 warns; Next.js 16+ blocks without this allowlist.
 */
function lanDevOrigins(): string[] {
  const origins = new Set<string>();
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.internal || entry.family !== "IPv4") continue;
      origins.add(entry.address);
    }
  }
  for (const host of process.env.ALLOWED_DEV_ORIGINS?.split(",") ?? []) {
    const trimmed = host.trim();
    if (trimmed) origins.add(trimmed);
  }
  return [...origins];
}

/**
 * Image Optimization cost controls (Vercel transformations / cache writes).
 *
 * Evidence in this repo:
 * - Next.js 15 default `minimumCacheTTL` is 60s; STALE revalidation bills a
 *   transformation + cache write. All `/public` marketing images are stable.
 * - Default `deviceSizes` includes 2048/3840; portfolio/hero sources top out
 *   near 1920w and no layout requests wider variants.
 * - No `quality` props are set; lock to the default 75 to prevent cardinality.
 *
 * Tradeoff: overwriting an image at the same path may keep optimized variants
 * cached for up to 31 days unless purged or the `src` path changes.
 */
const IMAGE_CACHE_TTL_SECONDS = 60 * 60 * 24 * 31; // 31 days

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: lanDevOrigins(),
  serverExternalPackages: ["better-sqlite3"],
  images: {
    minimumCacheTTL: IMAGE_CACHE_TTL_SECONDS,
    formats: ["image/webp"],
    qualities: [75],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
  async redirects() {
    return [
      {
        // Company content merged into About (Phase 2).
        source: "/:locale(en|es)/company",
        destination: "/:locale/about",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        // Cinematic MP4/poster are the LCP interaction for first visits.
        // Long cache cuts cold-start stalls from repeated full revalidation.
        source: "/cinematic/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, stale-while-revalidate=86400",
          },
        ],
      },
      {
        // Align static marketing originals with Image Optimization TTL so the
        // effective optimizer cache floor is not pulled down by a short upstream.
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: `public, max-age=${IMAGE_CACHE_TTL_SECONDS}, stale-while-revalidate=86400`,
          },
        ],
      },
      {
        source: "/logos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: `public, max-age=${IMAGE_CACHE_TTL_SECONDS}, stale-while-revalidate=86400`,
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
