/**
 * Pure calculation helpers for the Resource Center automation time-savings
 * calculator. Client-side only for UI; this module stays dependency-free so
 * Node tests can verify the default case without a browser.
 */

export const CALCULATOR_DEFAULTS = {
  dailyHoursPerEmployee: 2,
  reductionPercentage: 50,
  employeeCount: 3,
  hourlyLaborCost: 15_000,
} as const;

export const CALCULATOR_LIMITS = {
  dailyHours: { min: 0.5, max: 8, step: 0.5 },
  reduction: { min: 10, max: 90, step: 5 },
  employees: { min: 1, max: 30, step: 1 },
  hourlyCost: { min: 0 },
} as const;

/** Working-day assumptions disclosed in the calculator disclaimer. */
export const WORKING_DAYS_PER_WEEK = 5;
export const WORKING_DAYS_PER_MONTH = 22;
export const WORKING_DAYS_PER_YEAR = 260;
export const HOURS_PER_WORKDAY = 8;

export type AutomationCalculatorInput = {
  dailyHoursPerEmployee: number;
  reductionPercentage: number;
  employeeCount: number;
  hourlyLaborCost: number;
};

export type AutomationCalculatorResult = {
  dailyRecoveredHours: number;
  weeklyRecoveredHours: number;
  monthlyRecoveredHours: number;
  annualRecoveredHours: number;
  annualRecoveredWorkdays: number;
  annualRecoveredTimeValue: number;
};

export function clampNumber(
  value: number,
  min: number,
  max: number
): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeCalculatorInput(
  input: Partial<AutomationCalculatorInput>
): AutomationCalculatorInput {
  const { dailyHours, reduction, employees, hourlyCost } = CALCULATOR_LIMITS;
  return {
    dailyHoursPerEmployee: clampNumber(
      Number(input.dailyHoursPerEmployee),
      dailyHours.min,
      dailyHours.max
    ),
    reductionPercentage: clampNumber(
      Number(input.reductionPercentage),
      reduction.min,
      reduction.max
    ),
    employeeCount: Math.round(
      clampNumber(Number(input.employeeCount), employees.min, employees.max)
    ),
    hourlyLaborCost: Math.max(
      hourlyCost.min,
      Number.isFinite(Number(input.hourlyLaborCost))
        ? Number(input.hourlyLaborCost)
        : CALCULATOR_DEFAULTS.hourlyLaborCost
    ),
  };
}

export function calculateAutomationSavings(
  raw: Partial<AutomationCalculatorInput>
): AutomationCalculatorResult {
  const input = sanitizeCalculatorInput(raw);
  const dailyRecoveredHours =
    input.dailyHoursPerEmployee *
    (input.reductionPercentage / 100) *
    input.employeeCount;
  const weeklyRecoveredHours = dailyRecoveredHours * WORKING_DAYS_PER_WEEK;
  const monthlyRecoveredHours = dailyRecoveredHours * WORKING_DAYS_PER_MONTH;
  const annualRecoveredHours = dailyRecoveredHours * WORKING_DAYS_PER_YEAR;
  const annualRecoveredWorkdays = annualRecoveredHours / HOURS_PER_WORKDAY;
  const annualRecoveredTimeValue =
    annualRecoveredHours * input.hourlyLaborCost;

  return {
    dailyRecoveredHours,
    weeklyRecoveredHours,
    monthlyRecoveredHours,
    annualRecoveredHours,
    annualRecoveredWorkdays,
    annualRecoveredTimeValue,
  };
}
