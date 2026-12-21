-- Not applied by any script/CI. Apply manually to a dev branch only after review.
--
-- Draft generator output (PRD milestone 6, not yet built). Reserved so the
-- dashboard's drafts view (WAY-255, src/lib/dashboard/queries.ts) has a
-- known shape to query once drafts exist; until this migration is applied,
-- listDrafts() treats the undefined-table error (42P01) as "not yet
-- available" rather than throwing.
create table if not exists opportunity_drafts (
  id bigserial primary key,
  notice_id text not null references sam_opportunities(notice_id),
  status text not null check (status in ('pending_review', 'reviewed')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz null,
  reviewed_by text null
);

create index if not exists opportunity_drafts_status_idx
  on opportunity_drafts (status);
