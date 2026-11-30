import type { PortfolioAnalyticsIndex } from "@/lib/analytics/gtm-events";

import { localizeText } from "./localize";
import { portfolioProjects } from "./registry";

/**
 * Lookup used by the analytics tracker: stable project ids with their English
 * names, and the hostname of each live demo site. Only hostnames are kept —
 * full URLs are never sent to analytics.
 */
export function buildPortfolioAnalyticsIndex(): PortfolioAnalyticsIndex {
  const projects: Record<string, string> = {};
  const hosts: Record<string, string> = {};

  for (const project of portfolioProjects) {
    projects[project.prototypeId] = localizeText(project.name, "en");
    try {
      hosts[new URL(project.demo.url).hostname.toLowerCase()] =
        project.prototypeId;
    } catch {
      // Ignore malformed demo URLs; the registry validator reports them.
    }
  }

  return { projects, hosts };
}
