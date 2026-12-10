import type { InsightBlock } from "@/lib/insights/types";
import { cn } from "@/lib/utils";

type PosGrowthLevelsBlock = Extract<InsightBlock, { type: "posGrowthLevels" }>;

/**
 * Illustrative POS implementation levels — not purchasable commercial packages.
 */
export function PosGrowthLevels({ block }: { block: PosGrowthLevelsBlock }) {
  return (
    <section
      className="mt-10 rounded-2xl border border-border bg-card p-5 shadow-sm md:p-8"
      aria-labelledby="pos-growth-levels-heading"
    >
      <h3
        id="pos-growth-levels-heading"
        className="font-display text-h3 text-foreground"
      >
        {block.heading}
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">{block.disclaimer}</p>

      <ol className="mt-6 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-3 md:gap-5">
        {block.levels.map((level, index) => (
          <li
            key={level.title}
            className={cn(
              "flex h-full flex-col rounded-xl border border-border bg-background p-5",
              index === 1 && "border-primary/35 md:shadow-sm"
            )}
          >
            <p className="text-caption font-semibold tracking-[0.12em] text-[#0a76a8] uppercase dark:text-primary">
              {String(index + 1).padStart(2, "0")}
            </p>
            <h4 className="mt-2 font-sans text-lg font-semibold text-foreground">
              {level.title}
            </h4>
            <p className="mt-1 text-sm text-muted-foreground">{level.audience}</p>
            <ul className="mt-4 flex-1 list-disc space-y-2 pl-5 text-[0.9375rem] leading-relaxed text-foreground/85 marker:text-primary">
              {level.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
