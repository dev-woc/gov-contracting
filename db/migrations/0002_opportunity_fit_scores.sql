-- Not applied by any script/CI. Apply manually to a dev branch only after review.
--
-- Fit scores for filtered opportunities (WAY-252): rule-based sub-scores
-- (src/lib/fit-scoring/rules.ts) plus a pool-LLM deliverability sub-score
-- (src/lib/fit-scoring/pool-llm.ts), combined into an overall score
-- (src/lib/fit-scoring/score.ts). Stored separately from
-- opportunity_filter_results so re-scoring a new scoring_version never
-- mutates a prior one.
create table if not exists opportunity_fit_scores (
  notice_id text not null references sam_opportunities(notice_id),
  scoring_version text not null,
  model text not null,
  deliverability_score smallint not null check (
    deliverability_score >= 0 and deliverability_score <= 100
  ),
  deadline_score smallint null check (
    deadline_score is null or (deadline_score >= 0 and deadline_score <= 100)
  ),
  dollar_score smallint null check (
    dollar_score is null or (dollar_score >= 0 and dollar_score <= 100)
  ),
  overall_score smallint not null check (
    overall_score >= 0 and overall_score <= 100
  ),
  rationale jsonb not null,
  scored_at timestamptz not null default now(),
  primary key (notice_id, scoring_version)
);

create index if not exists opportunity_fit_scores_overall_score_idx
  on opportunity_fit_scores (overall_score);
