import type { NeonQueryFunction } from "@neondatabase/serverless";
import type { SamOpportunityRow } from "@/lib/sam/normalize";
import { SCORING_VERSION } from "@/lib/fit-scoring/rules";
import type { GenerateQuoteDraftResult } from "@/lib/quote-drafts/generate";

// Caller supplies the Neon `sql` tagged-template function (e.g. from
// src/lib/db.ts). This module does no I/O of its own and never connects to
// a database -- that keeps it testable with a stub `sql`, mirroring
// src/lib/fit-scoring/store.ts.

export type QuoteDraftCandidateRow = SamOpportunityRow & {
  fit_rationale: string;
  scoring_version: string;
  overall_score: number;
};

export type SelectTopScoredWithoutDraftOptions = {
  minScore: number;
  limit: number;
  scoringVersion: string;
  draftVersion: string;
};

export async function selectTopScoredWithoutDraft(
  sql: NeonQueryFunction<false, false>,
  { minScore, limit, scoringVersion, draftVersion }: SelectTopScoredWithoutDraftOptions,
): Promise<QuoteDraftCandidateRow[]> {
  const rows = await sql`
    select
      so.*,
      ofs.rationale as fit_rationale,
      ofs.scoring_version as scoring_version,
      ofs.overall_score as overall_score
    from opportunity_fit_scores ofs
    join sam_opportunities so on so.notice_id = ofs.notice_id
    left join opportunity_quote_drafts oqd
      on oqd.notice_id = ofs.notice_id
      and oqd.draft_version = ${draftVersion}
    where ofs.overall_score >= ${minScore}
      and ofs.scoring_version = ${scoringVersion}
      and oqd.notice_id is null
    order by ofs.overall_score desc
    limit ${limit}
  `;

  return rows as unknown as QuoteDraftCandidateRow[];
}

// Never overwrites a draft Jordan may already be reviewing -- on conflict
// is a no-op, not an update, unlike saveFitScores.
export async function saveQuoteDrafts(
  sql: NeonQueryFunction<false, false>,
  results: readonly GenerateQuoteDraftResult[],
  scoringVersion: string = SCORING_VERSION,
): Promise<void> {
  for (const result of results) {
    if (!result.ok) {
      continue;
    }

    await sql`
      insert into opportunity_quote_drafts (
        notice_id,
        draft_version,
        scoring_version,
        model,
        draft_text,
        review_status,
        review_flags
      ) values (
        ${result.noticeId},
        ${result.draftVersion},
        ${scoringVersion},
        ${result.model},
        ${result.draftText},
        ${result.reviewStatus},
        ${JSON.stringify(result.reviewFlags)}
      )
      on conflict (notice_id, draft_version) do nothing
    `;
  }
}
