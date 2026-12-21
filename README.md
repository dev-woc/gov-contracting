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

## Registration status tracker

Tracks Way Of Code LLC's SAM.gov registration status (Not Started /
Login.gov pending / CAGE pending / Active) as an append-only history in
`sam_registration_status_events`. A read-only view of this history is at
`/registration` (see "Dashboard" below) — status is still updated manually
from whatever Jordan reports, by calling `changeRegistrationStatus()`
directly; there's no write path from the UI.

A status change posts a short update to Discord via an incoming webhook.
Set the webhook URL in the `DISCORD_WEBHOOK_URL` environment variable (see
`env.example`); no value is written down anywhere in this repo. If the
variable is unset, notifications are skipped and reported as
not-configured rather than failing.

The migration in `db/migrations/0001_sam_registration_status.sql` is
committed for reference only — nothing in `package.json`, CI, or `src/`
applies it automatically; run it manually against a dev branch after
review, same as `db/schema.sql`.

No credentials, EINs, routing numbers, CAGE codes, or SAM.gov/Login.gov
secrets are ever stored in a status note — notes and names are checked
against common credential patterns before being written.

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

## Fit scoring

A rules + pool-LLM fit score for each opportunity that already matched the
NAICS/set-aside/dollar-threshold filter (`src/lib/opportunity-filter.ts`).
Rule-based sub-scores (`src/lib/fit-scoring/rules.ts`) cover the deadline
and dollar range; a "can we actually deliver this" sub-score comes from a
pool-LLM call (`src/lib/fit-scoring/pool-llm.ts`). The combined score is
computed in `src/lib/fit-scoring/score.ts` and stored by
`src/lib/fit-scoring/store.ts` — never acted on automatically (no drafts,
no Discord posts, no status changes; see `docs/PRD.md` §3.2).

The pool LLM is the house gateway (CliProxyAPI), never local Ollama — see
`docs/PRD.md` §5. There is a cron route
(`src/app/api/cron/fit-score/route.ts`) but **no schedule is configured**
for it in `vercel.json` yet.

Env vars:

- `POOL_LLM_BASE_URL` — required. Base URL of the pool-LLM gateway (for
  example `http://localhost:8317` for a local CLIProxyAPI instance), with
  no trailing slash. Read via `getPoolLlmBaseUrl()`.
- `POOL_LLM_API_KEY` — required. Client key for the gateway, sent as
  `Authorization: Bearer <key>`. Read via `getPoolLlmApiKey()`; never
  logged or included in error messages.
- `POOL_LLM_FIT_MODEL` — required, no default. A model ID the gateway
  exposes for fit-scoring calls (light/standard tier). List available
  models with `GET {POOL_LLM_BASE_URL}/v1/models` and pick one from there
  — this repo does not hardcode a model ID. Read via
  `getPoolLlmFitModel()`.

The migration in `db/migrations/0002_opportunity_fit_scores.sql` is
committed for reference only — same manual-apply rule as the other
migrations above.

## Draft quote generator

For opportunities that already have a high fit score, a pool-LLM call
(`src/lib/quote-drafts/pool-llm.ts`) drafts a quote/response, constrained to
true facts about Way Of Code LLC only (`src/config/company-profile.ts`) —
no invented past performance, certifications, set-aside eligibility,
prices, or timelines. A deterministic review pass
(`src/lib/quote-drafts/review.ts`, no LLM) scans the draft for
fabrication-risk language, prepends the company's true-status disclaimer
and a "DRAFT — NOT SUBMITTED" footer, and stores it either
`pending_review` or `flagged` — never approved, never sent.
`src/lib/quote-drafts/run.ts` ties selection, drafting, and storage
together; there is a cron route
(`src/app/api/cron/quote-drafts/route.ts`) but, like `fit-score`, **no
schedule is configured** for it in `vercel.json` yet — run it manually or
on-demand.

**This system has no send path.** It only ever produces a stored draft for
Jordan to review by hand; nothing here posts to Discord, emails anyone, or
submits anything to SAM.gov.

Env vars:

- `POOL_LLM_DRAFT_MODEL` — optional. Model ID for drafting calls; falls
  back to `POOL_LLM_FIT_MODEL` (via `getPoolLlmFitModel()`) when unset.
  Read via `getPoolLlmDraftModel()`.
- `QUOTE_DRAFT_MIN_SCORE` — optional, defaults to `70`. Minimum
  `overall_score` (from `opportunity_fit_scores`) a scored opportunity
  needs before a draft is generated for it. Read via
  `getQuoteDraftMinScore()`. The PRD's "top 20%, at most 5/week" defaults
  (`docs/PRD.md` §7) are marked "TBD (Jordan)"; this fixed threshold and a
  fixed per-run cap of 5 are a placeholder until Jordan sets real values.

The migration in `db/migrations/0003_opportunity_quote_drafts.sql` is
committed for reference only — same manual-apply rule as the other
migrations above.
## Dashboard

Three read-only routes, all server components that query the database
directly (no API routes, no client-side DB access) via
`src/lib/dashboard/queries.ts`:

- `/opportunities` — ingested opportunities that matched the NAICS/set-
  aside/dollar-threshold filter, with their fit scores, newest/highest-
  scored first.
- `/drafts` — generated quote/response drafts, split into "Pending review"
  and "Reviewed". The draft generator itself (PRD milestone 6) hasn't been
  built yet, so this always shows a "not yet available" placeholder until
  `opportunity_drafts` (`db/migrations/0003_opportunity_drafts.sql`) is
  applied and populated — nothing here is ever sample data.
- `/registration` — the SAM.gov registration status history described
  above.

All three pages are read-only (no forms, no mutations) and render
`export const dynamic = "force-dynamic"` so `next build` never needs
`DATABASE_URL`. A database error renders a generic "Could not load data
from the database." message — never the underlying error or connection
string.

The migration in `db/migrations/0003_opportunity_drafts.sql` is committed
for reference only — same manual-apply rule as the other migrations above.

## Boundaries

- Never submits a bid, signs anything, or touches SAM.gov/Login.gov/banking
  credentials — those are Jordan's steps alone.
- Never fabricates past performance, certifications, or capability claims.
- Never commits EIN, bank routing, CAGE, or SAM.gov credentials to this repo.
