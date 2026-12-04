/**
 * Pure scoring helpers for the Google Business digital-visibility assessment.
 * Dependency-free so Node tests can verify eligibility, dependencies and bands.
 */

export type VisibilityEligibility = "inPerson" | "onlineOnly" | "unsure";

export type VisibilityQuestionId =
  | "hasProfile"
  | "profileVerified"
  | "profileUpdated"
  | "profilePhotos"
  | "profileReviews"
  | "hasWebsite"
  | "websiteMobile"
  | "websiteSeo"
  | "easyContact"
  | "tracksPresence";

/** Profile-specific questions (only for in-person / possibly eligible businesses). */
export const PROFILE_QUESTION_IDS = [
  "hasProfile",
  "profileVerified",
  "profileUpdated",
  "profilePhotos",
  "profileReviews",
] as const satisfies readonly VisibilityQuestionId[];

/** General digital-presence questions (always applicable). */
export const GENERAL_QUESTION_IDS = [
  "hasWebsite",
  "websiteMobile",
  "websiteSeo",
  "easyContact",
  "tracksPresence",
] as const satisfies readonly VisibilityQuestionId[];

export const ALL_VISIBILITY_QUESTION_IDS = [
  ...PROFILE_QUESTION_IDS,
  ...GENERAL_QUESTION_IDS,
] as const satisfies readonly VisibilityQuestionId[];

export type VisibilityAnswers = Partial<Record<VisibilityQuestionId, boolean>>;

export type VisibilityBand =
  | "initial"
  | "developing"
  | "established"
  | "consolidated";

export type VisibilityRecommendationId =
  | "configureProfile"
  | "verifyProfile"
  | "updateProfileInfo"
  | "addPhotos"
  | "encourageReviews"
  | "buildWebsite"
  | "improveMobile"
  | "improveSeo"
  | "addContact"
  | "addTracking"
  | "keepImproving"
  | "checkEligibility";

export type VisibilityAssessmentResult = {
  eligibility: VisibilityEligibility | null;
  applicableIds: VisibilityQuestionId[];
  completedIds: VisibilityQuestionId[];
  completedCount: number;
  applicableCount: number;
  scorePercent: number;
  band: VisibilityBand | null;
  recommendations: VisibilityRecommendationId[];
  disabledIds: VisibilityQuestionId[];
};

export function applicableQuestionsForEligibility(
  eligibility: VisibilityEligibility | null
): VisibilityQuestionId[] {
  if (eligibility === "inPerson") {
    return [...ALL_VISIBILITY_QUESTION_IDS];
  }
  if (eligibility === "onlineOnly" || eligibility === "unsure") {
    return [...GENERAL_QUESTION_IDS];
  }
  return [];
}

/**
 * Clears contradictory answers (e.g. verified profile without a profile,
 * SEO-optimized site without a website).
 */
export function sanitizeVisibilityAnswers(
  answers: VisibilityAnswers
): VisibilityAnswers {
  const next: VisibilityAnswers = { ...answers };

  if (!next.hasProfile) {
    delete next.profileVerified;
    delete next.profileUpdated;
    delete next.profilePhotos;
    delete next.profileReviews;
  }

  if (!next.hasWebsite) {
    delete next.websiteMobile;
    delete next.websiteSeo;
  }

  return next;
}

export function disabledDependentQuestions(
  answers: VisibilityAnswers
): VisibilityQuestionId[] {
  const disabled: VisibilityQuestionId[] = [];
  if (!answers.hasProfile) {
    disabled.push(
      "profileVerified",
      "profileUpdated",
      "profilePhotos",
      "profileReviews"
    );
  }
  if (!answers.hasWebsite) {
    disabled.push("websiteMobile", "websiteSeo");
  }
  return disabled;
}

export function bandForVisibilityScore(scorePercent: number): VisibilityBand {
  if (scorePercent <= 39) return "initial";
  if (scorePercent <= 69) return "developing";
  if (scorePercent <= 89) return "established";
  return "consolidated";
}

function recommendationForMissing(
  id: VisibilityQuestionId
): VisibilityRecommendationId {
  switch (id) {
    case "hasProfile":
      return "configureProfile";
    case "profileVerified":
      return "verifyProfile";
    case "profileUpdated":
      return "updateProfileInfo";
    case "profilePhotos":
      return "addPhotos";
    case "profileReviews":
      return "encourageReviews";
    case "hasWebsite":
      return "buildWebsite";
    case "websiteMobile":
      return "improveMobile";
    case "websiteSeo":
      return "improveSeo";
    case "easyContact":
      return "addContact";
    case "tracksPresence":
      return "addTracking";
  }
}

export function scoreDigitalVisibility(input: {
  eligibility: VisibilityEligibility | null;
  answers: VisibilityAnswers;
}): VisibilityAssessmentResult {
  const eligibility = input.eligibility;
  const answers = sanitizeVisibilityAnswers(input.answers);
  const applicableIds = applicableQuestionsForEligibility(eligibility);
  const disabledIds = disabledDependentQuestions(answers).filter((id) =>
    applicableIds.includes(id)
  );

  const completedIds = applicableIds.filter((id) => answers[id] === true);
  const applicableCount = applicableIds.length;
  const completedCount = completedIds.length;
  const scorePercent =
    applicableCount === 0
      ? 0
      : Math.min(
          100,
          Math.max(0, Math.round((completedCount / applicableCount) * 100))
        );

  const band =
    eligibility === null || applicableCount === 0
      ? null
      : bandForVisibilityScore(scorePercent);

  const recommendations: VisibilityRecommendationId[] = [];
  if (eligibility === "unsure") {
    recommendations.push("checkEligibility");
  }

  for (const id of applicableIds) {
    if (answers[id] === true) continue;
    if (disabledIds.includes(id)) continue;
    const rec = recommendationForMissing(id);
    if (!recommendations.includes(rec)) recommendations.push(rec);
  }

  if (
    eligibility !== null &&
    applicableCount > 0 &&
    completedCount === applicableCount &&
    !recommendations.includes("keepImproving")
  ) {
    recommendations.push("keepImproving");
  }

  return {
    eligibility,
    applicableIds,
    completedIds,
    completedCount,
    applicableCount,
    scorePercent,
    band,
    recommendations,
    disabledIds,
  };
}
