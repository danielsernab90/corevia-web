import type { InsightBlock } from "@/lib/insights/types";
import { cn } from "@/lib/utils";

type PosWorkflowBlock = Extract<InsightBlock, { type: "posWorkflow" }>;

/**
 * Lightweight, accessible diagram of how a connected POS can exchange data
 * with payments, inventory, invoicing and analytics modules.
 */
export function PosWorkflowDiagram({ block }: { block: PosWorkflowBlock }) {
  return (
    <figure
      className="mt-10 rounded-2xl border border-border bg-card p-5 shadow-sm md:p-8"
      aria-label={`${block.customerLabel} → ${block.systemLabel}`}
    >
      <div className="flex flex-col items-center gap-3 md:gap-4">
        <WorkflowNode label={block.customerLabel} tone="muted" />
        <WorkflowArrow className="hidden md:block" />
        <WorkflowArrowMobile className="md:hidden" />
        <WorkflowNode label={block.systemLabel} tone="primary" emphasize />

        <WorkflowArrow className="hidden md:block" />
        <WorkflowArrowMobile className="md:hidden" />

        <ul className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {block.modules.map((module) => (
            <li key={module}>
              <WorkflowNode label={module} tone="muted" className="h-full w-full" />
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="mt-5 text-center text-sm leading-relaxed text-muted-foreground">
        {block.caption}
      </figcaption>
    </figure>
  );
}

function WorkflowNode({
  label,
  tone,
  emphasize = false,
  className,
}: {
  label: string;
  tone: "primary" | "muted";
  emphasize?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-14 max-w-xl items-center justify-center rounded-xl border px-4 py-3 text-center text-sm font-medium md:text-[0.9375rem]",
        tone === "primary"
          ? "border-primary/40 bg-primary-soft text-foreground"
          : "border-border bg-muted/50 text-foreground",
        emphasize && "font-semibold md:text-base",
        className
      )}
    >
      {label}
    </div>
  );
}

function WorkflowArrow({ className }: { className?: string }) {
  return (
    <svg
      className={cn("h-8 w-6 text-primary", className)}
      viewBox="0 0 24 32"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 2v22M5 17l7 7 7-7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WorkflowArrowMobile({ className }: { className?: string }) {
  return (
    <svg
      className={cn("h-6 w-5 text-primary", className)}
      viewBox="0 0 20 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M10 2v16M4 12l6 6 6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
