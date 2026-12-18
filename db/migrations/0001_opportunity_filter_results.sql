-- Not applied by any script/CI. Apply manually to a dev branch only after review.
--
-- Stores filter evaluations (src/lib/opportunity-filter.ts) separately from
-- raw ingested opportunities so re-running a filter version never mutates
-- source data.
--
-- No foreign key to the raw opportunities table: that table doesn't exist
-- yet (WAY-250 ingestion hasn't merged). Add a foreign key on notice_id once
-- it lands.
create table if not exists opportunity_filter_results (
  notice_id text not null,
  filter_version text not null,
  matches boolean not null,
  naics_match boolean not null,
  set_aside_match boolean not null,
  simplified_acquisition_match boolean not null,
  micro_purchase_match boolean not null,
  reasons jsonb not null default '[]',
  evaluated_at timestamptz not null default now(),
  primary key (notice_id, filter_version)
);

create index if not exists opportunity_filter_results_matches_idx
  on opportunity_filter_results (matches);
