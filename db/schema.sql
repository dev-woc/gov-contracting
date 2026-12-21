-- Not applied by any script/CI. Apply manually to a dev branch only after review.
--
-- SAM.gov opportunity ingestion tables (WAY-250).

CREATE TABLE IF NOT EXISTS sam_opportunities (
  notice_id text PRIMARY KEY,
  title text,
  solicitation_number text,
  notice_type text,
  base_type text,
  naics_code text,
  set_aside_code text,
  set_aside_description text,
  classification_code text,
  award_amount numeric(15, 2),
  posted_date_raw text,
  posted_date date,
  response_deadline_raw text,
  response_deadline timestamptz,
  active boolean,
  ui_link text,
  raw jsonb NOT NULL,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sam_opportunities_naics_code_idx
  ON sam_opportunities (naics_code);

CREATE INDEX IF NOT EXISTS sam_opportunities_set_aside_code_idx
  ON sam_opportunities (set_aside_code);

CREATE INDEX IF NOT EXISTS sam_opportunities_response_deadline_idx
  ON sam_opportunities (response_deadline);

CREATE TABLE IF NOT EXISTS sam_ingestion_runs (
  id bigserial PRIMARY KEY,
  started_at timestamptz,
  finished_at timestamptz,
  posted_from date,
  posted_to date,
  total_records int,
  fetched int,
  upserted int,
  status text,
  error text
);

-- See db/migrations/ for standalone migrations (e.g. opportunity_filter_results,
-- opportunity_fit_scores, opportunity_quote_drafts).
