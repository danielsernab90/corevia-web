"use client";

import { motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Link } from "@/i18n/navigation";
import {
  ACCEPT_ALL,
  OPEN_COOKIE_PREFERENCES_EVENT,
  REJECT_ALL,
  readStoredConsent,
  saveConsent,
  type ConsentChoices,
} from "@/lib/analytics/consent";

/**
 * Cookie banner + preferences dialog (Google Consent Mode v2).
 *
 * Renders nothing on the server: the saved choice lives in localStorage, and
 * the inline <head> script has already applied it to Google before hydration.
 * The banner shows only until the visitor makes a choice; the footer's
 * "Cookie preferences" button reopens the dialog at any time.
 */
export function CookieConsent() {
  const t = useTranslations("CookieConsent");
  const reduceMotion = useReducedMotion();
  const titleId = useId();
  const descriptionId = useId();

  const [ready, setReady] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [draft, setDraft] = useState<ConsentChoices>(REJECT_ALL);
  const bannerRef = useRef<HTMLElement>(null);

  const openPreferences = useCallback(() => {
    const stored = readStoredConsent();
    setDraft(
      stored ? { analytics: stored.analytics, advertising: stored.advertising } : REJECT_ALL
    );
    setPreferencesOpen(true);
  }, []);

  useEffect(() => {
    setBannerOpen(readStoredConsent() === null);
    setReady(true);
    window.addEventListener(OPEN_COOKIE_PREFERENCES_EVENT, openPreferences);
    return () => window.removeEventListener(OPEN_COOKIE_PREFERENCES_EVENT, openPreferences);
  }, [openPreferences]);

  // Publish the banner height so fixed floating controls (the WhatsApp button)
  // can rise above it instead of overlapping its buttons.
  const bannerVisible = bannerOpen && !preferencesOpen;
  useEffect(() => {
    const root = document.documentElement;
    const banner = bannerRef.current;
    if (!bannerVisible || !banner) {
      root.style.removeProperty("--cookie-banner-offset");
      return;
    }
    const publish = () =>
      root.style.setProperty("--cookie-banner-offset", `${banner.offsetHeight}px`);
    publish();
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(publish) : null;
    observer?.observe(banner);
    return () => {
      observer?.disconnect();
      root.style.removeProperty("--cookie-banner-offset");
    };
  }, [bannerVisible, ready]);

  const commit = useCallback((choices: ConsentChoices) => {
    saveConsent(choices);
    setBannerOpen(false);
    setPreferencesOpen(false);
  }, []);

  if (!ready) return null;

  return (
    <>
      {bannerOpen && !preferencesOpen ? (
        <motion.section
          ref={bannerRef}
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          data-analytics-location="cookie_banner"
          className="fixed inset-x-0 bottom-0 z-[45] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:pb-5"
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        >
          <div className="mx-auto max-w-5xl rounded-2xl border border-white/10 bg-[#07121e]/95 p-5 text-secondary-foreground shadow-[0_18px_50px_rgb(3_10_18/0.45)] backdrop-blur-xl md:p-6 lg:flex lg:items-center lg:gap-8">
            <div className="min-w-0 flex-1">
              <p
                id={titleId}
                className="font-display text-lg font-semibold tracking-tight text-white"
              >
                {t("banner.title")}
              </p>
              <p
                id={descriptionId}
                className="mt-1.5 text-sm leading-relaxed text-[#b3c7d5]"
              >
                {t("banner.description")}{" "}
                <Link
                  href="/privacy"
                  className="font-medium text-white underline underline-offset-4 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {t("banner.privacyLink")}
                </Link>
              </p>
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:mt-0 lg:shrink-0 lg:flex-nowrap">
              <Button size="lg" onClick={() => commit(ACCEPT_ALL)}>
                {t("acceptAll")}
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-white/25 bg-transparent text-secondary-foreground hover:bg-white/10 hover:text-secondary-foreground dark:border-white/25 dark:bg-transparent dark:hover:bg-white/10"
                onClick={() => commit(REJECT_ALL)}
              >
                {t("rejectAll")}
              </Button>
              <Button
                size="lg"
                variant="ghost"
                className="text-[#b3c7d5] hover:bg-white/10 hover:text-white dark:hover:bg-white/10"
                onClick={openPreferences}
              >
                {t("customize")}
              </Button>
            </div>
          </div>
        </motion.section>
      ) : null}

      <Dialog open={preferencesOpen} onOpenChange={setPreferencesOpen}>
        <DialogPopup data-analytics-location="cookie_preferences" className="max-w-lg">
          <div className="flex items-start justify-between gap-4 border-b border-border px-5 pt-5 pb-4 sm:px-6">
            <div className="min-w-0">
              <DialogTitle>{t("preferences.title")}</DialogTitle>
              <DialogDescription className="mt-1.5 leading-relaxed">
                {t("preferences.description")}
              </DialogDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("close")}
              onClick={() => setPreferencesOpen(false)}
            >
              <X />
            </Button>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-5 sm:px-6">
            <ConsentCategory
              title={t("categories.essential.title")}
              description={t("categories.essential.description")}
              control={() => (
                <span
                  className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
                >
                  {t("alwaysActive")}
                </span>
              )}
            />
            <ConsentCategory
              title={t("categories.analytics.title")}
              description={t("categories.analytics.description")}
              control={(labelId, descId) => (
                <Switch
                  aria-labelledby={labelId}
                  aria-describedby={descId}
                  checked={draft.analytics}
                  onCheckedChange={(checked) =>
                    setDraft((prev) => ({ ...prev, analytics: checked }))
                  }
                />
              )}
            />
            <ConsentCategory
              title={t("categories.advertising.title")}
              description={t("categories.advertising.description")}
              control={(labelId, descId) => (
                <Switch
                  aria-labelledby={labelId}
                  aria-describedby={descId}
                  checked={draft.advertising}
                  onCheckedChange={(checked) =>
                    setDraft((prev) => ({ ...prev, advertising: checked }))
                  }
                />
              )}
            />
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            <Button variant="outline" size="lg" onClick={() => commit(REJECT_ALL)}>
              {t("rejectAll")}
            </Button>
            <Button variant="outline" size="lg" onClick={() => commit(draft)}>
              {t("save")}
            </Button>
            <Button size="lg" onClick={() => commit(ACCEPT_ALL)}>
              {t("acceptAll")}
            </Button>
          </div>
        </DialogPopup>
      </Dialog>
    </>
  );
}

function ConsentCategory({
  title,
  description,
  control,
}: {
  title: string;
  description: string;
  control: (labelId: string, descriptionId: string) => ReactNode;
}) {
  const labelId = useId();
  const descriptionId = useId();
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-4">
      <div className="flex items-center justify-between gap-4">
        <p id={labelId} className="text-sm font-semibold text-foreground">
          {title}
        </p>
        {control(labelId, descriptionId)}
      </div>
      <p id={descriptionId} className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}
