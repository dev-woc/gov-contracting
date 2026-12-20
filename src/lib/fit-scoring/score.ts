import type { SamOpportunityRow } from "@/lib/sam/normalize";
import {
  DEADLINE_WEIGHT,
  DELIVERABILITY_WEIGHT,
  DOLLAR_WEIGHT,
  SCORING_VERSION,
  scoreDeadline,
  scoreDollarRange,
} from "@/lib/fit-scoring/rules";
import {
  scoreDeliverability,
  type PoolLlmConfig,
} from "@/lib/fit-scoring/pool-llm";

export type ScoreOpportunitySuccess = {
  ok: true;
  noticeId: string;
  scoringVersion: string;
  model: string;
  deliverabilityScore: number;
  deadlineScore: number | null;
  dollarScore: number | null;
  overallScore: number;
  rationale: string;
};

export type ScoreOpportunityFailure = {
  ok: false;
  noticeId: string;
  reason: string;
};

export type ScoreOpportunityResult =
  | ScoreOpportunitySuccess
  | ScoreOpportunityFailure;

export type ScoreOpportunityOptions = {
  llm: PoolLlmConfig;
  now?: Date;
};

// Overall score is capped when the opportunity is effectively not
// realistically pursuable, regardless of how well the other sub-scores
// come out -- see plan WAY-252 step 4.
const CAPPED_OVERALL_SCORE = 10;

export async function scoreOpportunity(
  row: SamOpportunityRow,
  { llm, now = new Date() }: ScoreOpportunityOptions,
): Promise<ScoreOpportunityResult> {
  const deadline = scoreDeadline(row, now);
  const dollar = scoreDollarRange(row);

  const llmResult = await scoreDeliverability(row, llm);

  if (!llmResult.ok) {
    return { ok: false, noticeId: row.notice_id, reason: llmResult.reason };
  }

  const parts: { score: number; weight: number }[] = [
    { score: llmResult.score, weight: DELIVERABILITY_WEIGHT },
  ];

  if (deadline.score !== null) {
    parts.push({ score: deadline.score, weight: DEADLINE_WEIGHT });
  }

  if (dollar.score !== null) {
    parts.push({ score: dollar.score, weight: DOLLAR_WEIGHT });
  }

  const weightSum = parts.reduce((sum, part) => sum + part.weight, 0);
  const weightedScore =
    parts.reduce((sum, part) => sum + part.score * part.weight, 0) / weightSum;

  let overallScore = Math.round(weightedScore);

  const deadlinePassed = deadline.reason === "deadline-passed";
  const aboveThreshold = dollar.reason === "amount-above-threshold";

  if (deadlinePassed || aboveThreshold) {
    overallScore = Math.min(overallScore, CAPPED_OVERALL_SCORE);
  }

  return {
    ok: true,
    noticeId: row.notice_id,
    scoringVersion: SCORING_VERSION,
    model: llm.model,
    deliverabilityScore: llmResult.score,
    deadlineScore: deadline.score,
    dollarScore: dollar.score,
    overallScore,
    rationale: JSON.stringify({
      llm: llmResult.rationale,
      deadlineReason: deadline.reason,
      dollarReason: dollar.reason,
    }),
  };
}
