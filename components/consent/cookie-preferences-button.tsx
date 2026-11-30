"use client";

import type { ReactNode } from "react";

import { requestOpenCookiePreferences } from "@/lib/analytics/consent";

/** Footer control that reopens the cookie preferences dialog. */
export function CookiePreferencesButton({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <button type="button" className={className} onClick={requestOpenCookiePreferences}>
      {children}
    </button>
  );
}
