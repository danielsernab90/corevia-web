"use client";

import { Banknote, CalendarDays, Clock3, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";

import {
  CALCULATOR_DEFAULTS,
  CALCULATOR_LIMITS,
  calculateAutomationSavings,
  sanitizeCalculatorInput,
} from "@/lib/insights/automation-calculator";
import { coreviaIconProps } from "@/lib/icons";
import { cn } from "@/lib/utils";

function formatHours(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: value % 1 === 0 ? 0 : 1,
  }).format(value);
}

function formatCurrencyCop(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

function SliderField({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
        </label>
        <output
          htmlFor={id}
          className="shrink-0 font-display text-lg tracking-tight text-primary tabular-nums"
        >
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className={cn(
          "h-2 w-full cursor-pointer appearance-none rounded-full bg-muted accent-primary",
          "[&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none",
          "[&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary",
          "[&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:transition-transform",
          "motion-safe:[&::-webkit-slider-thumb]:hover:scale-105",
          "[&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full",
          "[&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-primary",
          "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        )}
      />
    </div>
  );
}

/**
 * Interactive automation time-savings estimator. Client-only; no persistence
 * or network. Labels come from Insights.calculator.* messages.
 */
export function AutomationCalculator({ className }: { className?: string }) {
  const t = useTranslations("Insights.calculator");
  const locale = useLocale();
  const baseId = useId();

  const [dailyHours, setDailyHours] = useState<number>(
    CALCULATOR_DEFAULTS.dailyHoursPerEmployee
  );
  const [reduction, setReduction] = useState<number>(
    CALCULATOR_DEFAULTS.reductionPercentage
  );
  const [employees, setEmployees] = useState<number>(
    CALCULATOR_DEFAULTS.employeeCount
  );
  const [hourlyCostRaw, setHourlyCostRaw] = useState(
    String(CALCULATOR_DEFAULTS.hourlyLaborCost)
  );

  const input = useMemo(
    () =>
      sanitizeCalculatorInput({
        dailyHoursPerEmployee: dailyHours,
        reductionPercentage: reduction,
        employeeCount: employees,
        hourlyLaborCost: Number(
          hourlyCostRaw.replace(/[^\d.]/g, "") || CALCULATOR_DEFAULTS.hourlyLaborCost
        ),
      }),
    [dailyHours, reduction, employees, hourlyCostRaw]
  );

  const result = useMemo(() => calculateAutomationSavings(input), [input]);

  const results = [
    {
      key: "monthly",
      icon: CalendarDays,
      label: t("results.monthlyHours"),
      value: formatHours(result.monthlyRecoveredHours, locale),
    },
    {
      key: "annual",
      icon: Clock3,
      label: t("results.annualHours"),
      value: formatHours(result.annualRecoveredHours, locale),
    },
    {
      key: "workdays",
      icon: Users,
      label: t("results.annualWorkdays"),
      value: formatHours(result.annualRecoveredWorkdays, locale),
    },
    {
      key: "value",
      icon: Banknote,
      label: t("results.annualValue"),
      value: formatCurrencyCop(result.annualRecoveredTimeValue, locale),
    },
  ] as const;

  return (
    <section
      id="calculadora-automatizacion"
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

      <div className="grid gap-8 p-5 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] md:gap-10 md:p-8">
        <div className="space-y-7">
          <SliderField
            id={`${baseId}-hours`}
            label={t("inputs.dailyHours")}
            value={input.dailyHoursPerEmployee}
            min={CALCULATOR_LIMITS.dailyHours.min}
            max={CALCULATOR_LIMITS.dailyHours.max}
            step={CALCULATOR_LIMITS.dailyHours.step}
            display={t("inputs.dailyHoursValue", {
              hours: formatHours(input.dailyHoursPerEmployee, locale),
            })}
            onChange={setDailyHours}
          />
          <SliderField
            id={`${baseId}-reduction`}
            label={t("inputs.reduction")}
            value={input.reductionPercentage}
            min={CALCULATOR_LIMITS.reduction.min}
            max={CALCULATOR_LIMITS.reduction.max}
            step={CALCULATOR_LIMITS.reduction.step}
            display={`${input.reductionPercentage}%`}
            onChange={setReduction}
          />
          <SliderField
            id={`${baseId}-employees`}
            label={t("inputs.employees")}
            value={input.employeeCount}
            min={CALCULATOR_LIMITS.employees.min}
            max={CALCULATOR_LIMITS.employees.max}
            step={CALCULATOR_LIMITS.employees.step}
            display={String(input.employeeCount)}
            onChange={setEmployees}
          />
          <div className="space-y-3">
            <label
              htmlFor={`${baseId}-cost`}
              className="text-sm font-medium text-foreground"
            >
              {t("inputs.hourlyCost")}
            </label>
            <div className="relative">
              <span
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium text-muted-foreground"
              >
                COP
              </span>
              <input
                id={`${baseId}-cost`}
                type="number"
                inputMode="decimal"
                min={CALCULATOR_LIMITS.hourlyCost.min}
                step={500}
                value={hourlyCostRaw}
                onChange={(event) => setHourlyCostRaw(event.target.value)}
                onBlur={() =>
                  setHourlyCostRaw(String(Math.max(0, input.hourlyLaborCost)))
                }
                className={cn(
                  "w-full rounded-xl border border-border bg-background py-3 pr-4 pl-14",
                  "text-base text-foreground tabular-nums shadow-sm",
                  "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                )}
              />
            </div>
          </div>
        </div>

        <div
          aria-live="polite"
          className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2"
        >
          {results.map(({ key, icon: Icon, label, value }) => (
            <div
              key={key}
              className="rounded-xl border border-border bg-background px-4 py-4 motion-safe:transition-colors"
            >
              <div className="flex items-center gap-2 text-muted-foreground">
                <span className="inline-flex size-8 items-center justify-center rounded-lg bg-[color-mix(in_oklab,var(--primary)_14%,transparent)] text-primary">
                  <Icon className="size-4" {...coreviaIconProps} />
                </span>
                <p className="text-caption font-medium leading-snug">{label}</p>
              </div>
              <p className="mt-3 font-display text-2xl tracking-tight text-foreground tabular-nums md:text-[1.65rem]">
                {value}
              </p>
            </div>
          ))}
        </div>
      </div>

      <p className="border-t border-border px-5 py-4 text-xs leading-relaxed text-muted-foreground md:px-8">
        {t("disclaimer")}
      </p>
    </section>
  );
}
