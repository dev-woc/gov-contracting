import type { NeonQueryFunction } from "@neondatabase/serverless";
import { SCORING_VERSION } from "@/lib/fit-scoring/rules";
import type { PoolLlmConfig } from "@/lib/fit-scoring/pool-llm";
import { scoreOpportunity } from "@/lib/fit-scoring/score";
import { saveFitScores, selectUnscoredMatches } from "@/lib/fit-scoring/store";

export type RunFitScoringParams = {
  sql: NeonQueryFunction<false, false>;
  llmConfig: PoolLlmConfig;
  now?: Date;
  limit?: number;
};

export type RunFitScoringSummary = {
  selected: number;
  scored: number;
  failed: number;
};

export async function runFitScoring({
  sql,
  llmConfig,
  now = new Date(),
  limit = 20,
}: RunFitScoringParams): Promise<RunFitScoringSummary> {
  const rows = await selectUnscoredMatches(sql, SCORING_VERSION, limit);

  const results = await Promise.all(
    rows.map((row) => scoreOpportunity(row, { llm: llmConfig, now })),
  );

  await saveFitScores(sql, results);

  const scored = results.filter((result) => result.ok).length;
  const failed = results.length - scored;

  return { selected: rows.length, scored, failed };
}
