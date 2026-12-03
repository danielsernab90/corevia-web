import { ArrowRight, CalendarDays, Clock3 } from "lucide-react";

import { SiteImage } from "@/components/shared/site-image";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Serializable card data (the server resolves language, dates and labels). */
export type ArticleCardData = {
  id: string;
  /** Locale-free path, e.g. `/insights/how-much-…` (the i18n Link adds the language). */
  href: string;
  title: string;
  excerpt: string;
  categoryId: string;
  categoryLabel: string;
  image: { src: string; width: number; height: number; alt: string };
  dateISO: string;
  dateLabel: string;
  readingLabel: string;
  authorLabel: string;
  readLabel: string;
};

const ACCENT = "text-[#0a76a8] dark:text-primary";

export function CategoryChip({ label, className }: { label: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-pill border border-border bg-background px-3 py-1 text-caption font-medium text-foreground/80",
        className
      )}
    >
      {label}
    </span>
  );
}

function MetaLine({ card, className }: { card: ArticleCardData; className?: string }) {
  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted-foreground",
        className
      )}
    >
      <span className="inline-flex items-center gap-1.5">
        <CalendarDays aria-hidden className="size-3.5" />
        <time dateTime={card.dateISO}>{card.dateLabel}</time>
      </span>
      <span>{card.authorLabel}</span>
      <span className="inline-flex items-center gap-1.5">
        <Clock3 aria-hidden className="size-3.5" />
        {card.readingLabel}
      </span>
    </p>
  );
}

/**
 * Large horizontal card for the featured article. One real link (the title)
 * is stretched over the whole card, so the card is a single, clear tab stop.
 */
export function FeaturedArticleCard({
  card,
  eyebrow,
}: {
  card: ArticleCardData;
  eyebrow: string;
}) {
  return (
    <article className="group relative grid overflow-hidden rounded-2xl border border-border bg-card shadow-md transition-[box-shadow,border-color] duration-300 hover:border-primary/30 hover:shadow-hover motion-reduce:transition-none lg:grid-cols-[1.05fr_1fr]">
      <div className="relative aspect-[16/9] overflow-hidden bg-muted lg:aspect-auto lg:min-h-[22rem]">
        <SiteImage
          src={card.image.src}
          alt={card.image.alt}
          width={card.image.width}
          height={card.image.height}
          priority
          sizes="(min-width: 1024px) 560px, (min-width: 768px) 90vw, 100vw"
          className="size-full object-cover object-right transition-transform duration-500 ease-[var(--ease-out-soft)] group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </div>
      <div className="flex flex-col justify-center gap-4 p-6 md:p-9 lg:p-10">
        <p className={cn("text-caption font-semibold tracking-[0.14em] uppercase", ACCENT)}>
          {eyebrow}
        </p>
        <CategoryChip label={card.categoryLabel} />
        <h3 className="font-display text-h2 text-foreground">
          <Link
            href={card.href}
            className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/60 focus-visible:after:ring-inset"
          >
            {card.title}
          </Link>
        </h3>
        <p className="text-body text-muted-foreground">{card.excerpt}</p>
        <MetaLine card={card} />
        <span
          className={cn(
            "mt-1 inline-flex items-center gap-2 text-sm font-semibold transition-[gap] duration-200 group-hover:gap-3 motion-reduce:transition-none",
            ACCENT
          )}
        >
          {card.readLabel}
          <ArrowRight aria-hidden className="size-4" />
        </span>
      </div>
    </article>
  );
}

/** Vertical card used in the article grid and the related-articles block. */
export function ArticleCard({ card }: { card: ArticleCardData }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-[box-shadow,border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-hover motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        <SiteImage
          src={card.image.src}
          alt={card.image.alt}
          width={card.image.width}
          height={card.image.height}
          sizes="(min-width: 1024px) 360px, (min-width: 640px) 45vw, 100vw"
          className="size-full object-cover transition-transform duration-500 ease-[var(--ease-out-soft)] group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5 md:p-6">
        <CategoryChip label={card.categoryLabel} className="text-[0.6875rem] tracking-wide uppercase" />
        <h3 className="font-display text-xl leading-snug font-semibold text-foreground">
          <Link
            href={card.href}
            className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/60 focus-visible:after:ring-inset"
          >
            {card.title}
          </Link>
        </h3>
        <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {card.excerpt}
        </p>
        <div className="mt-auto flex flex-col gap-3 pt-2">
          <MetaLine card={card} />
          <span
            className={cn(
              "inline-flex items-center gap-2 text-sm font-semibold transition-[gap] duration-200 group-hover:gap-3 motion-reduce:transition-none",
              ACCENT
            )}
          >
            {card.readLabel}
            <ArrowRight aria-hidden className="size-4" />
          </span>
        </div>
      </div>
    </article>
  );
}
