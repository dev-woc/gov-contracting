import type { NeonQueryFunction } from "@neondatabase/serverless";
import type { SamOpportunityRow } from "@/lib/sam/normalize";
import { FILTER_VERSION } from "@/lib/opportunity-filter-store";
import { SCORING_VERSION } from "@/lib/fit-scoring/rules";
import type { ScoreOpportunityResult } from "@/lib/fit-scoring/score";

// Caller supplies the Neon `sql` tagged-template function (e.g. from
// src/lib/db.ts). This module does no I/O of its own and never connects to
// a database -- that keeps it testable with a stub `sql`, mirroring
// src/lib/opportunity-filter-store.ts.
export async function saveFitScores(
  sql: NeonQueryFunction<false, false>,
  results: readonly ScoreOpportunityResult[],
): Promise<void> {
  for (const result of results) {
    if (!result.ok) {
      continue;
    }

    await sql`
      insert into opportunity_fit_scores (
        notice_id,
        scoring_version,
        model,
        deliverability_score,
        deadline_score,
        dollar_score,
        overall_score,
        rationale
      ) values (
        ${result.noticeId},
        ${result.scoringVersion},
        ${result.model},
        ${result.deliverabilityScore},
        ${result.deadlineScore},
        ${result.dollarScore},
        ${result.overallScore},
        ${result.rationale}
      )
      on conflict (notice_id, scoring_version) do update set
        model = excluded.model,
        deliverability_score = excluded.deliverability_score,
        deadline_score = excluded.deadline_score,
        dollar_score = excluded.dollar_score,
        overall_score = excluded.overall_score,
        rationale = excluded.rationale,
        scored_at = now()
    `;
  }
}

export async function selectUnscoredMatches(
  sql: NeonQueryFunction<false, false>,
  scoringVersion: string = SCORING_VERSION,
  limit: number = 20,
  filterVersion: string = FILTER_VERSION,
): Promise<SamOpportunityRow[]> {
  const rows = await sql`
    select so.*
    from opportunity_filter_results ofr
    join sam_opportunities so on so.notice_id = ofr.notice_id
    left join opportunity_fit_scores ofs
      on ofs.notice_id = ofr.notice_id
      and ofs.scoring_version = ${scoringVersion}
    where ofr.matches = true
      and ofr.filter_version = ${filterVersion}
      and ofs.notice_id is null
    order by so.response_deadline nulls last
    limit ${limit}
  `;

  return rows as unknown as SamOpportunityRow[];
}
