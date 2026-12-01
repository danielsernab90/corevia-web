import { ChevronDown } from "lucide-react";

import { InlineText } from "@/components/insights/inline-text";
import type { InsightFaq } from "@/lib/insights/types";

/**
 * FAQ as native disclosure elements: answers are in the server HTML (readable
 * by crawlers and without JavaScript) and keyboard/screen-reader accessible.
 */
export function ArticleFaq({
  id,
  title,
  items,
}: {
  id: string;
  title: string;
  items: InsightFaq[];
}) {
  return (
    <section aria-labelledby={`${id}-heading`} id={id} className="scroll-mt-24">
      <h2
        id={`${id}-heading`}
        className="font-display text-h2 text-foreground"
      >
        {title}
      </h2>
      <div className="mt-6 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {items.map((item) => (
          <details key={item.question} className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
              <h3 className="font-sans text-base leading-snug font-semibold text-foreground">
                {item.question}
              </h3>
              <ChevronDown
                aria-hidden
                className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <p className="px-5 pb-5 text-[1.0625rem] leading-[1.75] text-foreground/85">
              <InlineText text={item.answer} />
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
