"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useLocale } from "next-intl";

import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { HeroVisual } from "@/components/sections/hero-visual";
import { buttonVariants } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { heroVisualEnter, staggerContainer, staggerItem } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { buildWhatsAppLink } from "@/lib/whatsapp";

export type HeroContentProps = {
  badge: string;
  title: string;
  description: string;
  dedicatedGuidance: string;
  primaryCta: string;
  secondaryCta: string;
  whatsappCta: string;
};

/**
 * Fluid hero composition.
 * - Stacked below lg; two flexible columns from lg up.
 * - Image never leaves its grid track (no % overflow / translate bleed).
 * - Columns use minmax(0, …) so content can shrink under zoom without overlap.
 */
export function HeroContent({
  badge,
  title,
  description,
  dedicatedGuidance,
  primaryCta,
  secondaryCta,
  whatsappCta,
}: HeroContentProps) {
  const reduceMotion = useReducedMotion();
  const locale = useLocale() as AppLocale;
  const whatsappHref = buildWhatsAppLink(locale);

  return (
    <div
      className={cn(
        "grid w-full min-w-0 grid-cols-1 items-center",
        /* 40–64px gap between text and image */
        "gap-10 md:gap-12 lg:gap-12 xl:gap-14 2xl:gap-16",
        /* Flexible tracks — both columns can shrink; image track slightly prefers space */
        "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]",
        "xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"
      )}
    >
      <motion.div
        className="relative z-10 flex w-full min-w-0 flex-col justify-center"
        initial={reduceMotion ? false : "hidden"}
        animate="visible"
        variants={reduceMotion ? undefined : staggerContainer}
      >
        <motion.div variants={reduceMotion ? undefined : staggerItem}>
          <p className="mb-5 inline-flex w-fit items-center rounded-md bg-surface px-2.5 py-1 text-label font-semibold tracking-[0.14em] text-secondary uppercase animate-hero-badge-glow dark:bg-surface dark:text-[#F5F7FB]">
            {badge}
          </p>
        </motion.div>

        <motion.h1
          id="hero-heading"
          variants={reduceMotion ? undefined : staggerItem}
          className="w-full max-w-[20ch] font-sans text-hero font-semibold tracking-tight text-foreground sm:max-w-[22ch] lg:max-w-[18ch] xl:max-w-[20ch]"
        >
          {title}
        </motion.h1>

        <motion.div
          variants={reduceMotion ? undefined : staggerItem}
          className="mt-5 w-full max-w-xl space-y-3"
        >
          <p className="font-sans text-body-lg text-muted-foreground">
            {description}
          </p>
          <p className="font-sans text-body font-medium text-foreground/90">
            {dedicatedGuidance}
          </p>
        </motion.div>

        <motion.div
          variants={reduceMotion ? undefined : staggerItem}
          className="mt-8 flex w-full max-w-xl flex-col gap-3 sm:flex-row sm:items-center"
        >
          <Link
            href="/book-consultation"
            data-analytics-cta="start_project"
            className={cn(
              buttonVariants({ size: "cta" }),
              "w-full whitespace-normal text-center sm:w-auto sm:whitespace-nowrap"
            )}
          >
            {primaryCta}
          </Link>
          <Link
            href="/work"
            data-analytics-cta="view_portfolio"
            className={cn(
              buttonVariants({ variant: "outline", size: "cta" }),
              "w-full whitespace-normal text-center sm:w-auto sm:whitespace-nowrap"
            )}
          >
            {secondaryCta}
          </Link>
        </motion.div>

        <motion.div variants={reduceMotion ? undefined : staggerItem}>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 text-caption leading-relaxed text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            <WhatsAppIcon className="size-4" />
            {whatsappCta}
          </a>
        </motion.div>
      </motion.div>

      <motion.div
        className="relative z-0 w-full min-w-0 self-center"
        initial={reduceMotion ? false : "hidden"}
        animate="visible"
        variants={reduceMotion ? undefined : heroVisualEnter}
      >
        <HeroVisual />
      </motion.div>
    </div>
  );
}
