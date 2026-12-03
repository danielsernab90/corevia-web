import Image, { type ImageProps } from "next/image";

import { StaticImage } from "@/components/shared/static-image";
import { getOptimizedBySource } from "@/lib/images/optimized-images";
import { cn } from "@/lib/utils";

type SiteImageProps = Omit<ImageProps, "loader" | "unoptimized"> & {
  /** When true and no optimized entry exists, force next/image unoptimized. */
  preferUnoptimized?: boolean;
};

/**
 * Prefers Sharp/static manifest delivery (bypasses /_next/image).
 * Falls back to next/image for sources not yet registered in the pipeline.
 */
export function SiteImage({
  src,
  alt,
  sizes,
  className,
  priority,
  loading,
  fill,
  width,
  height,
  style,
  preferUnoptimized = false,
  ...rest
}: SiteImageProps) {
  const srcString = typeof src === "string" ? src : null;
  const optimized = srcString ? getOptimizedBySource(srcString) : null;

  if (optimized) {
    const fillClass = fill
      ? "absolute inset-0 size-full max-w-none"
      : undefined;

    return (
      <StaticImage
        variants={optimized.outputs}
        alt={typeof alt === "string" ? alt : ""}
        sizes={sizes ?? "100vw"}
        className={cn(fillClass, className)}
        style={style}
        priority={Boolean(priority)}
        loading={loading}
        aria-hidden={
          rest["aria-hidden"] as boolean | "true" | "false" | undefined
        }
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      sizes={sizes}
      className={className}
      priority={priority}
      loading={loading}
      fill={fill}
      width={width}
      height={height}
      style={style}
      unoptimized={preferUnoptimized || undefined}
      {...rest}
    />
  );
}
