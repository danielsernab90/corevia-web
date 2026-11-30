"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  isBusinessCardLeadSource,
  leadSourceOptions,
  type ConsultationFormData,
  type LeadSourceOption,
} from "@/lib/consultation";
import {
  getContactIssues,
  isValidEmail,
  isValidPhone,
} from "@/lib/consultation-validation";

export type ContactFormValues = Pick<
  ConsultationFormData,
  | "fullName"
  | "businessName"
  | "email"
  | "phone"
  | "referredBy"
  | "leadSource"
  | "businessCardFrom"
>;

export type ContactFieldErrors = Partial<
  Record<keyof ContactFormValues, string>
>;

export { isValidEmail, isValidPhone };

/**
 * Shared contact-step validation.
 * Required: full name + phone. Email is optional and only checked when filled.
 * Lead source / business / referral are optional and never error.
 */
export function validateContactFields(
  form: Pick<ContactFormValues, "fullName" | "phone" | "email">,
  messages: {
    required: string;
    email: string;
    phoneRequired: string;
    phone: string;
  }
): ContactFieldErrors {
  const issues = getContactIssues(form);
  const nextErrors: ContactFieldErrors = {};

  if (issues.fullName) nextErrors.fullName = messages.required;
  if (issues.phone === "required") nextErrors.phone = messages.phoneRequired;
  else if (issues.phone === "invalid") nextErrors.phone = messages.phone;
  if (issues.email) nextErrors.email = messages.email;

  return nextErrors;
}

export function Field({
  id,
  label,
  hint,
  error,
  required,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** Visual marker only — validation is handled by the flow (form is noValidate). */
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>
          {label}
          {required ? (
            <span aria-hidden="true" className="ml-0.5 text-primary">
              *
            </span>
          ) : null}
        </Label>
        {hint ? (
          <span className="text-caption text-muted-foreground">{hint}</span>
        ) : null}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-error-text" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type BookingContactFieldsProps = {
  form: ContactFormValues;
  errors: ContactFieldErrors;
  updateField: <K extends keyof ConsultationFormData>(
    key: K,
    value: ConsultationFormData[K]
  ) => void;
  labels: {
    fullName: string;
    businessName: string;
    businessNameOptional: string;
    /** Generic "Optional" hint for optional fields. */
    optional: string;
    email: string;
    phone: string;
    referredBy: string;
    referredByOptional: string;
    referredByPlaceholder: string;
    leadSource: string;
    businessCardFrom: string;
    businessCardFromOptional: string;
    selectPlaceholder: string;
    leadSources: Record<LeadSourceOption, string>;
  };
  /** Prefix ids when embedding beside other forms on the same page. */
  idPrefix?: string;
};

/**
 * Shared contact fields for step 0 of ConsultationFormFlow —
 * single source of truth for contact fields + layout.
 */
export function BookingContactFields({
  form,
  errors,
  updateField,
  labels,
  idPrefix = "",
}: BookingContactFieldsProps) {
  const id = (name: string) => `${idPrefix}${name}`;
  const reduceMotion = useReducedMotion();
  const showBusinessCardFrom = isBusinessCardLeadSource(form.leadSource);

  const onLeadSourceChange = (value: string) => {
    const leadSource = value as ConsultationFormData["leadSource"];
    updateField("leadSource", leadSource);
    updateField(
      "businessCardFrom",
      isBusinessCardLeadSource(leadSource) ? (form.businessCardFrom ?? "") : null
    );
  };

  return (
    <div className="space-y-4">
      <Field
        id={id("fullName")}
        label={labels.fullName}
        error={errors.fullName}
        required
      >
        <Input
          id={id("fullName")}
          autoComplete="name"
          required
          aria-required="true"
          value={form.fullName}
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? id("fullName-error") : undefined}
          onChange={(e) => updateField("fullName", e.target.value)}
          className="h-10"
        />
      </Field>
      <Field
        id={id("phone")}
        label={labels.phone}
        error={errors.phone}
        required
      >
        <Input
          id={id("phone")}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          aria-required="true"
          value={form.phone}
          aria-invalid={Boolean(errors.phone)}
          aria-describedby={errors.phone ? id("phone-error") : undefined}
          onChange={(e) => updateField("phone", e.target.value)}
          className="h-10"
        />
      </Field>
      <Field
        id={id("email")}
        label={labels.email}
        hint={labels.optional}
        error={errors.email}
      >
        <Input
          id={id("email")}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={form.email}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? id("email-error") : undefined}
          onChange={(e) => updateField("email", e.target.value)}
          className="h-10"
        />
      </Field>
      <Field
        id={id("businessName")}
        label={labels.businessName}
        hint={labels.businessNameOptional}
        error={errors.businessName}
      >
        <Input
          id={id("businessName")}
          autoComplete="organization"
          value={form.businessName}
          aria-invalid={Boolean(errors.businessName)}
          onChange={(e) => updateField("businessName", e.target.value)}
          className="h-10"
        />
      </Field>
      <Field
        id={id("referredBy")}
        label={labels.referredBy}
        hint={labels.referredByOptional}
      >
        <Input
          id={id("referredBy")}
          autoComplete="off"
          value={form.referredBy}
          placeholder={labels.referredByPlaceholder}
          onChange={(e) => updateField("referredBy", e.target.value)}
          className="h-10"
        />
      </Field>
      <Field
        id={id("leadSource")}
        label={labels.leadSource}
        hint={labels.optional}
        error={errors.leadSource}
      >
        <Select
          id={id("leadSource")}
          value={form.leadSource}
          aria-invalid={Boolean(errors.leadSource)}
          onChange={(e) => onLeadSourceChange(e.target.value)}
        >
          <option value="">{labels.selectPlaceholder}</option>
          {leadSourceOptions.map((key) => (
            <option key={key} value={key}>
              {labels.leadSources[key]}
            </option>
          ))}
        </Select>
      </Field>
      <AnimatePresence initial={false}>
        {showBusinessCardFrom ? (
          <motion.div
            key="businessCardFrom"
            initial={
              reduceMotion
                ? { opacity: 1, height: "auto" }
                : { opacity: 0, height: 0 }
            }
            animate={{ opacity: 1, height: "auto" }}
            exit={
              reduceMotion
                ? { opacity: 1, height: "auto" }
                : { opacity: 0, height: 0 }
            }
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <Field
              id={id("businessCardFrom")}
              label={labels.businessCardFrom}
              hint={labels.businessCardFromOptional}
            >
              <Input
                id={id("businessCardFrom")}
                autoComplete="off"
                value={form.businessCardFrom ?? ""}
                onChange={(e) =>
                  updateField("businessCardFrom", e.target.value)
                }
                className="h-10"
              />
            </Field>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
