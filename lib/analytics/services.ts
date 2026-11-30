/**
 * Stable, locale-independent service identifiers for analytics.
 *
 * Only services CoreVia actually offers are listed — one per capability group
 * on the Services page. Examples such as ERP, digital catalog or a separate
 * multimedia service are intentionally absent: the site does not offer them as
 * standalone services (video/creative work is part of `digital_growth`).
 *
 * Dependency-free (no `@/` aliases) so it runs in the browser, the API route
 * and the Node test runner.
 */

export const ANALYTICS_SERVICE_IDS = [
  "custom_software",
  "ai_automation",
  "crm_dashboards",
  "web_development",
  "business_integrations",
  "digital_growth",
] as const;

export type AnalyticsServiceId = (typeof ANALYTICS_SERVICE_IDS)[number];

/** Services page capability group key (`lib/services.ts`) → analytics id. */
export const SERVICE_GROUP_TO_ID: Record<string, AnalyticsServiceId> = {
  customSoftware: "custom_software",
  aiAutomation: "ai_automation",
  dashboards: "crm_dashboards",
  websites: "web_development",
  integrations: "business_integrations",
  digitalGrowth: "digital_growth",
};

/**
 * Inquiry-form service option (`lib/consultation.ts`) → analytics id.
 * Options that are not one of CoreVia's capability groups (consulting, support,
 * "other", …) deliberately map to nothing.
 */
export const FORM_SERVICE_TO_ID: Record<string, AnalyticsServiceId> = {
  aiSolutions: "ai_automation",
  aiAssistants: "ai_automation",
  workflowAutomation: "ai_automation",
  customSoftware: "custom_software",
  webApps: "custom_software",
  mobileApps: "custom_software",
  crmErp: "crm_dashboards",
  dashboards: "crm_dashboards",
  analytics: "crm_dashboards",
  integrations: "business_integrations",
  websiteDesign: "web_development",
};

export function serviceGroupToAnalyticsId(key: string): AnalyticsServiceId | undefined {
  return SERVICE_GROUP_TO_ID[key];
}

/**
 * `service_name` for `generate_lead`: set only when every selected service
 * that maps to a capability group maps to the SAME one. Several different
 * groups (or none) → undefined, so the event never guesses.
 */
export function resolveLeadServiceName(
  selected: readonly string[] | undefined
): AnalyticsServiceId | undefined {
  const ids = new Set<AnalyticsServiceId>();
  for (const option of selected ?? []) {
    const id = FORM_SERVICE_TO_ID[option];
    if (id) ids.add(id);
  }
  return ids.size === 1 ? [...ids][0] : undefined;
}
