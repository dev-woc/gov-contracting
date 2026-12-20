import type { SamOpportunityRow } from "@/lib/sam/normalize";
import {
  MICRO_PURCHASE_THRESHOLD_USD,
  SIMPLIFIED_ACQUISITION_THRESHOLD_USD,
} from "@/config/opportunity-filter";

// Bump when scoring logic changes meaningfully, so old scores can be
// distinguished from rescored ones (see db/migrations/0002_opportunity_fit_scores.sql).
export const SCORING_VERSION = "2026-12-19";

// Weights used to combine sub-scores into an overall score in
// src/lib/fit-scoring/score.ts. Only weights for sub-scores that are
// actually available (non-null) are used, renormalized to sum to 1.
export const DELIVERABILITY_WEIGHT = 0.5;
export const DEADLINE_WEIGHT = 0.25;
export const DOLLAR_WEIGHT = 0.25;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type RuleScore = {
  score: number | null;
  reason: string;
};

export function scoreDeadline(row: SamOpportunityRow, now: Date): RuleScore {
  if (!row.response_deadline) {
    return { score: null, reason: "deadline-unknown" };
  }

  const deadlineMs = Date.parse(row.response_deadline);

  if (Number.isNaN(deadlineMs)) {
    return { score: null, reason: "deadline-unknown" };
  }

  const daysUntil = (deadlineMs - now.getTime()) / MS_PER_DAY;

  if (daysUntil < 0) {
    return { score: 0, reason: "deadline-passed" };
  }

  if (daysUntil < 3) {
    return { score: Math.round((daysUntil / 3) * 20), reason: "deadline-urgent" };
  }

  if (daysUntil < 7) {
    return {
      score: Math.round(20 + ((daysUntil - 3) / 4) * 40),
      reason: "deadline-soon",
    };
  }

  const cappedDaysPast = Math.min(daysUntil - 7, 23);
  return {
    score: Math.min(100, Math.round(80 + (cappedDaysPast / 23) * 20)),
    reason: "deadline-comfortable",
  };
}

export function scoreDollarRange(row: SamOpportunityRow): RuleScore {
  const amount = row.award_amount;

  if (amount == null) {
    return { score: null, reason: "amount-unknown" };
  }

  if (amount <= 0) {
    return { score: 0, reason: "amount-invalid" };
  }

  if (amount <= MICRO_PURCHASE_THRESHOLD_USD) {
    const score = Math.round(100 - (amount / MICRO_PURCHASE_THRESHOLD_USD) * 20);
    return { score: Math.max(80, score), reason: "amount-micro-purchase" };
  }

  if (amount <= SIMPLIFIED_ACQUISITION_THRESHOLD_USD) {
    const range = SIMPLIFIED_ACQUISITION_THRESHOLD_USD - MICRO_PURCHASE_THRESHOLD_USD;
    const progress = (amount - MICRO_PURCHASE_THRESHOLD_USD) / range;
    const score = Math.round(79 - progress * 29);
    return {
      score: Math.min(79, Math.max(50, score)),
      reason: "amount-simplified-acquisition",
    };
  }

  const over = amount - SIMPLIFIED_ACQUISITION_THRESHOLD_USD;
  const score = Math.max(0, Math.round(10 - over / 100_000));
  return { score: Math.min(10, score), reason: "amount-above-threshold" };
}
