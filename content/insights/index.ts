import type { InsightArticle } from "../../lib/insights/types.ts";
import { businessProcessesAutomateAi2026 } from "./business-processes-automate-ai-2026.ts";
import { excelVsCustomSoftware } from "./excel-vs-custom-software.ts";
import { howToGetYourBusinessOnGoogleAndGoogleMaps } from "./how-to-get-your-business-on-google-and-google-maps.ts";
import { inventoryManagementSoftwareSmallBusinesses } from "./inventory-management-software-small-businesses.ts";
import { landingPageVsProfessionalWebsite } from "./landing-page-vs-professional-website.ts";
import { posSystemsForSmallBusinesses } from "./pos-systems-for-small-businesses.ts";
import { websiteCostColombia2026 } from "./website-cost-colombia-2026.ts";

/**
 * Registry of every article module. To publish a new article: create its file
 * next to this one, import it here and add it to the list. `status: "draft"`
 * keeps it private (no page, no sitemap entry, no indexing).
 */
export const articles: InsightArticle[] = [
  websiteCostColombia2026,
  businessProcessesAutomateAi2026,
  excelVsCustomSoftware,
  inventoryManagementSoftwareSmallBusinesses,
  howToGetYourBusinessOnGoogleAndGoogleMaps,
  landingPageVsProfessionalWebsite,
  posSystemsForSmallBusinesses,
];
