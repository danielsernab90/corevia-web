/**
 * Regression tests for the contact-form optimisation:
 *  - only full name + phone are mandatory (client + server rules)
 *  - optional fields are validated only when filled
 *  - minimal inquiries survive email / CRM mapping without "undefined"/"null"
 *  - idempotent submissions (no duplicate leads)
 *  - Skip / quick-submit wiring and EN/ES translation parity
 *  - readability guarantees: controls set their own colours, AA contrast tokens
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  getContactIssues,
  isEmptyOrValidEmail,
} from "../lib/consultation-validation.ts";
import { mapInquiryToCommandStationLead } from "../lib/command-station-leads.ts";
import {
  resetSubmissionStore,
  runOncePerSubmission,
} from "../lib/inquiry-dedupe.ts";
import { buildInquiryEmail } from "../lib/inquiry-email.ts";
import { mapInquiryToCreateLeadDto } from "../lib/inquiry-lead-adapter.ts";
import { isValidSubmissionId, parseInquiryBody } from "../lib/inquiry-validation.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const minimal = { fullName: "QA Test Person", phone: "+57 324 000 0000" };

// ── Server validation ────────────────────────────────────────────────────────

test("minimal inquiry (name + phone only) is accepted", () => {
  const result = parseInquiryBody(minimal);
  assert.equal(result.ok, true);
  assert.equal(result.data.fullName, "QA Test Person");
  assert.equal(result.data.email, "");
  assert.equal(result.data.leadSource, "");
  assert.equal(result.data.industry, "");
  assert.deepEqual(result.data.services, []);
  assert.equal(result.data.businessCardFrom, null);
});

test("every optional field may be empty / explicitly blank", () => {
  const result = parseInquiryBody({
    ...minimal,
    businessName: "",
    email: "   ",
    referredBy: "",
    leadSource: "",
    businessCardFrom: null,
    industry: "",
    role: "",
    companySize: "",
    services: [],
    otherService: "",
    challenge: "",
  });
  assert.equal(result.ok, true);
});

test("a fully populated inquiry is accepted", () => {
  const result = parseInquiryBody({
    ...minimal,
    businessName: "Acme",
    email: "qa@example.invalid",
    referredBy: "Someone",
    leadSource: "businessCard",
    businessCardFrom: "Daniel",
    industry: "dental",
    role: "owner",
    companySize: "small",
    services: ["customSoftware", "other"],
    otherService: "Something else",
    challenge: "We need a system.",
    submissionId: "11111111-2222-3333-4444-555555555555",
  });
  assert.equal(result.ok, true);
  assert.equal(result.data.businessCardFrom, "Daniel");
  assert.equal(result.data.submissionId, "11111111-2222-3333-4444-555555555555");
});

test("name and phone remain mandatory", () => {
  assert.equal(parseInquiryBody({ phone: minimal.phone }).ok, false);
  assert.equal(parseInquiryBody({ fullName: "   ", phone: minimal.phone }).ok, false);
  assert.equal(parseInquiryBody({ fullName: minimal.fullName }).ok, false);
  assert.equal(parseInquiryBody({ fullName: minimal.fullName, phone: " " }).ok, false);
  assert.match(parseInquiryBody({ phone: minimal.phone }).error, /required/i);
});

test("invalid phone is rejected; email is not a substitute", () => {
  for (const phone of ["abc", "12345", "1".repeat(16)]) {
    const r = parseInquiryBody({ fullName: "A", phone });
    assert.equal(r.ok, false, phone);
    assert.match(r.error, /phone/i);
  }
  assert.equal(
    parseInquiryBody({ fullName: "A", email: "a@b.co" }).ok,
    false,
    "email alone must not satisfy the phone requirement"
  );
});

test("optional email: empty OK, filled-but-invalid rejected", () => {
  assert.equal(parseInquiryBody({ ...minimal, email: "" }).ok, true);
  const bad = parseInquiryBody({ ...minimal, email: "not-an-email" });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /email/i);
  assert.equal(isEmptyOrValidEmail(undefined), true);
  assert.equal(isEmptyOrValidEmail(""), true);
  assert.equal(isEmptyOrValidEmail("a@b.co"), true);
  assert.equal(isEmptyOrValidEmail("a@b"), false);
});

test("provided optional selections must still be known values", () => {
  assert.equal(parseInquiryBody({ ...minimal, industry: "nope" }).ok, false);
  assert.equal(parseInquiryBody({ ...minimal, role: "nope" }).ok, false);
  assert.equal(parseInquiryBody({ ...minimal, companySize: "nope" }).ok, false);
  assert.equal(parseInquiryBody({ ...minimal, leadSource: "nope" }).ok, false);
  assert.equal(parseInquiryBody({ ...minimal, services: ["nope"] }).ok, false);
});

test("'other' service no longer requires a description", () => {
  assert.equal(
    parseInquiryBody({ ...minimal, services: ["other"], otherService: "" }).ok,
    true
  );
});

test("oversized values are rejected and non-object bodies are invalid", () => {
  assert.equal(parseInquiryBody({ ...minimal, challenge: "x".repeat(5001) }).ok, false);
  assert.equal(parseInquiryBody({ fullName: "x".repeat(101), phone: minimal.phone }).ok, false);
  assert.equal(parseInquiryBody(null).ok, false);
  assert.equal(parseInquiryBody([]).ok, false);
  assert.equal(parseInquiryBody("nope").ok, false);
});

test("submissionId must look like an opaque id; junk is ignored, not fatal", () => {
  assert.equal(isValidSubmissionId("11111111-2222-3333-4444-555555555555"), true);
  assert.equal(isValidSubmissionId("short"), false);
  assert.equal(isValidSubmissionId("has spaces and <script>"), false);
  const r = parseInquiryBody({ ...minimal, submissionId: "<script>" });
  assert.equal(r.ok, true);
  assert.equal(r.data.submissionId, undefined);
});

// ── Client rules (shared) ────────────────────────────────────────────────────

test("getContactIssues mirrors the product rule", () => {
  assert.deepEqual(getContactIssues(minimal), {});
  assert.deepEqual(getContactIssues({ ...minimal, email: "" }), {});
  assert.deepEqual(getContactIssues({ fullName: "", phone: "" }), {
    fullName: "required",
    phone: "required",
  });
  assert.deepEqual(getContactIssues({ ...minimal, phone: "12" }), { phone: "invalid" });
  assert.deepEqual(getContactIssues({ ...minimal, email: "x" }), { email: "invalid" });
});

// ── Downstream handling of a minimal lead ────────────────────────────────────

test("notification email for a minimal lead has no undefined/null text", () => {
  const parsed = parseInquiryBody(minimal);
  const { subject, text, html } = buildInquiryEmail("test-id", parsed.data, {
    dbSaved: false,
    dbPath: "/tmp/test-inquiries.db",
  });
  for (const body of [subject, text, html]) {
    assert.doesNotMatch(body, /\bundefined\b/);
    assert.doesNotMatch(body, /\bnull\b/);
    assert.doesNotMatch(body, /\bNaN\b/);
  }
  assert.match(subject, /QA Test Person/);
  assert.match(text, /Not provided/);
  assert.match(text, /\+57 324 000 0000/);
});

test("CRM payloads for a minimal lead carry no invented data", () => {
  const parsed = parseInquiryBody(minimal);
  const nest = mapInquiryToCreateLeadDto({ ...parsed.data, language: "es" });
  assert.equal(nest.email, "");
  assert.equal(nest.businessName, null);
  assert.equal(nest.projectDescription, null);
  assert.equal(nest.leadSource, null);
  assert.equal(nest.language, "es");

  const cs = mapInquiryToCommandStationLead(parsed.data);
  assert.equal(cs.email, "");
  assert.equal(cs.name, "QA Test Person");
  assert.doesNotMatch(cs.message, /undefined|null/);
});

// ── Duplicate suppression ────────────────────────────────────────────────────

test("same submissionId runs the work once and replays the result", async () => {
  resetSubmissionStore();
  let calls = 0;
  const work = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 20));
    return { status: 200, body: { ok: true, id: `lead-${calls}` } };
  };
  const [a, b, c] = await Promise.all([
    runOncePerSubmission("dup-key-000001", work),
    runOncePerSubmission("dup-key-000001", work),
    runOncePerSubmission("dup-key-000001", work),
  ]);
  assert.equal(calls, 1, "work must run exactly once for concurrent duplicates");
  assert.deepEqual(
    [a.result.body.id, b.result.body.id, c.result.body.id],
    ["lead-1", "lead-1", "lead-1"]
  );
  assert.equal([a, b, c].filter((x) => x.replayed).length, 2);
  const later = await runOncePerSubmission("dup-key-000001", work);
  assert.equal(later.replayed, true);
  assert.equal(calls, 1);
});

test("failed submissions are not remembered (user can retry); different ids are independent", async () => {
  resetSubmissionStore();
  let calls = 0;
  const failing = async () => {
    calls += 1;
    return { status: 500, body: { error: "boom" } };
  };
  await runOncePerSubmission("retry-key-00001", failing);
  await runOncePerSubmission("retry-key-00001", failing);
  assert.equal(calls, 2);

  const ok = async () => ({ status: 200, body: { ok: true } });
  const one = await runOncePerSubmission("other-key-00001", ok);
  const two = await runOncePerSubmission("other-key-00002", ok);
  assert.equal(one.replayed || two.replayed, false);

  let noKey = 0;
  await runOncePerSubmission(undefined, async () => ((noKey += 1), { status: 200, body: {} }));
  await runOncePerSubmission(undefined, async () => ((noKey += 1), { status: 200, body: {} }));
  assert.equal(noKey, 2, "no key → no dedupe");
});

// ── Form wiring (static) ─────────────────────────────────────────────────────

test("Skip is never offered on the required step and quick submit re-validates", () => {
  const flow = read("components/sections/book-consultation/consultation-form-flow.tsx");
  assert.match(flow, /const isOptionalStep = step > 0 && step < FORM_STEPS/);
  assert.match(flow, /if \(step === 0 \|\| isSchedule\) return;/);
  // submitInquiry validates the required fields before any network call
  const submit = flow.slice(flow.indexOf("const submitInquiry = async"));
  assert.ok(
    submit.indexOf("validateContactFields") < submit.indexOf('fetch("/api/inquiry"'),
    "required-field validation must precede the request"
  );
  assert.match(submit, /submitLockRef\.current/);
  assert.match(submit, /submissionId/);
  // exactly one analytics call site, after the ok check, guarded to once
  assert.equal((flow.match(/trackGenerateLead\(/g) || []).length, 1);
  assert.ok(submit.indexOf("if (!response.ok)") < submit.indexOf("trackGenerateLead("));
  assert.match(submit, /leadTrackedRef\.current/);
  // Skip handlers must not push analytics
  const skip = flow.slice(flow.indexOf("const goSkip"), flow.indexOf("const goBack"));
  assert.doesNotMatch(skip, /track|dataLayer/);
});

test("failed validation moves focus to the first invalid field", () => {
  const flow = read("components/sections/book-consultation/consultation-form-flow.tsx");
  assert.match(flow, /const focusFirstInvalidField = \(\) =>/);
  assert.match(flow, /\[aria-invalid="true"\]/);
  // both entry points (Continue + quick submit) call it on failure
  const validate = flow.slice(flow.indexOf("const validateStep"), flow.indexOf("const focusFirstInvalidField"));
  assert.match(validate, /focusFirstInvalidField\(\)/);
  const submit = flow.slice(flow.indexOf("const submitInquiry = async"));
  assert.ok(submit.indexOf("focusFirstInvalidField()") < submit.indexOf('fetch("/api/inquiry"'));
});

test("EN and ES have matching, correct button + hint translations", () => {
  const en = JSON.parse(read("messages/en.json")).BookConsultation.modal;
  const es = JSON.parse(read("messages/es.json")).BookConsultation.modal;
  assert.equal(en.skip, "Skip");
  assert.equal(es.skip, "Omitir");
  assert.equal(en.submitInquiry, "Submit inquiry");
  assert.equal(es.submitInquiry, "Enviar solicitud");
  assert.equal(en.continue, "Continue");
  assert.equal(es.continue, "Continuar");
  for (const key of ["requiredNote", "optionalStepNote"]) {
    assert.ok(en[key] && es[key], key);
    assert.notEqual(en[key], es[key], `${key} must be localised`);
  }
  assert.equal(en.fields.optional, "Optional");
  assert.equal(es.fields.optional, "Opcional");
});

// ── Readability guarantees ───────────────────────────────────────────────────

test("text controls set their own text and background colours", () => {
  for (const file of ["components/ui/input.tsx", "components/ui/textarea.tsx"]) {
    const src = read(file);
    assert.match(src, /\btext-foreground\b/, `${file} must set its own text colour`);
    assert.match(src, /\bbg-background\b/, `${file} must set its own background`);
    // (variant-prefixed utilities such as file:bg-transparent are fine)
    assert.doesNotMatch(src, /(^|[\s"'`])bg-transparent\b/, `${file} must not be transparent`);
  }
  assert.match(read("components/ui/select.tsx"), /\btext-foreground\b/);
});

test("the form card sets its own text colour (no inheritance from dark sections)", () => {
  const flow = read("components/sections/book-consultation/consultation-form-flow.tsx");
  assert.match(flow, /bg-background text-foreground/);
});

test("global CSS covers autofill, color-scheme and selection for form controls", () => {
  const css = read("styles/globals.css");
  assert.match(css, /\[data-slot="input"\]:-webkit-autofill/);
  assert.match(css, /-webkit-text-fill-color:\s*var\(--foreground\)/);
  assert.match(css, /\.dark \[data-slot="input"\]/);
  assert.match(css, /color-scheme:\s*dark/);
  assert.match(css, /\[data-slot="input"\]::selection/);
});

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const f = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function tokens(block) {
  return Object.fromEntries(
    [...block.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6});/g)].map((m) => [m[1], m[2]])
  );
}

test("form text, placeholder and error colours meet WCAG AA (4.5:1) in both themes", () => {
  const css = read("styles/globals.css");
  const light = tokens(css.slice(css.indexOf(":root {\n  --background"), css.indexOf(".dark {")));
  const dark = tokens(css.slice(css.indexOf(".dark {"), css.indexOf("/* ── Reusable brand utilities")));
  for (const [name, t] of [["light", light], ["dark", dark]]) {
    assert.ok(t.background && t.foreground && t["muted-foreground"] && t["error-text"], name);
    assert.ok(contrast(t.foreground, t.background) >= 4.5, `${name} input text`);
    assert.ok(contrast(t["muted-foreground"], t.background) >= 4.5, `${name} placeholder/hint`);
    assert.ok(contrast(t["error-text"], t.background) >= 4.5, `${name} validation message`);
  }
});
