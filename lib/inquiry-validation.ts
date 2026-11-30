/**
 * Server-side validation for `POST /api/inquiry`.
 *
 * Mandatory: full name + phone. Everything else is optional — an inquiry with
 * only a valid name and phone must be accepted. When an optional value IS
 * provided it is still checked (format / allowed option) so malformed data
 * never reaches the CRM or the notification email.
 *
 * Kept free of framework imports so it can be unit-tested directly.
 * (Relative `.ts` imports are intentional — see tsconfig allowImportingTsExtensions.)
 */

import { sanitizeAttribution, type Attribution } from "./analytics/attribution.ts";
import {
  companySizeOptions,
  industryOptions,
  leadSourceOptions,
  roleOptions,
  serviceOptions,
  type ConsultationFormData,
} from "./consultation.ts";
import {
  INQUIRY_MAX_LENGTHS,
  getContactIssues,
} from "./consultation-validation.ts";
import { normalizeLeadLanguage } from "./inquiry-lead-adapter.ts";

export type InquiryBody = ConsultationFormData & {
  source?: string;
  /** True only when Calendly confirmed a real booking on the schedule step. */
  scheduledViaCalendly?: boolean;
  /** Derived from NEXT_LOCALE cookie / Accept-Language when missing. */
  language?: "en" | "es";
  /** Client-generated idempotency key (one per form instance). */
  submissionId?: string;
  /**
   * Consent-gated campaign attribution (first/latest touch) for CRM hand-off.
   * Sanitised server-side; absent when the visitor did not consent.
   */
  attribution?: Attribution;
};

export type ParsedInquiry =
  | { ok: true; data: InquiryBody }
  | { ok: false; error: string };

const SUBMISSION_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export function isValidSubmissionId(value: unknown): value is string {
  return typeof value === "string" && SUBMISSION_ID_PATTERN.test(value);
}

function oneOf(options: readonly string[], value: string): boolean {
  return options.includes(value);
}

function tooLong(value: string, max: number): boolean {
  return value.length > max;
}

export function parseInquiryBody(raw: unknown): ParsedInquiry {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Invalid JSON body." };
  }

  const body = raw as Record<string, unknown>;
  const text = (key: string) => String(body[key] ?? "").trim();

  const fullName = text("fullName");
  const businessName = text("businessName");
  const email = text("email");
  const phone = text("phone");
  const referredBy = text("referredBy");
  const leadSource = text("leadSource");
  const industry = text("industry");
  const role = text("role");
  const companySize = text("companySize");
  const otherService = text("otherService");
  const challenge = text("challenge");
  const source = text("source") || "website";
  const scheduledViaCalendly = body.scheduledViaCalendly === true;
  const languageRaw = body.language;
  const language =
    typeof languageRaw === "string" && languageRaw.trim()
      ? normalizeLeadLanguage(languageRaw)
      : undefined;
  const submissionId = isValidSubmissionId(body.submissionId)
    ? body.submissionId
    : undefined;

  const servicesRaw = body.services;
  const services = Array.isArray(servicesRaw)
    ? servicesRaw.map((item) => String(item))
    : [];

  // 1) The only mandatory fields.
  const issues = getContactIssues({ fullName, phone, email });
  if (issues.fullName || issues.phone === "required") {
    return { ok: false, error: "Missing required fields." };
  }
  if (issues.phone === "invalid") {
    return { ok: false, error: "Invalid phone number." };
  }
  // 2) Optional email — validated only when provided.
  if (issues.email) {
    return { ok: false, error: "Invalid email address." };
  }

  // 3) Length bounds (mirror the NestJS DTO).
  const L = INQUIRY_MAX_LENGTHS;
  if (
    tooLong(fullName, L.fullName) ||
    tooLong(businessName, L.businessName) ||
    tooLong(email, L.email) ||
    tooLong(phone, L.phone) ||
    tooLong(referredBy, L.referredBy) ||
    tooLong(otherService, L.otherService) ||
    tooLong(challenge, L.challenge) ||
    tooLong(source, L.source)
  ) {
    return { ok: false, error: "One or more fields are too long." };
  }

  // 4) Optional selections: empty is fine, a provided value must be known.
  if (leadSource && !oneOf(leadSourceOptions, leadSource)) {
    return { ok: false, error: "Invalid lead source." };
  }
  if (industry && !oneOf(industryOptions, industry)) {
    return { ok: false, error: "Invalid industry." };
  }
  if (role && !oneOf(roleOptions, role)) {
    return { ok: false, error: "Invalid role." };
  }
  if (companySize && !oneOf(companySizeOptions, companySize)) {
    return { ok: false, error: "Invalid company size." };
  }
  for (const service of services) {
    if (!oneOf(serviceOptions, service)) {
      return { ok: false, error: "Invalid service selection." };
    }
  }

  // Null when hidden; optional free text when business-card attribution applies.
  const businessCardFrom =
    leadSource === "businessCard" ? text("businessCardFrom") : null;
  if (businessCardFrom && tooLong(businessCardFrom, L.businessCardFrom)) {
    return { ok: false, error: "One or more fields are too long." };
  }

  return {
    ok: true,
    data: {
      fullName,
      businessName,
      email,
      phone,
      referredBy,
      leadSource: leadSource as ConsultationFormData["leadSource"],
      businessCardFrom,
      industry: industry as ConsultationFormData["industry"],
      role: role as ConsultationFormData["role"],
      companySize: companySize as ConsultationFormData["companySize"],
      services: services as ConsultationFormData["services"],
      otherService,
      challenge,
      source,
      scheduledViaCalendly,
      language,
      submissionId,
      attribution: sanitizeAttribution(body.attribution) ?? undefined,
    },
  };
}
