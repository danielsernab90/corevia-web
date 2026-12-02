"use client";

import { RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  ASSESSMENT_QUESTION_COUNT,
  type AssessmentAnswer,
  scoreAssessment,
} from "@/lib/insights/business-readiness-assessment";
import { coreviaIconProps } from "@/lib/icons";
import { cn } from "@/lib/utils";

const ARTICLE_002_PATH = {
  es: "/recursos/procesos-empresariales-automatizar-inteligencia-artificial",
  en: "/insights/business-processes-automate-artificial-intelligence",
} as const;

/**
 * Interactive Excel → custom-software readiness self-assessment.
 * Client-only; answers never leave the browser. Labels from Insights.assessment.*.
 */
export function BusinessReadinessAssessment({
  className,
}: {
  className?: string;
}) {
  const t = useTranslations("Insights.assessment");
  const locale = useLocale() === "es" ? "es" : "en";
  const baseId = useId();
  const [answers, setAnswers] = useState<
    Partial<Record<number, AssessmentAnswer>>
  >({});

  const result = useMemo(() => scoreAssessment(answers), [answers]);
  const progressLabel = t("progress", {
    answered: result.answeredCount,
    total: ASSESSMENT_QUESTION_COUNT,
  });

  const ctaHref =
    result.band === "low"
      ? ARTICLE_002_PATH[locale]
      : result.band === "medium"
        ? "/services#customSoftware"
        : "/book-consultation";

  const ctaLabel =
    result.band === "low"
      ? t("results.low.cta")
      : result.band === "medium"
        ? t("results.medium.cta")
        : t("results.high.cta");

  function setAnswer(index: number, value: AssessmentAnswer) {
    setAnswers((prev) => ({ ...prev, [index]: value }));
  }

  function reset() {
    setAnswers({});
  }

  return (
    <section
      aria-labelledby={`${baseId}-heading`}
      className={cn(
        "mt-10 overflow-hidden rounded-2xl border border-border bg-card shadow-sm",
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
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between gap-3 text-caption text-muted-foreground">
            <span id={`${baseId}-progress-label`}>{progressLabel}</span>
            <span className="tabular-nums">
              {Math.round(
                (result.answeredCount / ASSESSMENT_QUESTION_COUNT) * 100
              )}
              %
            </span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={ASSESSMENT_QUESTION_COUNT}
            aria-valuenow={result.answeredCount}
            aria-labelledby={`${baseId}-progress-label`}
          >
            <div
              className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300"
              style={{
                width: `${(result.answeredCount / ASSESSMENT_QUESTION_COUNT) * 100}%`,
              }}
            />
          </div>
        </div>
      </div>

      <div className="space-y-6 p-5 md:p-8">
        {Array.from({ length: ASSESSMENT_QUESTION_COUNT }, (_, index) => {
          const questionId = `${baseId}-q${index}`;
          const selected = answers[index];
          return (
            <fieldset
              key={index}
              className="rounded-xl border border-border bg-background px-4 py-4 md:px-5"
            >
              <legend className="px-1 text-sm font-medium text-foreground md:text-[0.975rem]">
                <span className="mr-2 text-primary tabular-nums">
                  {index + 1}.
                </span>
                {t(`questions.${index}` as "questions.0")}
              </legend>
              <div
                role="radiogroup"
                aria-labelledby={questionId}
                className="mt-3 flex flex-wrap gap-2"
              >
                <span id={questionId} className="sr-only">
                  {t(`questions.${index}` as "questions.0")}
                </span>
                {(["yes", "no"] as const).map((option) => {
                  const isSelected = selected === option;
                  return (
                    <label
                      key={option}
                      className={cn(
                        "inline-flex min-h-11 min-w-[5.5rem] cursor-pointer items-center justify-center rounded-xl border px-4 text-sm font-semibold transition-[background-color,border-color,color] duration-200 motion-reduce:transition-none",
                        "focus-within:outline-none focus-within:ring-3 focus-within:ring-ring/50",
                        isSelected
                          ? "border-[#0a76a8] bg-[#0a76a8] text-white dark:border-primary dark:bg-primary dark:text-primary-foreground"
                          : "border-border bg-card text-foreground/85 hover:border-primary/40"
                      )}
                    >
                      <input
                        type="radio"
                        name={`${baseId}-answer-${index}`}
                        value={option}
                        checked={isSelected}
                        onChange={() => setAnswer(index, option)}
                        className="sr-only"
                      />
                      {t(`answers.${option}`)}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>

      <div
        aria-live="polite"
        className="border-t border-border px-5 py-6 md:px-8 md:py-7"
      >
        {result.complete && result.band ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-caption font-semibold tracking-[0.12em] text-primary uppercase">
                  {t("results.scoreLabel")}
                </p>
                <p className="mt-1 font-display text-4xl tracking-tight text-foreground tabular-nums">
                  {result.score}
                  <span className="text-lg text-muted-foreground">
                    {" "}
                    / {100}
                  </span>
                </p>
              </div>
              <div
                className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-muted sm:w-48"
                aria-hidden
              >
                <div
                  className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300"
                  style={{ width: `${result.score}%` }}
                />
              </div>
            </div>
            <div>
              <h4 className="font-display text-h3 text-foreground">
                {t(`results.${result.band}.title`)}
              </h4>
              <p className="mt-2 max-w-2xl text-body text-muted-foreground">
                {t(`results.${result.band}.description`)}
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href={ctaHref}
                className={cn(
                  buttonVariants({ size: "cta" }),
                  "w-full text-center sm:w-auto"
                )}
              >
                {ctaLabel}
              </Link>
              <button
                type="button"
                onClick={reset}
                className={cn(
                  buttonVariants({ variant: "outline", size: "cta" }),
                  "w-full sm:w-auto"
                )}
              >
                <RotateCcw aria-hidden className="size-4" {...coreviaIconProps} />
                {t("reset")}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              {t("incompleteHint")}
            </p>
            {result.answeredCount > 0 ? (
              <button
                type="button"
                onClick={reset}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "w-full sm:w-auto"
                )}
              >
                <RotateCcw aria-hidden className="size-4" {...coreviaIconProps} />
                {t("reset")}
              </button>
            ) : null}
          </div>
        )}
      </div>

      <p className="border-t border-border px-5 py-4 text-xs leading-relaxed text-muted-foreground md:px-8">
        {t("disclaimer")}
      </p>
    </section>
  );
}
