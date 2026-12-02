import { ArrowUpRight, CalendarDays } from "lucide-react";

import { Container } from "@/components/layout/container";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type InsightsCtaProps = {
  title: string;
  /** Optional accent clause rendered after the title. */
  accent?: string;
  description: string;
  button: string;
  /** Stable id for the section heading (also used as the analytics location marker). */
  id: string;
  className?: string;
  /** Wrap in the page container (index page) or render inline (inside an article column). */
  contained?: boolean;
  secondaryButton?: string;
  secondaryHref?: string;
};

/**
 * Consultation call to action. It links to the existing booking page
 * (/book-consultation); the global click tracker already reports that link as
 * a consultation CTA, so nothing is tracked here.
 */
export function InsightsCta({
  title,
  accent,
  description,
  button,
  id,
  className,
  contained = false,
  secondaryButton,
  secondaryHref = "/work",
}: InsightsCtaProps) {
  const band = (
    <section
      aria-labelledby={id}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-primary/20 bg-primary-soft px-6 py-8 md:px-10 md:py-10",
        className
      )}
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between md:gap-10">
        <div className="max-w-xl">
          <h2 id={id} className="font-display text-h2 text-foreground">
            {title}
            {accent ? (
              <>
                {" "}
                <span className="text-primary">{accent}</span>
              </>
            ) : null}
          </h2>
          <p className="mt-3 text-body text-foreground/75">{description}</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto md:shrink-0">
          <Link
            href="/book-consultation"
            className={cn(
              buttonVariants({ size: "cta" }),
              "w-full whitespace-normal text-center"
            )}
          >
            <CalendarDays aria-hidden />
            {button}
          </Link>
          {secondaryButton ? (
            <Link
              href={secondaryHref}
              className={cn(
                buttonVariants({ variant: "outline", size: "cta" }),
                "w-full whitespace-normal text-center"
              )}
            >
              {secondaryButton}
              <ArrowUpRight aria-hidden className="size-4" />
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );

  return contained ? <Container size="xl">{band}</Container> : band;
}
