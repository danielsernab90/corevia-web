"use client";

import { ListTree } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

type TocItem = { id: string; text: string };

/**
 * Table of contents. Desktop: sticky list (rendered by the parent in a sticky
 * column). Mobile: a collapsible disclosure above the article. Plain in-page
 * anchors, so it works without JavaScript; JS only highlights the section
 * being read.
 */
export function ArticleToc({
  items,
  variant,
}: {
  items: TocItem[];
  variant: "desktop" | "mobile";
}) {
  const t = useTranslations("Insights.article");
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (variant !== "desktop" || typeof IntersectionObserver === "undefined") return;
    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -65% 0px", threshold: 0 }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items, variant]);

  const list = (
    <ol className="space-y-1">
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={active ? "location" : undefined}
              className={cn(
                "block rounded-md border-l-2 py-1.5 pr-2 pl-3 text-sm leading-snug transition-colors motion-reduce:transition-none",
                "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                active
                  ? "border-primary font-semibold text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {item.text}
            </a>
          </li>
        );
      })}
    </ol>
  );

  if (variant === "mobile") {
    return (
      <details className="group rounded-xl border border-border bg-card shadow-sm lg:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-xl px-4 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          <ListTree aria-hidden className="size-4 text-[#0a76a8] dark:text-primary" />
          {t("tocToggle")}
        </summary>
        <nav aria-label={t("toc")} className="border-t border-border px-2 py-3">
          {list}
        </nav>
      </details>
    );
  }

  return (
    <nav aria-label={t("toc")} className="hidden lg:block">
      <p className="mb-3 text-caption font-semibold tracking-[0.14em] text-foreground uppercase">
        {t("toc")}
      </p>
      {list}
    </nav>
  );
}
