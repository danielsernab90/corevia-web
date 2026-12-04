"use client";

import { RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  ALL_VISIBILITY_QUESTION_IDS,
  GENERAL_QUESTION_IDS,
  PROFILE_QUESTION_IDS,
  disabledDependentQuestions,
  sanitizeVisibilityAnswers,
  scoreDigitalVisibility,
  type VisibilityAnswers,
  type VisibilityEligibility,
  type VisibilityQuestionId,
} from "@/lib/insights/digital-visibility-assessment";
import { coreviaIconProps } from "@/lib/icons";
import { cn } from "@/lib/utils";

const ELIGIBILITY_DOCS = {
  es: "https://support.google.com/business/answer/13763036?hl=es",
  en: "https://support.google.com/business/answer/13763036",
} as const;

const PROFILE_SET = new Set<string>(PROFILE_QUESTION_IDS);
const GENERAL_SET = new Set<string>(GENERAL_QUESTION_IDS);

/**
 * Interactive digital-visibility self-assessment. Client-only; answers never
 * leave the browser. Labels from Insights.digitalVisibility.*.
 */
export function DigitalVisibilityAssessment({
  className,
}: {
  className?: string;
}) {
  const t = useTranslations("Insights.digitalVisibility");
  const locale = useLocale() === "es" ? "es" : "en";
  const baseId = useId();

  const [eligibility, setEligibility] = useState<VisibilityEligibility | null>(
    null
  );
  const [answers, setAnswers] = useState<VisibilityAnswers>({});

  const sanitized = useMemo(
    () => sanitizeVisibilityAnswers(answers),
    [answers]
  );
  const result = useMemo(
    () => scoreDigitalVisibility({ eligibility, answers: sanitized }),
    [eligibility, sanitized]
  );
  const disabled = useMemo(
    () => new Set(disabledDependentQuestions(sanitized)),
    [sanitized]
  );

  const visibleQuestions = result.applicableIds;

  function toggleQuestion(id: VisibilityQuestionId) {
    if (disabled.has(id)) return;
    setAnswers((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = true;
      return sanitizeVisibilityAnswers(next);
    });
  }

  function changeEligibility(next: VisibilityEligibility) {
    setEligibility(next);
    setAnswers((prev) => {
      const kept: VisibilityAnswers = {};
      for (const id of ALL_VISIBILITY_QUESTION_IDS) {
        if (!prev[id]) continue;
        if (next === "inPerson" || GENERAL_SET.has(id)) {
          kept[id] = true;
        }
      }
      return sanitizeVisibilityAnswers(kept);
    });
  }

  function reset() {
    setEligibility(null);
    setAnswers({});
  }

  const circumference = 2 * Math.PI * 42;
  const dashOffset =
    circumference - (result.scorePercent / 100) * circumference;

  return (
    <section
      id="evaluacion-presencia-digital"
      aria-labelledby={`${baseId}-heading`}
      className={cn(
        "mt-10 scroll-mt-24 overflow-hidden rounded-2xl border border-border bg-card shadow-sm",
        className
      )}
    >
      <div className="border-b border-border bg-muted/40 px-5 py-6 md:px-8 md:py-7">
        <h3
          id={`${baseId}-heading`}
          className="font-display text-h3 tracking-tight text-foreground"
        >
          {t("title")}
        </h3>
        <p className="mt-2 max-w-2xl text-body text-muted-foreground">
          {t("description")}
        </p>
      </div>

      <div className="space-y-8 p-5 md:p-8">
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-foreground">
            {t("eligibility.question")}
          </legend>
          {(
            [
              ["inPerson", "eligibility.yes"],
              ["onlineOnly", "eligibility.onlineOnly"],
              ["unsure", "eligibility.unsure"],
            ] as const
          ).map(([value, labelKey]) => (
            <label
              key={value}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3",
                "border-border bg-background transition-colors hover:border-primary/40",
                "focus-within:ring-3 focus-within:ring-ring/50",
                eligibility === value && "border-primary bg-primary-soft"
              )}
            >
              <input
                type="radio"
                name={`${baseId}-eligibility`}
                value={value}
                checked={eligibility === value}
                onChange={() => changeEligibility(value)}
                className="mt-1 size-4 accent-primary"
              />
              <span className="text-sm text-foreground">{t(labelKey)}</span>
            </label>
          ))}
        </fieldset>

        {eligibility === "unsure" ? (
          <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            {t.rich("eligibility.unsureNote", {
              link: (chunks) => (
                <a
                  href={ELIGIBILITY_DOCS[locale]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
        ) : null}

        {eligibility === "onlineOnly" ? (
          <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            {t("eligibility.onlineOnlyNote")}
          </p>
        ) : null}

        {eligibility ? (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div className="space-y-6">
              {eligibility === "inPerson" ? (
                <div className="space-y-3">
                  <p className="text-caption font-semibold tracking-[0.14em] text-[#0a76a8] uppercase dark:text-primary">
                    {t("groups.profile")}
                  </p>
                  {visibleQuestions
                    .filter((id) => PROFILE_SET.has(id))
                    .map((id) => (
                      <QuestionCheckbox
                        key={id}
                        id={`${baseId}-${id}`}
                        label={t(`questions.${id}`)}
                        checked={sanitized[id] === true}
                        disabled={disabled.has(id)}
                        disabledHint={
                          disabled.has(id) ? t("dependencies.needsProfile") : undefined
                        }
                        onChange={() => toggleQuestion(id)}
                      />
                    ))}
                </div>
              ) : null}

              <div className="space-y-3">
                <p className="text-caption font-semibold tracking-[0.14em] text-[#0a76a8] uppercase dark:text-primary">
                  {t("groups.general")}
                </p>
                {visibleQuestions
                  .filter((id) => GENERAL_SET.has(id))
                  .map((id) => (
                    <QuestionCheckbox
                      key={id}
                      id={`${baseId}-${id}`}
                      label={t(`questions.${id}`)}
                      checked={sanitized[id] === true}
                      disabled={disabled.has(id)}
                      disabledHint={
                        disabled.has(id) ? t("dependencies.needsWebsite") : undefined
                      }
                      onChange={() => toggleQuestion(id)}
                    />
                  ))}
              </div>
            </div>

            <div className="space-y-5">
              <div
                aria-live="polite"
                className="rounded-2xl border border-border bg-background p-5"
              >
                <div className="flex items-center gap-5">
                  <div className="relative size-28 shrink-0">
                    <svg
                      viewBox="0 0 100 100"
                      className="size-full -rotate-90"
                      aria-hidden
                    >
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="8"
                        className="text-muted"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={dashOffset}
                        className="text-primary motion-safe:transition-[stroke-dashoffset] motion-safe:duration-300"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-display text-2xl tabular-nums text-foreground">
                        {result.scorePercent}%
                      </span>
                    </div>
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-caption font-medium text-muted-foreground">
                      {t("results.completed", {
                        completed: result.completedCount,
                        total: result.applicableCount,
                      })}
                    </p>
                    {result.band ? (
                      <p className="font-display text-xl tracking-tight text-foreground">
                        {t(`bands.${result.band}`)}
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {t("results.selectEligibility")}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {result.recommendations.length > 0 ? (
                <div className="rounded-2xl border border-border bg-background p-5">
                  <p className="text-sm font-semibold text-foreground">
                    {t("results.recommendationsTitle")}
                  </p>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85">
                    {result.recommendations.map((id) => (
                      <li key={id}>{t(`recommendations.${id}`)}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/book-consultation"
                  className={cn(
                    buttonVariants({ variant: "default", size: "lg" }),
                    "justify-center"
                  )}
                >
                  {t("cta")}
                </Link>
                <button
                  type="button"
                  onClick={reset}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "justify-center gap-2"
                  )}
                >
                  <RotateCcw className="size-4" {...coreviaIconProps} />
                  {t("reset")}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <p className="border-t border-border px-5 py-4 text-xs leading-relaxed text-muted-foreground md:px-8">
        {t("disclaimer")}
      </p>
    </section>
  );
}

function QuestionCheckbox({
  id,
  label,
  checked,
  disabled,
  disabledHint,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  disabledHint?: string;
  onChange: () => void;
}) {
  return (
    <div className="space-y-1">
      <label
        htmlFor={id}
        className={cn(
          "flex items-start gap-3 rounded-xl border px-4 py-3",
          "border-border bg-background transition-colors",
          disabled
            ? "cursor-not-allowed opacity-55"
            : "cursor-pointer hover:border-primary/40",
          checked && !disabled && "border-primary bg-primary-soft"
        )}
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={onChange}
          className="mt-0.5 size-4 accent-primary"
        />
        <span className="text-sm text-foreground">{label}</span>
      </label>
      {disabled && disabledHint ? (
        <p className="px-1 text-xs text-muted-foreground">{disabledHint}</p>
      ) : null}
    </div>
  );
}
