import { AutomationCalculator } from "@/components/insights/automation-calculator";
import { DigitalVisibilityAssessment } from "@/components/insights/digital-visibility-assessment";
import { InventoryEfficiencyCalculator } from "@/components/insights/inventory-efficiency-calculator";
import { PosGrowthLevels } from "@/components/insights/pos-growth-levels";
import { PosWorkflowDiagram } from "@/components/insights/pos-workflow-diagram";
import { SiteImage } from "@/components/shared/site-image";
import { BusinessReadinessAssessment } from "@/components/insights/business-readiness-assessment";
import { VisibilityPromoPricing } from "@/components/insights/visibility-promo-pricing";
import { InlineText } from "@/components/insights/inline-text";
import type { InsightBlock } from "@/lib/insights/types";
import { cn } from "@/lib/utils";

const PARAGRAPH = "mt-5 text-[1.0625rem] leading-[1.8] text-foreground/85";

function Callout({
  block,
}: {
  block: Extract<InsightBlock, { type: "callout" }>;
}) {
  const isPrice = block.variant === "price";
  return (
    <aside
      className={cn(
        "mt-8 rounded-2xl border p-6 md:p-8",
        isPrice
          ? "border-primary/30 bg-primary-soft shadow-sm"
          : "border-border border-l-4 border-l-primary bg-muted/50"
      )}
    >
      {block.title ? (
        <p className="text-caption font-semibold tracking-[0.14em] text-[#0a76a8] uppercase dark:text-primary">
          {block.title}
        </p>
      ) : null}
      <div className={cn(block.title && "mt-3")}>
        {block.paragraphs.map((paragraph, index) => (
          <p
            key={index}
            className={cn(
              "leading-[1.75] text-foreground",
              index === 0 ? "text-[1.1875rem] font-medium" : "mt-3 text-[1.0625rem]"
            )}
          >
            <InlineText text={paragraph} />
          </p>
        ))}
      </div>
    </aside>
  );
}

function DataTable({
  block,
}: {
  block: Extract<InsightBlock, { type: "table" }>;
}) {
  return (
    <div
      // Scrolls inside its own box on narrow screens (never the page); focusable for keyboard users.
      role="region"
      aria-label={block.caption}
      tabIndex={0}
      className="mt-8 overflow-x-auto rounded-xl border border-border bg-card shadow-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <table
        className={cn(
          "w-full border-collapse text-left text-[0.9375rem] leading-relaxed",
          block.columns.length > 2 && "min-w-[34rem]"
        )}
      >
        <caption className="border-b border-border bg-muted/60 px-4 py-3 text-left text-caption font-semibold text-foreground">
          {block.caption}
        </caption>
        <thead>
          <tr className="border-b border-border">
            {block.columns.map((column) => (
              <th
                key={column}
                scope="col"
                className="px-4 py-3 text-caption font-semibold tracking-wide text-muted-foreground uppercase"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <tr key={row[0]} className="border-b border-border last:border-b-0">
              {row.map((cell, index) =>
                index === 0 ? (
                  <th
                    key={index}
                    scope="row"
                    className="px-4 py-3.5 align-top font-semibold text-foreground"
                  >
                    {cell}
                  </th>
                ) : (
                  <td key={index} className="px-4 py-3.5 align-top text-foreground/85">
                    <InlineText text={cell} />
                  </td>
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Renders the structured body of an article. Server component. */
export function ArticleBody({ blocks }: { blocks: InsightBlock[] }) {
  return (
    <div className="min-w-0">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "h2":
            return (
              <h2
                key={index}
                id={block.id}
                className="mt-14 scroll-mt-24 font-display text-h2 text-foreground first:mt-0"
              >
                {block.text}
              </h2>
            );
          case "h3":
            return (
              <h3
                key={index}
                className="mt-8 scroll-mt-24 font-sans text-h3 text-foreground"
              >
                {block.text}
              </h3>
            );
          case "p":
            return (
              <p key={index} className={PARAGRAPH}>
                <InlineText text={block.text} />
              </p>
            );
          case "ul":
            return (
              <ul
                key={index}
                className="mt-5 list-disc space-y-2.5 pl-6 text-[1.0625rem] leading-[1.75] text-foreground/85 marker:text-primary"
              >
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex} className="pl-1">
                    <InlineText text={item} />
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol
                key={index}
                className="mt-5 list-decimal space-y-2.5 pl-6 text-[1.0625rem] leading-[1.75] text-foreground/85 marker:font-semibold marker:text-[#0a76a8] dark:marker:text-primary"
              >
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex} className="pl-1">
                    <InlineText text={item} />
                  </li>
                ))}
              </ol>
            );
          case "callout":
            return <Callout key={index} block={block} />;
          case "table":
            return <DataTable key={index} block={block} />;
          case "figure":
            return (
              <figure key={index} className="mt-10">
                <SiteImage
                  src={block.src}
                  alt={block.alt}
                  width={block.width}
                  height={block.height}
                  priority={block.priority === true}
                  loading={block.priority === true ? "eager" : "lazy"}
                  sizes="(min-width: 1088px) 704px, (min-width: 768px) 66vw, 100vw"
                  className="h-auto w-full rounded-2xl border border-border object-cover shadow-md"
                />
              </figure>
            );
          case "calculator":
            return <AutomationCalculator key={index} />;
          case "inventoryCalculator":
            return <InventoryEfficiencyCalculator key={index} />;
          case "assessment":
            return <BusinessReadinessAssessment key={index} />;
          case "digitalVisibilityAssessment":
            return <DigitalVisibilityAssessment key={index} />;
          case "visibilityPricing":
            return <VisibilityPromoPricing key={index} />;
          case "posWorkflow":
            return <PosWorkflowDiagram key={index} block={block} />;
          case "posGrowthLevels":
            return <PosGrowthLevels key={index} block={block} />;
        }
      })}
    </div>
  );
}
