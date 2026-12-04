/**
 * Pure calculation helpers for the Resource Center inventory efficiency
 * calculator. Dependency-free so Node tests can verify the approved cases.
 */

export type InventoryCurrency = "COP" | "USD";

export const INVENTORY_CALCULATOR_DEFAULTS = {
  weeklyHours: 8,
  reductionPercentage: 60,
  hourlyLaborCostCop: 15_000,
  hourlyLaborCostUsd: 20,
} as const;

export const INVENTORY_CALCULATOR_LIMITS = {
  weeklyHours: { min: 1, max: 60, step: 1 },
  reduction: { min: 10, max: 90, step: 5 },
  hourlyCost: { min: 0 },
} as const;

export const WEEKS_PER_YEAR = 52;

export type InventoryCalculatorInput = {
  weeklyHours: number;
  reductionPercentage: number;
  hourlyLaborCost: number;
  currency: InventoryCurrency;
};

export type InventoryCalculatorResult = {
  weeklyHoursRecovered: number;
  weeklyHoursAfterAutomation: number;
  monthlyHoursRecovered: number;
  annualHoursRecovered: number;
  monthlyEconomicValue: number;
  annualEconomicValue: number;
};

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function defaultHourlyCost(currency: InventoryCurrency): number {
  return currency === "USD"
    ? INVENTORY_CALCULATOR_DEFAULTS.hourlyLaborCostUsd
    : INVENTORY_CALCULATOR_DEFAULTS.hourlyLaborCostCop;
}

export function sanitizeInventoryCalculatorInput(
  input: Partial<InventoryCalculatorInput>
): InventoryCalculatorInput {
  const { weeklyHours, reduction, hourlyCost } = INVENTORY_CALCULATOR_LIMITS;
  const currency: InventoryCurrency =
    input.currency === "USD" ? "USD" : "COP";
  const parsedCost = Number(input.hourlyLaborCost);
  return {
    weeklyHours: Math.round(
      clampNumber(Number(input.weeklyHours), weeklyHours.min, weeklyHours.max)
    ),
    reductionPercentage: clampNumber(
      Number(input.reductionPercentage),
      reduction.min,
      reduction.max
    ),
    hourlyLaborCost: Math.max(
      hourlyCost.min,
      Number.isFinite(parsedCost) ? parsedCost : defaultHourlyCost(currency)
    ),
    currency,
  };
}

export function calculateInventoryEfficiency(
  raw: Partial<InventoryCalculatorInput>
): InventoryCalculatorResult {
  const input = sanitizeInventoryCalculatorInput(raw);
  const weeklyHoursRecovered =
    input.weeklyHours * (input.reductionPercentage / 100);
  const weeklyHoursAfterAutomation =
    input.weeklyHours - weeklyHoursRecovered;
  const monthlyHoursRecovered =
    (weeklyHoursRecovered * WEEKS_PER_YEAR) / 12;
  const annualHoursRecovered = weeklyHoursRecovered * WEEKS_PER_YEAR;
  const monthlyEconomicValue =
    monthlyHoursRecovered * input.hourlyLaborCost;
  const annualEconomicValue = annualHoursRecovered * input.hourlyLaborCost;

  return {
    weeklyHoursRecovered,
    weeklyHoursAfterAutomation,
    monthlyHoursRecovered,
    annualHoursRecovered,
    monthlyEconomicValue,
    annualEconomicValue,
  };
}
