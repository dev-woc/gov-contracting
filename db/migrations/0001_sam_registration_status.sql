-- Not applied by any script/CI. Apply manually to a dev branch only after review.
--
-- SAM.gov registration status tracker (WAY-253). See docs/PRD.md §3.4 and
-- §8.5 for the status values and why the tracker exists.

create table if not exists sam_registration_status_events (
  id bigserial primary key,
  status text not null check (
    status in ('not_started', 'login_gov_pending', 'cage_pending', 'active')
  ),
  changed_by text not null,
  note text not null default '' check (char_length(note) <= 500),
  changed_at timestamptz not null default now()
);

create index if not exists sam_registration_status_events_changed_at_idx
  on sam_registration_status_events (changed_at desc);

insert into sam_registration_status_events (status, changed_by, note, changed_at)
values (
  'not_started',
  'Jordan',
  'Seed: Not Started as of 2026-12-17 (reported by Jordan)',
  '2026-12-17T00:00:00Z'
);
