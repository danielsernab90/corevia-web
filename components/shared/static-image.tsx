import type { CSSProperties } from "react";

export type StaticImageVariant = {
  width: number;
  height: number;
  path: string;
  bytes?: number;
};

type StaticImageProps = {
  alt: string;
  variants: StaticImageVariant[];
  sizes: string;
  className?: string;
  style?: CSSProperties;
  /** Prefer true for LCP candidates. */
  priority?: boolean;
  loading?: "lazy" | "eager";
  decoding?: "async" | "auto" | "sync";
  fetchPriority?: "high" | "low" | "auto";
  "aria-hidden"?: boolean | "true" | "false";
};

/**
 * Serves pre-generated local variants with native srcSet.
 * Completely bypasses Next.js / Vercel /_next/image.
 */
export function StaticImage({
  alt,
  variants,
  sizes,
  className,
  style,
  priority = false,
  loading,
  decoding = "async",
  fetchPriority,
  "aria-hidden": ariaHidden,
}: StaticImageProps) {
  if (!variants.length) {
    throw new Error("StaticImage requires at least one variant");
  }

  const sorted = [...variants].sort((a, b) => a.width - b.width);
  // Prefer the smallest as `src` so pre-srcSet / legacy paths do not pull the
  // largest master. Browsers still select from srcSet using `sizes` + DPR.
  const fallback = sorted[0];
  const layout = sorted[sorted.length - 1];
  const srcSet = sorted.map((v) => `${v.path} ${v.width}w`).join(", ");

  return (
    // eslint-disable-next-line @next/next/no-img-element -- intentional static delivery
    <img
      src={fallback.path}
      srcSet={srcSet}
      sizes={sizes}
      width={layout.width}
      height={layout.height}
      alt={alt}
      className={className}
      style={style}
      loading={loading ?? (priority ? "eager" : "lazy")}
      decoding={decoding}
      fetchPriority={fetchPriority ?? (priority ? "high" : undefined)}
      aria-hidden={ariaHidden}
    />
  );
}
