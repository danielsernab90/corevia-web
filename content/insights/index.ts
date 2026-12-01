import type { InsightArticle } from "../../lib/insights/types.ts";
import { websiteCostColombia2026 } from "./website-cost-colombia-2026.ts";

/**
 * Registry of every article module. To publish a new article: create its file
 * next to this one, import it here and add it to the list. `status: "draft"`
 * keeps it private (no page, no sitemap entry, no indexing).
 *
 * Planned, NOT yet written (do not add placeholders for them):
 *  - 10 Business Processes You Can Automate
 *  - Excel vs. Custom Software: When Is It Time to Upgrade?
 */
export const articles: InsightArticle[] = [websiteCostColombia2026];
