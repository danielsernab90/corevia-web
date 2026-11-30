/**
 * Shared contact-field validators — safe for server and client.
 *
 * Product rule: the ONLY mandatory inquiry fields are full name and phone.
 * Everything else is optional; when an optional field is filled in, its
 * format is still validated (an empty optional field never errors).
 */

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function isValidPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

/** Optional email: empty is fine, a non-empty value must be well-formed. */
export function isEmptyOrValidEmail(value: string | null | undefined) {
  const trimmed = (value ?? "").trim();
  return trimmed.length === 0 || isValidEmail(trimmed);
}

/** Upper bounds that mirror the NestJS Leads DTO so no path accepts more. */
export const INQUIRY_MAX_LENGTHS = {
  fullName: 100,
  businessName: 200,
  email: 320,
  phone: 40,
  referredBy: 200,
  businessCardFrom: 200,
  otherService: 1000,
  challenge: 5000,
  source: 200,
} as const;

export type ContactIssueCode = "required" | "invalid";

export type ContactIssues = {
  fullName?: ContactIssueCode;
  phone?: ContactIssueCode;
  email?: ContactIssueCode;
};

/**
 * Single source of truth for contact validation (client messages and the
 * `/api/inquiry` route both build on this).
 *
 * - `fullName`: required
 * - `phone`: required, 7–15 digits
 * - `email`: optional, validated only when provided
 */
export function getContactIssues(input: {
  fullName?: string | null;
  phone?: string | null;
  email?: string | null;
}): ContactIssues {
  const issues: ContactIssues = {};
  const fullName = (input.fullName ?? "").trim();
  const phone = (input.phone ?? "").trim();

  if (!fullName) issues.fullName = "required";
  if (!phone) issues.phone = "required";
  else if (!isValidPhone(phone)) issues.phone = "invalid";
  if (!isEmptyOrValidEmail(input.email)) issues.email = "invalid";

  return issues;
}
