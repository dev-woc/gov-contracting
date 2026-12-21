import type { NeonQueryFunction } from "@neondatabase/serverless";
import type { PoolLlmConfig } from "@/lib/fit-scoring/pool-llm";
import { SCORING_VERSION } from "@/lib/fit-scoring/rules";
import type { RegistrationStatusStore } from "@/lib/registration/store";
import { STATUS_LABELS } from "@/lib/registration/status";
import { DRAFT_VERSION, generateQuoteDraft } from "@/lib/quote-drafts/generate";
import { saveQuoteDrafts, selectTopScoredWithoutDraft } from "@/lib/quote-drafts/store";

// The PRD (docs/PRD.md §7) defaults -- top 20% of scored opportunities,
// at most 5 drafts/week -- are marked "TBD (Jordan)". Until Jordan sets
// real values, use a fixed score threshold and a fixed per-run cap.
const DEFAULT_MIN_SCORE = 70;
const DEFAULT_LIMIT = 5;

export type RunQuoteDraftingParams = {
  sql: NeonQueryFunction<false, false>;
  llmConfig: PoolLlmConfig;
  registrationStore: RegistrationStatusStore;
  minScore?: number;
  limit?: number;
};

export type RunQuoteDraftingSummary = {
  selected: number;
  drafted: number;
  flagged: number;
  failed: number;
};

export async function runQuoteDrafting({
  sql,
  llmConfig,
  registrationStore,
  minScore = DEFAULT_MIN_SCORE,
  limit = DEFAULT_LIMIT,
}: RunQuoteDraftingParams): Promise<RunQuoteDraftingSummary> {
  const currentEvent = await registrationStore.getCurrent();
  const registrationStatus = STATUS_LABELS[currentEvent?.status ?? "not_started"];

  const candidates = await selectTopScoredWithoutDraft(sql, {
    minScore,
    limit,
    scoringVersion: SCORING_VERSION,
    draftVersion: DRAFT_VERSION,
  });

  const results = await Promise.all(
    candidates.map((row) =>
      generateQuoteDraft(row, row.fit_rationale, {
        llm: llmConfig,
        registrationStatus,
      }),
    ),
  );

  await saveQuoteDrafts(sql, results);

  const drafted = results.filter(
    (result) => result.ok && result.reviewStatus === "pending_review",
  ).length;
  const flagged = results.filter(
    (result) => result.ok && result.reviewStatus === "flagged",
  ).length;
  const failed = results.filter((result) => !result.ok).length;

  return { selected: candidates.length, drafted, flagged, failed };
}
