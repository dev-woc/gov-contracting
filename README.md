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

## Boundaries

- Never submits a bid, signs anything, or touches SAM.gov/Login.gov/banking
  credentials — those are Jordan's steps alone.
- Never fabricates past performance, certifications, or capability claims.
- Never commits EIN, bank routing, CAGE, or SAM.gov credentials to this repo.
