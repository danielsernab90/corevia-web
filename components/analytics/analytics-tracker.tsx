"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { getButtonLocation } from "@/lib/analytics/cta-location";
import {
  classifyLinkClick,
  getPageContext,
  getProjectIdFromPath,
  pushGtmEvent,
  stripLocale,
  type PortfolioAnalyticsIndex,
} from "@/lib/analytics/gtm-events";

type AnalyticsTrackerProps = {
  portfolio: PortfolioAnalyticsIndex;
};

/**
 * One passive, document-level listener classifies link clicks (WhatsApp,
 * phone, email, social, portfolio live sites, service and consultation CTAs),
 * so tracking lives in one place instead of being scattered across ~25
 * components. A click produces at most one custom event. It never calls
 * preventDefault and never delays navigation.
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
            name: anchor.getAttribute("data-analytics-service") ?? undefined,
          },
          cta: anchor.getAttribute("data-analytics-cta") ?? undefined,
          currentProjectId: getProjectIdFromPath(window.location.pathname),
        });
        if (results.length === 0) return;

        const context = {
          ...getPageContext(window.location.pathname),
          button_location: getButtonLocation(anchor, window.location.pathname),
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

  // One view_portfolio per project-page navigation. Keyed without the locale
  // prefix so switching language on the same project is not counted as a new view.
  useEffect(() => {
    if (!pathname) return;
    const viewKey = stripLocale(pathname);
    if (lastViewedPath.current === viewKey) return;
    lastViewedPath.current = viewKey;

    const projectId = getProjectIdFromPath(pathname);
    if (!projectId) return;
    // Only real registry projects are reported, by their stable id.
    if (!portfolioRef.current.projects[projectId]) return;

    pushGtmEvent("view_portfolio", {
      ...getPageContext(pathname),
      project_name: projectId,
    });
  }, [pathname]);

  return null;
}
