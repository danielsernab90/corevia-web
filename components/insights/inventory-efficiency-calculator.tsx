"use client";

import { Banknote, CalendarDays, Clock3, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";

import {
  INVENTORY_CALCULATOR_DEFAULTS,
  INVENTORY_CALCULATOR_LIMITS,
  calculateInventoryEfficiency,
  defaultHourlyCost,
  sanitizeInventoryCalculatorInput,
  type InventoryCurrency,
} from "@/lib/insights/inventory-efficiency-calculator";
import { coreviaIconProps } from "@/lib/icons";
import { cn } from "@/lib/utils";

function formatHours(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: value % 1 === 0 ? 0 : 1,
  }).format(value);
}

function formatCurrency(
  value: number,
  locale: string,
  currency: InventoryCurrency
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "USD" ? 0 : 0,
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
 * Inventory efficiency calculator. Client-only; no persistence or network.
 * Labels come from Insights.inventoryCalculator.* messages.
 */
export function InventoryEfficiencyCalculator({
  className,
}: {
  className?: string;
}) {
  const t = useTranslations("Insights.inventoryCalculator");
  const locale = useLocale();
  const baseId = useId();
  const isEnglish = locale === "en";

  const [weeklyHours, setWeeklyHours] = useState<number>(
    INVENTORY_CALCULATOR_DEFAULTS.weeklyHours
  );
  const [reduction, setReduction] = useState<number>(
    INVENTORY_CALCULATOR_DEFAULTS.reductionPercentage
  );
  const [currency, setCurrency] = useState<InventoryCurrency>(
    isEnglish ? "USD" : "COP"
  );
  const [hourlyCostRaw, setHourlyCostRaw] = useState(
    String(
      isEnglish
        ? INVENTORY_CALCULATOR_DEFAULTS.hourlyLaborCostUsd
        : INVENTORY_CALCULATOR_DEFAULTS.hourlyLaborCostCop
    )
  );

  const input = useMemo(
    () =>
      sanitizeInventoryCalculatorInput({
        weeklyHours,
        reductionPercentage: reduction,
        hourlyLaborCost: Number(
          hourlyCostRaw.replace(/[^\d.]/g, "") || defaultHourlyCost(currency)
        ),
        currency,
      }),
    [weeklyHours, reduction, hourlyCostRaw, currency]
  );

  const result = useMemo(() => calculateInventoryEfficiency(input), [input]);

  function switchCurrency(next: InventoryCurrency) {
    if (next === currency) return;
    setCurrency(next);
    setHourlyCostRaw(String(defaultHourlyCost(next)));
  }

  function resetCalculator() {
    setWeeklyHours(INVENTORY_CALCULATOR_DEFAULTS.weeklyHours);
    setReduction(INVENTORY_CALCULATOR_DEFAULTS.reductionPercentage);
    const nextCurrency: InventoryCurrency = isEnglish ? "USD" : "COP";
    setCurrency(nextCurrency);
    setHourlyCostRaw(String(defaultHourlyCost(nextCurrency)));
  }

  const beforePct = 100;
  const afterPct =
    input.weeklyHours === 0
      ? 0
      : Math.max(
          0,
          Math.min(
            100,
            (result.weeklyHoursAfterAutomation / input.weeklyHours) * 100
          )
        );

  const results = [
    {
      key: "monthlyHours",
      icon: CalendarDays,
      label: t("results.monthlyHours"),
      value: formatHours(result.monthlyHoursRecovered, locale),
    },
    {
      key: "monthlyValue",
      icon: Banknote,
      label: t("results.monthlyValue"),
      value: formatCurrency(
        result.monthlyEconomicValue,
        locale,
        input.currency
      ),
    },
    {
      key: "annualHours",
      icon: Clock3,
      label: t("results.annualHours"),
      value: formatHours(result.annualHoursRecovered, locale),
    },
    {
      key: "annualValue",
      icon: Banknote,
      label: t("results.annualValue"),
      value: formatCurrency(
        result.annualEconomicValue,
        locale,
        input.currency
      ),
    },
  ] as const;

  return (
    <section
      id="calculadora-eficiencia-inventarios"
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
            label={t("inputs.weeklyHours")}
            value={input.weeklyHours}
            min={INVENTORY_CALCULATOR_LIMITS.weeklyHours.min}
            max={INVENTORY_CALCULATOR_LIMITS.weeklyHours.max}
            step={INVENTORY_CALCULATOR_LIMITS.weeklyHours.step}
            display={t("inputs.weeklyHoursValue", {
              hours: formatHours(input.weeklyHours, locale),
            })}
            onChange={setWeeklyHours}
          />
          <SliderField
            id={`${baseId}-reduction`}
            label={t("inputs.reduction")}
            value={input.reductionPercentage}
            min={INVENTORY_CALCULATOR_LIMITS.reduction.min}
            max={INVENTORY_CALCULATOR_LIMITS.reduction.max}
            step={INVENTORY_CALCULATOR_LIMITS.reduction.step}
            display={`${input.reductionPercentage}%`}
            onChange={setReduction}
          />

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label
                htmlFor={`${baseId}-cost`}
                className="text-sm font-medium text-foreground"
              >
                {t("inputs.hourlyCost")}
              </label>
              {isEnglish ? (
                <div
                  role="group"
                  aria-label={t("inputs.currency")}
                  className="inline-flex rounded-lg border border-border bg-background p-0.5"
                >
                  {(["USD", "COP"] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={currency === code}
                      onClick={() => switchCurrency(code)}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-caption font-semibold tracking-wide transition-colors",
                        "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                        currency === code
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {code}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="relative">
              <span
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium text-muted-foreground"
              >
                {input.currency}
              </span>
              <input
                id={`${baseId}-cost`}
                type="number"
                inputMode="decimal"
                min={INVENTORY_CALCULATOR_LIMITS.hourlyCost.min}
                step={input.currency === "USD" ? 1 : 500}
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

          <div className="space-y-4">
            <p className="text-sm font-medium text-foreground">
              {t("comparison.title")}
            </p>
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 flex justify-between gap-3 text-caption text-muted-foreground">
                  <span>{t("comparison.before")}</span>
                  <span className="tabular-nums">
                    {formatHours(input.weeklyHours, locale)} h
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary/35 motion-safe:transition-[width] motion-safe:duration-300"
                    style={{ width: `${beforePct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1.5 flex justify-between gap-3 text-caption text-muted-foreground">
                  <span>{t("comparison.after")}</span>
                  <span className="tabular-nums">
                    {formatHours(result.weeklyHoursAfterAutomation, locale)} h
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300"
                    style={{ width: `${afterPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div
            aria-live="polite"
            className="grid gap-3 sm:grid-cols-2"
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

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/book-consultation"
              className={cn(
                "inline-flex items-center justify-center rounded-xl bg-primary px-5 py-3",
                "text-sm font-semibold text-primary-foreground shadow-sm",
                "transition-colors hover:bg-primary/90",
                "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              )}
            >
              {t("cta")}
            </Link>
            <button
              type="button"
              onClick={resetCalculator}
              className={cn(
                "inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-3",
                "text-sm font-medium text-foreground",
                "transition-colors hover:bg-muted/60",
                "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              )}
            >
              <RotateCcw className="size-4" {...coreviaIconProps} />
              {t("reset")}
            </button>
          </div>
        </div>
      </div>

      <p className="border-t border-border px-5 py-4 text-xs leading-relaxed text-muted-foreground md:px-8">
        {t("disclaimer")}
      </p>
    </section>
  );
}
