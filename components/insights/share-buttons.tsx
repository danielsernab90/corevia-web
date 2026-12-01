"use client";

import { Check, Link2, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { FacebookIcon } from "@/components/icons/facebook-icon";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { cn } from "@/lib/utils";

type ShareButtonsProps = {
  /** Absolute canonical URL of the article. */
  url: string;
  title: string;
  className?: string;
};

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="#0A66C2">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
    </svg>
  );
}

const BUTTON =
  "inline-flex min-h-10 items-center gap-2 rounded-pill border border-border bg-background px-3.5 text-sm font-medium text-foreground/85 transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none";

/**
 * Share controls. These are real <button>s (not links to facebook.com or
 * wa.me) on purpose: the site-wide click classifier treats links to those
 * hosts as social-profile / WhatsApp-contact interactions, and sharing an
 * article is neither. Only the public canonical URL and title are shared.
 */
export function ShareButtons({ url, title, className }: ShareButtonsProps) {
  const t = useTranslations("Insights");
  const [copied, setCopied] = useState<"idle" | "ok" | "failed">("idle");
  const [canNativeShare, setCanNativeShare] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  function open(shareUrl: string) {
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("ok");
    } catch {
      setCopied("failed");
    }
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied("idle"), 2200);
  }

  const encodedUrl = encodeURIComponent(url);
  const networks: { id: string; label: string; icon: ReactNode; href: string }[] = [
    {
      id: "linkedin",
      label: t("networks.linkedin"),
      icon: <LinkedInIcon className="size-4" />,
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
    {
      id: "facebook",
      label: t("networks.facebook"),
      icon: <FacebookIcon className="size-4" />,
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
    {
      id: "whatsapp",
      label: t("networks.whatsapp"),
      icon: <WhatsAppIcon className="size-4 text-[#25D366]" />,
      href: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`,
    },
  ];

  return (
    <div className={cn("space-y-3", className)}>
      <p className="text-caption font-semibold tracking-[0.14em] text-foreground uppercase">
        {t("article.share")}
      </p>
      <div className="flex flex-wrap gap-2">
        {networks.map((network) => (
          <button
            key={network.id}
            type="button"
            className={BUTTON}
            aria-label={t("article.shareOn", { network: network.label })}
            onClick={() => open(network.href)}
          >
            {network.icon}
            <span>{network.label}</span>
          </button>
        ))}
        <button type="button" className={BUTTON} onClick={copy}>
          {copied === "ok" ? (
            <Check aria-hidden className="size-4 text-success" />
          ) : (
            <Link2 aria-hidden className="size-4" />
          )}
          <span>{copied === "ok" ? t("article.copied") : t("article.copyLink")}</span>
        </button>
        {canNativeShare ? (
          <button
            type="button"
            className={BUTTON}
            onClick={() => {
              void navigator.share({ title, url }).catch(() => undefined);
            }}
          >
            <Share2 aria-hidden className="size-4" />
            <span>{t("article.nativeShare")}</span>
          </button>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {copied === "ok" ? t("article.copied") : copied === "failed" ? t("article.copyFailed") : ""}
      </p>
    </div>
  );
}
