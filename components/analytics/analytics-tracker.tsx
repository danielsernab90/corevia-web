"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { getCtaLocation } from "@/lib/analytics/cta-location";
import {
  classifyLinkClick,
  getPageContext,
  getProjectIdFromPath,
  pushGtmEvent,
  type PortfolioAnalyticsIndex,
} from "@/lib/analytics/gtm-events";

type AnalyticsTrackerProps = {
  portfolio: PortfolioAnalyticsIndex;
};

/**
 * One passive, document-level listener classifies link clicks (WhatsApp,
 * phone, email, social, portfolio live sites, consultation and service CTAs),
 * so tracking lives in one place instead of being scattered across ~25
 * components. It never calls preventDefault and never delays navigation.
 *
 * Page views are NOT sent from here: the GTM Google tag already sends the
 * initial page_view and history-change page views (Enhanced Measurement), and
 * a second mechanism would double-count.
 */
export function AnalyticsTracker({ portfolio }: AnalyticsTrackerProps) {
  const pathname = usePathname();
  const lastViewedPath = useRef<string | null>(null);
  const portfolioRef = useRef(portfolio);
  portfolioRef.current = portfolio;

  useEffect(() => {
    function onClick(event: MouseEvent) {
      try {
        // auxclick also fires for right-click; only the middle button opens a link.
        if (event.type === "auxclick" && event.button !== 1) return;
        const target = event.target;
        if (!(target instanceof Element)) return;
        const anchor = target.closest("a[href]");
        if (!anchor) return;

        const href = anchor.getAttribute("href");
        if (!href) return;

        const results = classifyLinkClick({
          href,
          pageOrigin: window.location.origin,
          portfolio: portfolioRef.current,
          service: {
            id: anchor.getAttribute("data-analytics-service-id") ?? undefined,
            name: anchor.getAttribute("data-analytics-service-name") ?? undefined,
          },
        });
        if (results.length === 0) return;

        const context = {
          ...getPageContext(window.location.pathname),
          cta_location: getCtaLocation(anchor),
        };
        for (const { event: name, params } of results) {
          pushGtmEvent(name, { ...context, ...params });
        }
      } catch {
        // Analytics must never interfere with the click.
      }
    }

    document.addEventListener("click", onClick, { capture: true, passive: true });
    document.addEventListener("auxclick", onClick, { capture: true, passive: true });
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("auxclick", onClick, { capture: true });
    };
  }, []);

  // One portfolio_project_view per project-page navigation.
  useEffect(() => {
    if (!pathname || lastViewedPath.current === pathname) return;
    lastViewedPath.current = pathname;

    const projectId = getProjectIdFromPath(pathname);
    if (!projectId) return;
    const projectName = portfolioRef.current.projects[projectId];
    if (!projectName) return;

    pushGtmEvent("portfolio_project_view", {
      ...getPageContext(pathname),
      project_id: projectId,
      project_name: projectName,
    });
  }, [pathname]);

  return null;
}
