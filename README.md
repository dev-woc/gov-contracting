# gov-contracting

Way Of Code LLC's SAM.gov opportunity-scanning + bid pipeline agent.

Finds federal contracting opportunities we can realistically win (small
business set-asides, simplified-acquisition and micro-purchase thresholds —
the fastest realistic wins for a brand-new, no-past-performance entity),
scores them for real fit, and drafts honest, compliant quotes/responses for
Jordan's review. Also tracks Way Of Code LLC's SAM.gov registration status
(Login.gov identity + banking + CAGE assignment) — that part is Jordan-only
and cannot be automated or delegated, but this repo tracks and reports on it.

See [docs/PRD.md](docs/PRD.md) for full scope, stack, data sources, risks,
and milestones.

## Status (2026-12-17)

- Repo: scaffold only.
- SAM.gov registration: NOT YET STARTED. Jordan needs to do Login.gov
  identity verification + banking validation (3-6 weeks typical); CAGE
  assignment from DLA is the critical-path blocker for ever submitting a bid.
- No opportunities scanned yet, no drafts, no submissions.

## Stack

Next.js (App Router) + Neon (Postgres), deployed on Vercel. See PRD for
data sources and the pool-LLM scoring/drafting approach.

## Development

Requires Node 24 (see `.nvmrc`; 24.15 or later recommended).

```sh
npm ci
npm run dev        # start the dev server
npm run lint        # eslint .
npm run typecheck   # tsc --noEmit
npm test            # vitest run
npm run build       # next build
```

Copy `.env.example` to `.env.local` and fill in `DATABASE_URL` for local
work against a Neon database. The app builds and tests without
`DATABASE_URL` set — it's only read lazily, at query time, by
`src/lib/env.ts` / `src/lib/db.ts`.

`db/schema.sql` is committed for reference only. No script or CI step
applies it automatically; it must be run manually against a dev branch
after review.

## SAM.gov opportunity ingestion

A daily cron job (`src/app/api/cron/sam-ingest/route.ts`) pulls recently
posted opportunities from the [SAM.gov Opportunities public API]
(https://open.gsa.gov/api/get-opportunities-public-api/) and upserts them
into `sam_opportunities` (see `db/schema.sql`). It's idempotent — rerunning
it for an overlapping window only updates `last_seen_at`.

Env vars:

- `SAM_GOV_API_KEY` — required. A personal SAM.gov API key. Read via
  `getSamApiKey()`; never logged or included in error messages.
- `CRON_SECRET` — required for the cron route to run. Vercel Cron sends it
  as `Authorization: Bearer <secret>`; the route returns 401 without a
  matching header.
- `SAM_GOV_MAX_PAGES` — optional, defaults to `2`. Caps how many pages of
  results a single run fetches.

The cron schedule is set in `vercel.json` to once a day
(`0 11 * * *`), which fits both a Vercel Hobby plan (max once/day) and a
personal SAM.gov key's small daily request cap — Jordan's personal key is
likely capped at 10 requests/day with no entity role.

`award.amount` is the only dollar figure the API exposes; there is no
estimated-value or ceiling field, so none is stored or displayed.

### Recording a fixture

Tests that exercise real API response shapes are skipped until a fixture
exists, because the coder has no SAM.gov key. To record one, run (using
one of the small daily request budget):

```sh
SAM_GOV_API_KEY=... node scripts/record-sam-fixture.mjs
```

This makes one real request and writes the untouched response body to
`src/lib/sam/__fixtures__/opportunities-<date>.json`, redacting the API key
anywhere it appears in the body.

## Boundaries

- Never submits a bid, signs anything, or touches SAM.gov/Login.gov/banking
  credentials — those are Jordan's steps alone.
- Never fabricates past performance, certifications, or capability claims.
- Never commits EIN, bank routing, CAGE, or SAM.gov credentials to this repo.
