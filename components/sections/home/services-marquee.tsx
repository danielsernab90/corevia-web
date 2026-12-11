"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

/** Target marquee speed in CSS px/s (within 30–40). */
const TARGET_PX_PER_SEC = 36;
const MIN_DURATION_SEC = 12;
const MAX_DURATION_SEC = 90;

function DiamondSeparator({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "mx-4 inline-block size-1.5 shrink-0 rotate-45 bg-primary sm:mx-5 md:mx-6",
        className
      )}
    />
  );
}

function ServiceItems({
  items,
  trailingSeparator = true,
}: {
  items: string[];
  trailingSeparator?: boolean;
}) {
  return (
    <>
      {items.map((label, index) => (
        <span key={`${label}-${index}`} className="inline-flex items-center">
          <span className="whitespace-nowrap">{label}</span>
          {(trailingSeparator || index < items.length - 1) && (
            <DiamondSeparator />
          )}
        </span>
      ))}
    </>
  );
}

export function ServicesMarquee() {
  const t = useTranslations("Home.servicesMarquee");
  const reduceMotion = useReducedMotion();
  const labelId = useId();
  const groupRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [durationSec, setDurationSec] = useState<number | null>(null);

  const items = t.raw("items") as string[];

  const itemsKey = Array.isArray(items) ? items.join("|") : "";

  useEffect(() => {
    if (reduceMotion) return;

    const group = groupRef.current;
    if (!group) return;

    const updateDuration = () => {
      const width = group.getBoundingClientRect().width;
      if (!width) return;
      const next = Math.min(
        MAX_DURATION_SEC,
        Math.max(MIN_DURATION_SEC, width / TARGET_PX_PER_SEC)
      );
      setDurationSec(next);
    };

    updateDuration();

    const observer = new ResizeObserver(updateDuration);
    observer.observe(group);
    return () => observer.disconnect();
  }, [reduceMotion, itemsKey]);

  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby={labelId}
      data-paused={paused ? "true" : "false"}
      className={cn(
        "services-marquee relative z-10 w-full overflow-hidden border-y border-border/70",
        "bg-background text-secondary dark:bg-[#0b1220] dark:text-slate-200"
      )}
    >
      <h2 id={labelId} className="sr-only">
        {t("ariaLabel")}
      </h2>

      {reduceMotion ? (
        <div
          className={cn(
            "flex h-10 items-center overflow-x-auto overscroll-x-contain px-4",
            "scroll-smooth [scrollbar-width:thin] sm:h-11 md:h-[46px]"
          )}
        >
          <p
            className={cn(
              "m-0 inline-flex min-w-max items-center font-sans text-[10px] font-semibold uppercase tracking-[0.14em]",
              "text-secondary sm:text-[11px] md:text-[12.5px] dark:text-slate-200"
            )}
          >
            <ServiceItems items={items} trailingSeparator={false} />
          </p>
        </div>
      ) : (
        <div className="relative">
          {/* Edge fades — theme-aware */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-background to-transparent sm:w-12 dark:from-[#0b1220]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-background to-transparent sm:w-12 dark:from-[#0b1220]"
          />

          <div className="flex h-10 items-center overflow-hidden sm:h-11 md:h-[46px]">
            <div
              className="animate-services-marquee flex w-max items-center"
              style={
                durationSec
                  ? ({
                      "--services-marquee-duration": `${durationSec}s`,
                    } as CSSProperties)
                  : undefined
              }
            >
              {/* Primary copy — exposed to assistive tech once */}
              <div
                ref={groupRef}
                className={cn(
                  "flex shrink-0 items-center font-sans text-[10px] font-semibold uppercase tracking-[0.14em]",
                  "text-secondary sm:text-[11px] md:text-[12.5px] dark:text-slate-200"
                )}
              >
                <ServiceItems items={items} />
              </div>
              {/* Duplicate for seamless loop — hidden from AT */}
              <div
                aria-hidden="true"
                className={cn(
                  "flex shrink-0 items-center font-sans text-[10px] font-semibold uppercase tracking-[0.14em]",
                  "text-secondary sm:text-[11px] md:text-[12.5px] dark:text-slate-200"
                )}
              >
                <ServiceItems items={items} />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-pressed={paused}
            aria-label={paused ? t("resume") : t("pause")}
            className={cn(
              "absolute top-1/2 right-2 z-20 flex size-7 -translate-y-1/2 items-center justify-center rounded-md",
              "border border-border/80 bg-background/90 text-secondary shadow-sm backdrop-blur-sm",
              "opacity-80 transition-opacity hover:opacity-100",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              "dark:border-white/15 dark:bg-[#0b1220]/90 dark:text-slate-200 dark:focus-visible:ring-offset-[#0b1220]",
              "sm:right-3"
            )}
          >
            {paused ? (
              <Play className="size-3.5" aria-hidden="true" />
            ) : (
              <Pause className="size-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </section>
  );
}
