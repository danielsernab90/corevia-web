import { randomUUID } from "node:crypto";
import os from "node:os";
import { after, NextResponse } from "next/server";
import { Resend } from "resend";

import {
  insertCoreviaInquiry,
  getCommandStationDbPath,
} from "@/lib/command-station-db";
import { runOncePerSubmission, type StoredResult } from "@/lib/inquiry-dedupe";
import { parseInquiryBody, type InquiryBody } from "@/lib/inquiry-validation";
import { buildInquiryEmail } from "@/lib/inquiry-email";
import {
  forwardLeadToCommandStation,
  mapInquiryToCommandStationLead,
} from "@/lib/command-station-leads";
import {
  forwardLeadToCoreviaApi,
  mapInquiryToCreateLeadDto,
  normalizeLeadLanguage,
} from "@/lib/inquiry-lead-adapter";

export const runtime = "nodejs";

/** Schedule CS forward after the response; never affects visitor success. */
function scheduleCommandStationLeadForward(
  inquiry: Parameters<typeof mapInquiryToCommandStationLead>[0]
): void {
  after(async () => {
    const result = await forwardLeadToCommandStation(
      mapInquiryToCommandStationLead(inquiry)
    );
    if (result.ok) {
      console.log(
        `[inquiry] Forwarded lead to Command Station — id=${result.id}`
      );
      return;
    }
    console.warn(
      `[inquiry] Command Station lead capture skipped/failed (non-blocking): ${result.error}`
    );
  });
}

/**
 * Website inquiry adapter (NOT a second CRM).
 *
 * The consultation UI always posts here (`POST /api/inquiry`). It must never
 * call NestJS (`/api/v1/leads`) from the browser — that keeps:
 * - Calendly + modal + form contracts stable
 * - Secrets / internal API URLs off the client
 * - One place to dual-write, fall back, and later add Sheets/Drive via Nest
 *
 * Primary path: forward a mapped Lead to the shared NestJS API.
 * Temporary fallback: local SQLite + Resend email (unchanged behavior).
 */

/** Keeps the local macOS username out of any publicly returned error text. */
function redactHome(value: string | undefined): string | null {
  if (!value) return null;
  const home = os.homedir();
  return home ? value.split(home).join("~") : value;
}

/** Resolve UI language without requiring the consultation form to send it. */
function resolveRequestLanguage(
  request: Request,
  bodyLanguage: "en" | "es" | undefined
): "en" | "es" {
  if (bodyLanguage) return bodyLanguage;

  const cookieHeader = request.headers.get("cookie") ?? "";
  const localeCookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("NEXT_LOCALE="))
    ?.slice("NEXT_LOCALE=".length);

  if (localeCookie) return normalizeLeadLanguage(localeCookie);

  const accept = request.headers.get("accept-language");
  if (accept) return normalizeLeadLanguage(accept.split(",")[0]);

  return "en";
}

async function sendInquiryEmailNotification(
  id: string,
  data: InquiryBody,
  meta: { dbSaved: boolean }
): Promise<{ sent: boolean; skippedReason?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const to =
    process.env.INQUIRY_NOTIFY_EMAIL?.trim() || "coreviasoftware1@gmail.com";
  const from =
    process.env.INQUIRY_FROM_EMAIL?.trim() || "Corevia Inquiries <onboarding@resend.dev>";

  if (!apiKey) {
    console.warn(
      "[inquiry] RESEND_API_KEY not set — skipping email notification safety net."
    );
    return { sent: false, skippedReason: "RESEND_API_KEY not configured" };
  }

  // Never log the API key (or any part of it) or the recipient/customer data.
  console.log("[inquiry] Sending notification email via Resend.");

  try {
    const resend = new Resend(apiKey);
    const { subject, text, html } = buildInquiryEmail(id, data, {
      dbSaved: meta.dbSaved,
      dbPath: getCommandStationDbPath(),
    });
    const { data: accepted, error } = await resend.emails.send({
      from,
      to: [to],
      subject,
      text,
      html,
    });

    if (error) {
      console.error("[inquiry] Resend email failed:", error);
      return { sent: false, skippedReason: error.message };
    }

    // Resend accepted the request; this is dispatch, not inbox delivery.
    console.log(
      `[inquiry] Resend accepted notification email — messageId=${accepted?.id ?? "unknown"}`
    );
    return { sent: true };
  } catch (error) {
    console.error("[inquiry] Resend email threw:", error);
    return {
      sent: false,
      skippedReason: error instanceof Error ? error.message : "Email send failed",
    };
  }
}

async function persistInquiryFallback(
  id: string,
  data: InquiryBody
): Promise<{
  dbSaved: boolean;
  dbError?: string;
  email: { sent: boolean; skippedReason?: string };
}> {
  // Temporary fallback until NestJS Leads is fully validated in production.
  // Do not remove until Command Center consumes Nest as the sole source of truth.
  let dbSaved = false;
  let dbError: string | undefined;
  try {
    insertCoreviaInquiry({
      id,
      ...data,
    });
    dbSaved = true;
  } catch (error) {
    dbError = error instanceof Error ? error.message : String(error);
    console.error(
      `[inquiry] SQLite insert failed (db=${getCommandStationDbPath()}):`,
      error
    );
  }

  const email = await sendInquiryEmailNotification(id, data, { dbSaved });
  return { dbSaved, dbError, email };
}

/** Persist + notify one validated inquiry. Returns the HTTP result to send. */
async function processInquiry(
  inquiry: InquiryBody
): Promise<StoredResult<Record<string, unknown>>> {
  // 1) Primary path — shared NestJS Leads API (source of truth going forward).
  const leadPayload = mapInquiryToCreateLeadDto(inquiry);
  const nestResult = await forwardLeadToCoreviaApi(leadPayload);

  if (nestResult.ok) {
    console.log(
      `[inquiry] Forwarded lead to NestJS Leads API — id=${nestResult.id}`
    );
    scheduleCommandStationLeadForward(inquiry);
    return {
      status: 200,
      body: {
        ok: true,
        id: nestResult.id,
        persistedVia: "corevia-api",
        dbSaved: false,
        emailNotification: {
          sent: false,
          skippedReason: "Persisted via NestJS Leads API",
        },
      },
    };
  }

  console.error(
    `[inquiry] NestJS Leads API unavailable — falling back to SQLite/email:`,
    nestResult.error
  );

  // 2) Fallback — existing SQLite + Resend path (must not lose the lead).
  const fallbackId = randomUUID();
  const fallback = await persistInquiryFallback(fallbackId, inquiry);

  if (!fallback.dbSaved && !fallback.email.sent) {
    console.error(
      `[inquiry] NestJS + BOTH fallback paths failed — nest="${nestResult.error}", db="${fallback.dbError}", email="${fallback.email.skippedReason}"`
    );
    return {
      status: 500,
      body: {
        error:
          "Could not save your inquiry. Please try again or contact us another way.",
        diagnostics: {
          nestError: nestResult.error,
          dbSaved: fallback.dbSaved,
          dbError: redactHome(fallback.dbError),
          emailSent: fallback.email.sent,
          emailError: redactHome(fallback.email.skippedReason),
          resendKeyPresent: Boolean(process.env.RESEND_API_KEY?.trim()),
          coreviaApiConfigured: Boolean(process.env.COREVIA_API_URL?.trim()),
        },
      },
    };
  }

  scheduleCommandStationLeadForward(inquiry);

  return {
    status: 200,
    body: {
      ok: true,
      id: fallbackId,
      persistedVia: "fallback",
      dbSaved: fallback.dbSaved,
      emailNotification: fallback.email,
    },
  };
}

export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = parseInquiryBody(raw);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const language = resolveRequestLanguage(request, parsed.data.language);
  const inquiry: InquiryBody = { ...parsed.data, language };

  // Same submissionId (double click, retry after a lost response) replays the
  // first successful result — never a second lead, email, or CRM record.
  const { result, replayed } = await runOncePerSubmission(
    inquiry.submissionId,
    () => processInquiry(inquiry)
  );
  if (replayed) {
    console.log("[inquiry] Duplicate submission suppressed (replayed result).");
  }

  return NextResponse.json(result.body, { status: result.status });
}
