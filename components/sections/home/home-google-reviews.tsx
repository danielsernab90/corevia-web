"use client";

import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Container } from "@/components/layout/container";
import { Section } from "@/components/layout/section";
import { Heading } from "@/components/shared/heading";
import { SectionReveal } from "@/components/shared/motion";
import { buttonVariants } from "@/components/ui/button";
import {
  GOOGLE_BUSINESS_PROFILE_URL,
  GOOGLE_LEAVE_REVIEW_URL,
  getEligibleGoogleReviews,
  getReviewerInitials,
  type GoogleReview,
  type ReviewLanguage,
} from "@/data/google-reviews";
import { coreviaIconProps } from "@/lib/icons";
import { cn } from "@/lib/utils";

const EXCERPT_CHAR_LIMIT = 180;

function StarRating({ rating, label }: { rating: number; label: string }) {
  return (
    <div className="flex items-center gap-0.5" role="img" aria-label={label}>
      {Array.from({ length: 5 }, (_, index) => {
        const filled = index < rating;
        return (
          <Star
            key={index}
            aria-hidden="true"
            className={cn(
              "size-3.5",
              filled
                ? "fill-primary text-primary"
                : "fill-transparent text-border dark:text-white/25"
            )}
            strokeWidth={1.75}
          />
        );
      })}
    </div>
  );
}

function GoogleMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={cn("size-3.5 shrink-0", className)}
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
      />
    </svg>
  );
}

function ReviewCard({
  review,
  locale,
}: {
  review: GoogleReview;
  locale: ReviewLanguage;
}) {
  const t = useTranslations("Home.googleReviews");
  const [expanded, setExpanded] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const bodyId = useId();

  const isTranslatedDefault = review.originalLanguage !== locale;
  const displayingOriginal = !isTranslatedDefault || showOriginal;

  const displayText = displayingOriginal
    ? review.originalText
    : locale === "es"
      ? review.textEs
      : review.textEn;

  const needsTruncate = displayText.length > EXCERPT_CHAR_LIMIT;
  const visibleText =
    !needsTruncate || expanded
      ? displayText
      : `${displayText.slice(0, EXCERPT_CHAR_LIMIT).trimEnd()}…`;

  const ratingLabel = t("ratingLabel", {
    rating: review.rating,
    name: review.reviewerName,
  });

  return (
    <article
      className={cn(
        "flex h-full flex-col rounded-2xl border border-border/80 bg-background p-5 shadow-sm",
        "transition-[border-color,box-shadow,transform] duration-200",
        "hover:border-primary/35 hover:shadow-md dark:bg-card/60 dark:hover:border-primary/40",
        "md:p-6"
      )}
    >
      <header className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-full",
            "bg-primary/10 font-sans text-sm font-semibold tracking-wide text-secondary",
            "dark:bg-primary/15 dark:text-slate-100"
          )}
        >
          {getReviewerInitials(review.reviewerName)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-sans text-sm font-semibold text-foreground">
            {review.reviewerName}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              <GoogleMark />
              {t("googleAttribution")}
            </span>
          </div>
          <div className="mt-2">
            <StarRating rating={review.rating} label={ratingLabel} />
          </div>
        </div>
      </header>

      {isTranslatedDefault && !showOriginal ? (
        <p className="mt-3 font-sans text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          {t("translatedLabel")}
        </p>
      ) : null}

      <p
        id={bodyId}
        className="mt-3 flex-1 font-sans text-sm leading-relaxed text-foreground/90"
      >
        {visibleText}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {needsTruncate ? (
          <button
            type="button"
            className={cn(
              "font-sans text-sm font-medium text-primary underline-offset-4",
              "hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            )}
            aria-expanded={expanded}
            aria-controls={bodyId}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? t("collapse") : t("expand")}
          </button>
        ) : null}

        {isTranslatedDefault ? (
          <button
            type="button"
            className={cn(
              "font-sans text-sm font-medium text-muted-foreground underline-offset-4",
              "hover:text-foreground hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            )}
            onClick={() => {
              setShowOriginal((value) => !value);
              setExpanded(false);
            }}
          >
            {showOriginal ? t("viewTranslation") : t("viewOriginal")}
          </button>
        ) : null}
      </div>
    </article>
  );
}

function ReviewsGallery({
  reviews,
  locale,
}: {
  reviews: GoogleReview[];
  locale: ReviewLanguage;
}) {
  const t = useTranslations("Home.googleReviews");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !isMobile) return;

    const onScroll = () => {
      const cards = [
        ...scroller.querySelectorAll<HTMLElement>("[data-review-slide]"),
      ];
      if (cards.length === 0) return;
      const scrollLeft = scroller.scrollLeft;
      let closest = 0;
      let minDist = Number.POSITIVE_INFINITY;
      cards.forEach((card, i) => {
        const dist = Math.abs(card.offsetLeft - scrollLeft);
        if (dist < minDist) {
          minDist = dist;
          closest = i;
        }
      });
      setIndex(closest);
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [isMobile, reviews.length]);

  const scrollTo = (nextIndex: number) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const cards = [
      ...scroller.querySelectorAll<HTMLElement>("[data-review-slide]"),
    ];
    const target = cards[nextIndex];
    if (!target) return;
    scroller.scrollTo({ left: target.offsetLeft, behavior: "smooth" });
    setIndex(nextIndex);
  };

  return (
    <div className="mt-8">
      <div
        ref={scrollerRef}
        className={cn(
          "flex gap-4 overflow-x-auto overscroll-x-contain pb-2",
          "snap-x snap-mandatory scroll-smooth",
          "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          "md:mx-auto md:grid md:gap-5 md:overflow-visible md:pb-0 md:snap-none",
          reviews.length === 1 && "md:max-w-md md:grid-cols-1",
          reviews.length === 2 && "md:max-w-4xl md:grid-cols-2",
          reviews.length >= 3 && "md:grid-cols-2 xl:grid-cols-3"
        )}
        aria-label={t("carouselLabel")}
      >
        {reviews.map((review) => (
          <div
            key={review.id}
            data-review-slide
            className="w-[min(100%,22rem)] shrink-0 snap-center md:w-auto md:min-w-0 md:shrink md:snap-align-none"
          >
            <ReviewCard review={review} locale={locale} />
          </div>
        ))}
      </div>

      {isMobile && reviews.length > 1 ? (
        <div className="mt-4 flex items-center justify-center gap-3 md:hidden">
          <button
            type="button"
            aria-label={t("previous")}
            disabled={index <= 0}
            onClick={() => scrollTo(Math.max(0, index - 1))}
            className={cn(
              "flex size-10 items-center justify-center rounded-full border border-border/80 bg-background text-foreground",
              "disabled:pointer-events-none disabled:opacity-40",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            )}
          >
            <ChevronLeft {...coreviaIconProps} className="size-5" aria-hidden />
          </button>
          <p className="min-w-16 text-center font-sans text-xs text-muted-foreground">
            {t("carouselStatus", {
              current: index + 1,
              total: reviews.length,
            })}
          </p>
          <button
            type="button"
            aria-label={t("next")}
            disabled={index >= reviews.length - 1}
            onClick={() => scrollTo(Math.min(reviews.length - 1, index + 1))}
            className={cn(
              "flex size-10 items-center justify-center rounded-full border border-border/80 bg-background text-foreground",
              "disabled:pointer-events-none disabled:opacity-40",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            )}
          >
            <ChevronRight {...coreviaIconProps} className="size-5" aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function HomeGoogleReviews() {
  const t = useTranslations("Home.googleReviews");
  const locale = useLocale() as ReviewLanguage;
  const reviews = getEligibleGoogleReviews();

  if (reviews.length === 0) {
    return null;
  }

  return (
    <Section
      tone="surface"
      spacing="md"
      aria-labelledby="home-google-reviews-heading"
    >
      <Container size="xl">
        <SectionReveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-caption font-semibold tracking-[0.14em] text-primary uppercase">
              {t("eyebrow")}
            </p>
            <Heading
              id="home-google-reviews-heading"
              size="h2"
              align="center"
              className="mt-3 font-display tracking-tight"
            >
              {t.rich("title", {
                accent: (chunks) => (
                  <em className="italic text-primary dark:text-white">
                    {chunks}
                  </em>
                ),
              })}
            </Heading>
            <p className="mt-3 inline-flex items-center justify-center gap-1.5 font-sans text-xs font-medium tracking-wide text-muted-foreground uppercase">
              <GoogleMark />
              {t("googleAttribution")}
            </p>
          </div>

          <ReviewsGallery reviews={reviews} locale={locale} />

          <div className="mt-10 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <a
              href={GOOGLE_LEAVE_REVIEW_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ variant: "default", size: "cta" }),
                "w-full sm:w-auto"
              )}
            >
              {t("leaveReview")}
              <span className="sr-only">{t("opensInNewTab")}</span>
            </a>
            <a
              href={GOOGLE_BUSINESS_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ variant: "outline", size: "cta" }),
                "w-full sm:w-auto"
              )}
            >
              {t("viewAll")}
              <span className="sr-only">{t("opensInNewTab")}</span>
            </a>
          </div>
        </SectionReveal>
      </Container>
    </Section>
  );
}
