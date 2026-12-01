import type { InsightAuthorId } from "./types.ts";

/** Public author identities. Only verified brand facts — no invented people. */
export const insightAuthors: Record<
  InsightAuthorId,
  { name: string; schemaType: "Organization" }
> = {
  corevia: { name: "CoreVia Software", schemaType: "Organization" },
};
