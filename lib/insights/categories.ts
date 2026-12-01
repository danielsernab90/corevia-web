import { INSIGHT_CATEGORY_IDS, type InsightCategoryId } from "./types.ts";

/**
 * Display order of the category filters. Labels are translated in messages
 * (`Insights.categories.<id>`); a category is only shown to visitors once at
 * least one published article uses it (see `getPublishedCategories`).
 */
export const insightCategoryOrder: readonly InsightCategoryId[] =
  INSIGHT_CATEGORY_IDS;

export function isInsightCategory(value: string): value is InsightCategoryId {
  return (INSIGHT_CATEGORY_IDS as readonly string[]).includes(value);
}
