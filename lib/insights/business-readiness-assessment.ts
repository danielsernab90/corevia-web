/**
 * Pure scoring helpers for the Excel vs. custom-software readiness assessment.
 * Dependency-free so Node tests can verify thresholds without a browser.
 */

export const ASSESSMENT_QUESTION_COUNT = 10;
export const ASSESSMENT_POINTS_PER_YES = 10;
export const ASSESSMENT_MAX_SCORE = 100;

export type AssessmentAnswer = "yes" | "no";

export type AssessmentResultBand = "low" | "medium" | "high";

export type AssessmentScore = {
  answeredCount: number;
  score: number;
  complete: boolean;
  band: AssessmentResultBand | null;
};

/** Answers keyed by question index (0–9). Missing keys = unanswered. */
export function scoreAssessment(
  answers: Partial<Record<number, AssessmentAnswer>>
): AssessmentScore {
  let answeredCount = 0;
  let score = 0;
  for (let i = 0; i < ASSESSMENT_QUESTION_COUNT; i += 1) {
    const answer = answers[i];
    if (answer !== "yes" && answer !== "no") continue;
    answeredCount += 1;
    if (answer === "yes") score += ASSESSMENT_POINTS_PER_YES;
  }
  const complete = answeredCount === ASSESSMENT_QUESTION_COUNT;
  return {
    answeredCount,
    score: complete ? score : score,
    complete,
    band: complete ? bandForScore(score) : null,
  };
}

export function bandForScore(score: number): AssessmentResultBand {
  if (score <= 30) return "low";
  if (score <= 60) return "medium";
  return "high";
}
