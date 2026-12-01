"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  BookingContactFields,
  Field,
  validateContactFields,
} from "@/components/sections/book-consultation/booking-form-shared";
import { getContactIssues } from "@/lib/consultation-validation";
import { readAttribution } from "@/lib/analytics/attribution";
import { resolveLeadServiceName } from "@/lib/analytics/services";
import { parseCalendlyScheduled } from "@/lib/analytics/schedule";
import {
  trackFormStart,
  trackGenerateLead,
  trackScheduleConfirmed,
} from "@/lib/analytics/track";
import { BrandCheckBadge } from "@/components/shared/brand-check-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import {
  companySizeOptions,
  industryOptions,
  isBusinessCardLeadSource,
  leadSourceOptions,
  roleOptions,
  serviceOptions,
  type ConsultationFormData,
  type LeadSourceOption,
  type ServiceOption,
} from "@/lib/consultation";
import { getCalendlyBookingUrl } from "@/lib/calendly";
import { cn } from "@/lib/utils";

/** Four data-collection steps (contact → challenge). */
const FORM_STEPS = 4;
/** Schedule step index (optional Calendly + Done submit). */
const SCHEDULE_STEP = 4;
/** Confirmation after successful /api/inquiry. */
const CONFIRMATION_STEP = 5;

const initialForm: ConsultationFormData = {
  fullName: "",
  businessName: "",
  email: "",
  phone: "",
  referredBy: "",
  leadSource: "",
  businessCardFrom: null,
  industry: "",
  role: "",
  companySize: "",
  services: [],
  otherService: "",
  challenge: "",
};

type FieldErrors = Partial<Record<keyof ConsultationFormData, string>>;

/** One idempotency key per form instance (server replays repeat submits). */
function createSubmissionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function buildCalendlySrc(
  baseUrl: string,
  data: ConsultationFormData
): string {
  const url = new URL(baseUrl);
  url.searchParams.set("hide_gdpr_banner", "1");
  if (data.fullName) url.searchParams.set("name", data.fullName);
  if (data.email) url.searchParams.set("email", data.email);
  return url.toString();
}

export type ConsultationFormFlowProps = {
  /**
   * `modal` — used inside BookingModal Dialog (DialogTitle/Close).
   * `inline` — embedded card on Services / Contact.
   */
  variant?: "modal" | "inline";
  /** Unique id prefix so multiple embeds never collide. */
  idPrefix?: string;
  /**
   * Attribution for Command Station / CRM (e.g. contact-page, book-consultation-modal).
   */
  inquirySource?: string;
  /**
   * Footer action alignment for the Continue/Finish button.
   * `spread` (default) — Back left, Continue right (modal + Contact).
   * `center` — Continue horizontally centered; Back stays left (Services only).
   */
  actionsAlign?: "spread" | "center";
  active?: boolean;
  onRequestClose?: () => void;
  onStepChange?: (step: number) => void;
  className?: string;
};

/**
 * Canonical consultation flow:
 * step 0 collects the only REQUIRED data (full name + phone) plus optional
 * contact extras; steps 1–3 are fully optional (Skip / Continue / Submit
 * inquiry); step 4 optional Calendly + Finish. Every submission path calls the
 * same `submitInquiry()` → /api/inquiry; step 5 confirmation shows only after a
 * successful persist. Calendly postMessage never gates success.
 */
export function ConsultationFormFlow({
  variant = "inline",
  idPrefix = "",
  inquirySource = "corevia-web",
  actionsAlign = "spread",
  onRequestClose,
  onStepChange,
  className,
}: ConsultationFormFlowProps) {
  const t = useTranslations("BookConsultation.modal");
  const tConfirm = useTranslations("BookConsultation.confirmation");

  const [step, setStep] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<ConsultationFormData>(initialForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionId] = useState(createSubmissionId);
  /** Synchronous single-flight guard: state updates are too slow for rapid double clicks. */
  const submitLockRef = useRef(false);
  /** generate_lead fires at most once per form instance. */
  const leadTrackedRef = useRef(false);
  /** form_start fires at most once per form instance. */
  const formStartedRef = useRef(false);
  /**
   * Records whether Calendly confirmed a real booking, so the notification
   * email can say which path the client took. This never gates submission —
   * Finish always works, scheduled or not.
   */
  const [scheduledViaCalendly, setScheduledViaCalendly] = useState(false);
  const calendlyUrl = getCalendlyBookingUrl();
  const hasCalendly = Boolean(calendlyUrl);
  const isModal = variant === "modal";
  const isSchedule = step === SCHEDULE_STEP;
  const isConfirmation = step === CONFIRMATION_STEP;

  const calendlySrc = useMemo(() => {
    if (!calendlyUrl) return "";
    try {
      return buildCalendlySrc(calendlyUrl, form);
    } catch {
      return calendlyUrl;
    }
  }, [calendlyUrl, form]);

  useEffect(() => {
    onStepChange?.(step);
  }, [step, onStepChange]);

  // Listen for Calendly's booking confirmation only to record the path taken.
  useEffect(() => {
    if (!hasCalendly) return;

    const onMessage = (event: MessageEvent) => {
      // Meta `Schedule`: only a genuine Calendly booking confirmation, once.
      const booking = parseCalendlyScheduled(event.origin, event.data);
      if (booking) trackScheduleConfirmed(booking.bookingKey);

      if (typeof event.origin === "string" && !event.origin.includes("calendly.com")) {
        return;
      }
      const eventName = (event.data as { event?: unknown } | null)?.event;
      if (eventName === "calendly.event_scheduled") {
        setScheduledViaCalendly(true);
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [hasCalendly]);

  const updateField = <K extends keyof ConsultationFormData>(
    key: K,
    value: ConsultationFormData[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const toggleService = (service: ServiceOption, checked: boolean) => {
    setForm((prev) => {
      const services = checked
        ? [...prev.services, service]
        : prev.services.filter((item) => item !== service);
      return {
        ...prev,
        services,
        otherService: service === "other" && !checked ? "" : prev.otherService,
      };
    });
    setErrors((prev) => {
      if (!prev.services && !prev.otherService) return prev;
      const next = { ...prev };
      delete next.services;
      delete next.otherService;
      return next;
    });
  };

  const contactMessages = {
    required: t("errors.required"),
    email: t("errors.email"),
    phoneRequired: t("errors.phoneRequired"),
    phone: t("errors.phone"),
  };

  /**
   * Only step 0 can block progress (full name + phone; email only if filled).
   * Steps 1–3 are optional: nothing in them is ever required.
   */
  const validateStep = (current: number): boolean => {
    const nextErrors: FieldErrors =
      current === 0 ? validateContactFields(form, contactMessages) : {};
    setErrors(nextErrors);
    const valid = Object.keys(nextErrors).length === 0;
    if (!valid) focusFirstInvalidField();
    return valid;
  };

  /** Moves keyboard/screen-reader focus to the first field flagged invalid. */
  const focusFirstInvalidField = () => {
    // Wait for the error state to render so `aria-invalid` is in the DOM.
    // (two frames: the step may also be switching back to the contact step)
    window.requestAnimationFrame(() =>
      window.requestAnimationFrame(() => {
        containerRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus();
      }),
    );
  };

  // form_start: the first real interaction (typing, choosing or pressing into a
  // field) with this form instance. Focus alone is ignored because a dialog may
  // focus its first field on open without any visitor action.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onInteract = (event: Event) => {
      if (formStartedRef.current) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (!target.closest("input, textarea, select, label")) return;
      formStartedRef.current = true;
      trackFormStart(container);
    };
    container.addEventListener("input", onInteract, true);
    container.addEventListener("change", onInteract, true);
    container.addEventListener("pointerdown", onInteract, true);
    return () => {
      container.removeEventListener("input", onInteract, true);
      container.removeEventListener("change", onInteract, true);
      container.removeEventListener("pointerdown", onInteract, true);
    };
  }, []);

  /**
   * Single submission path used by Submit inquiry (quick) and Finish (full).
   * Re-validates the required contact fields so no shortcut can bypass them.
   */
  const submitInquiry = async () => {
    if (submitLockRef.current) return;

    const contactErrors = validateContactFields(form, contactMessages);
    if (Object.keys(contactErrors).length > 0) {
      setErrors(contactErrors);
      setSubmitError(null);
      setStep(0);
      focusFirstInvalidField();
      return;
    }

    submitLockRef.current = true;
    setSubmitError(null);
    setIsSubmitting(true);
    let succeeded = false;

    try {
      const response = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          // Hidden attribution follow-up must serialize as null for CRM.
          businessCardFrom: isBusinessCardLeadSource(form.leadSource)
            ? (form.businessCardFrom ?? "").trim()
            : null,
          scheduledViaCalendly,
          source: inquirySource,
          submissionId,
          // Consent-gated campaign attribution (null without consent). Goes to
          // our own backend only — never to Google Analytics.
          attribution: readAttribution(),
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        console.error("[inquiry] API error:", response.status, payload);
        setSubmitError(payload?.error ?? t("submitError"));
        return;
      }

      succeeded = true;
      // Server confirmed the inquiry was stored — the only place a lead is
      // counted, and never more than once per form instance.
      if (!leadTrackedRef.current) {
        leadTrackedRef.current = true;
        trackGenerateLead(
          containerRef.current,
          submissionId,
          resolveLeadServiceName(form.services)
        );
      }
      setStep(CONFIRMATION_STEP);
    } catch (error) {
      console.error("[inquiry] Network error:", error);
      setSubmitError(t("submitError"));
    } finally {
      // After success the lock stays closed; only failures may be retried.
      if (!succeeded) submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    setSubmitError(null);
    // After challenge (step 3) → schedule; otherwise stay within 0–3.
    setStep((prev) => Math.min(prev + 1, SCHEDULE_STEP));
  };

  /** Skip an all-optional step. Never offered on step 0, so required fields can't be bypassed. */
  const goSkip = () => {
    if (step === 0 || isSchedule) return;
    setErrors({});
    setSubmitError(null);
    setStep((prev) => Math.min(prev + 1, SCHEDULE_STEP));
  };

  const goBack = () => {
    setErrors({});
    setSubmitError(null);
    setStep((prev) => Math.max(prev - 1, 0));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSchedule) {
      void submitInquiry();
      return;
    }
    goNext();
  };

  const handleClose = useCallback(() => {
    onRequestClose?.();
  }, [onRequestClose]);

  const progressLabel = t("stepOf", { current: step + 1, total: FORM_STEPS });

  const isDataStep = step < FORM_STEPS;
  const isOptionalStep = step > 0 && step < FORM_STEPS;
  const requiredContactReady = (() => {
    const issues = getContactIssues({
      fullName: form.fullName,
      phone: form.phone,
    });
    return !issues.fullName && !issues.phone;
  })();
  // Quick submit: always on optional steps (name/phone were validated to get
  // here, and are re-checked on click); on step 0 only once they're valid.
  const showQuickSubmit = isDataStep && (isOptionalStep || requiredContactReady);

  const stepTitle =
    step === 0
      ? t("steps.contact.title")
      : step === 1
        ? t("steps.business.title")
        : step === 2
          ? t("steps.services.title")
          : t("steps.challenge.title");

  const stepDescription =
    step === 0
      ? t("steps.contact.description")
      : step === 1
        ? t("steps.business.description")
        : step === 2
          ? t("steps.services.description")
          : t("steps.challenge.description");

  const Title = isModal ? DialogTitle : "h2";
  const Description = isModal ? DialogDescription : "p";

  return (
    <div
      ref={containerRef}
      className={cn(
        // The card paints its own background AND text colour so nothing inside
        // inherits from a surrounding section (e.g. the white text of tone="dark").
        "flex min-h-0 flex-1 flex-col overflow-hidden bg-background text-foreground",
        variant === "inline" && "rounded-2xl border border-border",
        className
      )}
      style={
        variant === "inline"
          ? {
              boxShadow:
                "0 1px 2px rgb(11 15 25 / 0.04), 0 0 24px rgba(0, 124, 253, 0.25)",
            }
          : undefined
      }
    >
      <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
        <div className="min-w-0">
          {!isSchedule && !isConfirmation ? (
            <p className="text-caption font-medium tracking-wide text-muted-foreground uppercase">
              {progressLabel}
            </p>
          ) : null}
          {isConfirmation ? (
            <>
              <Title className="font-sans text-h3 font-semibold tracking-tight text-foreground">
                {tConfirm("title")}
              </Title>
              <Description className="mt-1 text-sm text-muted-foreground">
                {tConfirm("description")}
              </Description>
            </>
          ) : isSchedule ? (
            <>
              <Title className="font-sans text-h3 font-semibold tracking-tight text-foreground">
                {t("steps.schedule.title")}
              </Title>
              <Description className="mt-1 text-sm text-muted-foreground">
                {hasCalendly
                  ? t("steps.schedule.optionalHint")
                  : t("steps.schedule.description")}
              </Description>
            </>
          ) : (
            <>
              <Title className="mt-1 font-sans text-h3 font-semibold tracking-tight text-foreground">
                {stepTitle}
              </Title>
              <Description className="mt-1 text-sm text-muted-foreground">
                {stepDescription}
              </Description>
              <p className="mt-1 text-caption text-muted-foreground">
                {step === 0 ? t("requiredNote") : t("optionalStepNote")}
              </p>
            </>
          )}
        </div>

        {isModal ? (
          <DialogClose
            aria-label={t("close")}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <X className="size-4" />
          </DialogClose>
        ) : null}
      </div>

      {!isConfirmation ? (
        <form
          onSubmit={onSubmit}
          className="flex min-h-0 flex-1 flex-col"
          noValidate
          aria-busy={isSubmitting}
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
            {step === 0 ? (
              <BookingContactFields
                form={form}
                errors={errors}
                updateField={updateField}
                idPrefix={idPrefix}
                labels={{
                  fullName: t("fields.fullName"),
                  businessName: t("fields.businessName"),
                  businessNameOptional: t("fields.businessNameOptional"),
                  optional: t("fields.optional"),
                  email: t("fields.email"),
                  phone: t("fields.phone"),
                  referredBy: t("fields.referredBy"),
                  referredByOptional: t("fields.referredByOptional"),
                  referredByPlaceholder: t("fields.referredByPlaceholder"),
                  leadSource: t("fields.leadSource"),
                  businessCardFrom: t("fields.businessCardFrom"),
                  businessCardFromOptional: t("fields.businessCardFromOptional"),
                  selectPlaceholder: t("fields.selectPlaceholder"),
                  leadSources: Object.fromEntries(
                    leadSourceOptions.map((key) => [
                      key,
                      t(`leadSources.${key}`),
                    ])
                  ) as Record<LeadSourceOption, string>,
                }}
              />
            ) : null}

            {step === 1 ? (
              <div className="space-y-4">
                <Field
                  id={`${idPrefix}industry`}
                  label={t("fields.industry")}
                  hint={t("fields.optional")}
                  error={errors.industry}
                >
                  <Select
                    id={`${idPrefix}industry`}
                    value={form.industry}
                    aria-invalid={Boolean(errors.industry)}
                    onChange={(e) =>
                      updateField(
                        "industry",
                        e.target.value as ConsultationFormData["industry"]
                      )
                    }
                  >
                    <option value="">{t("fields.selectPlaceholder")}</option>
                    {industryOptions.map((key) => (
                      <option key={key} value={key}>
                        {t(`industries.${key}`)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  id={`${idPrefix}role`}
                  label={t("fields.role")}
                  hint={t("fields.optional")}
                  error={errors.role}
                >
                  <Select
                    id={`${idPrefix}role`}
                    value={form.role}
                    aria-invalid={Boolean(errors.role)}
                    onChange={(e) =>
                      updateField(
                        "role",
                        e.target.value as ConsultationFormData["role"]
                      )
                    }
                  >
                    <option value="">{t("fields.selectPlaceholder")}</option>
                    {roleOptions.map((key) => (
                      <option key={key} value={key}>
                        {t(`roles.${key}`)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  id={`${idPrefix}companySize`}
                  label={t("fields.companySize")}
                  hint={t("fields.optional")}
                  error={errors.companySize}
                >
                  <Select
                    id={`${idPrefix}companySize`}
                    value={form.companySize}
                    aria-invalid={Boolean(errors.companySize)}
                    onChange={(e) =>
                      updateField(
                        "companySize",
                        e.target.value as ConsultationFormData["companySize"]
                      )
                    }
                  >
                    <option value="">{t("fields.selectPlaceholder")}</option>
                    {companySizeOptions.map((key) => (
                      <option key={key} value={key}>
                        {t(`companySizes.${key}`)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-4">
                <div
                  className="grid gap-3 sm:grid-cols-2"
                  role="group"
                  aria-label={t("steps.services.title")}
                >
                  {serviceOptions.map((key) => {
                    const checked = form.services.includes(key);
                    return (
                      <label
                        key={key}
                        className={cn(
                          "flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3 transition-colors hover:border-primary/30",
                          checked && "border-primary/40 bg-primary/5"
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(value) =>
                            toggleService(key, value === true)
                          }
                          className="mt-0.5"
                        />
                        <span className="text-sm leading-snug text-foreground">
                          {t(`services.${key}`)}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {form.services.includes("other") ? (
                  <Field
                    id={`${idPrefix}otherService`}
                    label={t("fields.otherService")}
                    hint={t("fields.optional")}
                    error={errors.otherService}
                  >
                    <Textarea
                      id={`${idPrefix}otherService`}
                      value={form.otherService}
                      aria-invalid={Boolean(errors.otherService)}
                      onChange={(e) =>
                        updateField("otherService", e.target.value)
                      }
                      rows={3}
                    />
                  </Field>
                ) : null}
              </div>
            ) : null}

            {step === 3 ? (
              <Field
                id={`${idPrefix}challenge`}
                label={t("fields.challenge")}
                hint={t("fields.optional")}
                error={errors.challenge}
              >
                <Textarea
                  id={`${idPrefix}challenge`}
                  value={form.challenge}
                  aria-invalid={Boolean(errors.challenge)}
                  onChange={(e) => updateField("challenge", e.target.value)}
                  rows={6}
                  className="min-h-36"
                />
              </Field>
            ) : null}

            {isSchedule ? (
              <div className="space-y-4">
                {hasCalendly && calendlySrc ? (
                  <iframe
                    title={t("steps.schedule.title")}
                    src={calendlySrc}
                    className="h-[min(52dvh,480px)] w-full rounded-xl border border-border bg-background"
                  />
                ) : (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {t("steps.schedule.doneHint")}
                  </p>
                )}
              </div>
            ) : null}

            <div aria-live="assertive" aria-atomic="true">
              {submitError ? (
                <p className="mt-4 text-sm text-error-text" role="alert">
                  {submitError}
                </p>
              ) : null}
            </div>
          </div>

          {isDataStep ? (
            <div className="flex flex-col-reverse gap-3 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <Button
                type="button"
                variant="ghost"
                onClick={goBack}
                disabled={step === 0 || isSubmitting}
                className="w-full sm:w-auto"
              >
                {t("back")}
              </Button>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                {isOptionalStep || showQuickSubmit ? (
                  <div className="order-2 grid auto-cols-fr grid-flow-col gap-2 sm:order-none sm:flex sm:gap-3">
                    {isOptionalStep ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="lg"
                        onClick={goSkip}
                        disabled={isSubmitting}
                      >
                        {t("skip")}
                      </Button>
                    ) : null}
                    {showQuickSubmit ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={() => void submitInquiry()}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? t("submitting") : t("submitInquiry")}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
                <Button
                  type="submit"
                  size="lg"
                  disabled={isSubmitting}
                  className="order-1 w-full sm:order-none sm:w-auto"
                >
                  {t("continue")}
                </Button>
              </div>
            </div>
          ) : (
            <div
              className={cn(
                "relative flex items-center gap-3 border-t border-border px-5 py-4 sm:px-6",
                actionsAlign === "center" ? "justify-center" : "justify-between"
              )}
            >
              <Button
                type="button"
                variant="ghost"
                onClick={goBack}
                disabled={isSubmitting}
                className={
                  actionsAlign === "center"
                    ? "absolute left-5 sm:left-6"
                    : undefined
                }
              >
                {t("back")}
              </Button>
              <Button type="submit" size="lg" disabled={isSubmitting}>
                {isSubmitting ? t("submitting") : t("finish")}
              </Button>
            </div>
          )}
        </form>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-6">
            <BrandCheckBadge
              className="mx-auto mb-6 size-14 rounded-full"
              iconClassName="size-7"
              strokeWidth={2.25}
            />
            <p className="font-medium text-foreground">
              {tConfirm("prepTitle")}
            </p>
            <ul className="mt-4 space-y-3">
              {(
                ["challenges", "software", "tasks", "goals"] as const
              ).map((key) => (
                <li
                  key={key}
                  className="flex gap-3 text-sm text-muted-foreground"
                >
                  <BrandCheckBadge className="mt-0.5" />
                  <span>{tConfirm(`checklist.${key}`)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col-reverse gap-3 border-t border-border px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-background px-4 text-sm font-medium hover:bg-surface"
              onClick={handleClose}
            >
              {tConfirm("home")}
            </Link>
            {onRequestClose ? (
              <Button type="button" onClick={handleClose}>
                {tConfirm("close")}
              </Button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
