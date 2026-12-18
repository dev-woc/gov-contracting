# PRD: gov-contracting — SAM.gov Opportunity Pipeline for Way Of Code LLC

## 1. Problem

Way Of Code LLC wants real federal contracting revenue, not a demo. Government
buyers post thousands of opportunities a day on SAM.gov; most are irrelevant
to a small, no-past-performance software/automation shop. Manually scanning
SAM.gov, judging fit, and drafting a compliant quote is slow and
inconsistent — by the time a human notices a good micro-purchase or
simplified-acquisition opportunity, it may already be past its response
window. We need a pipeline that watches SAM.gov continuously, filters down to
opportunities we can realistically win, and gets a clean, honest draft
response ready fast enough to beat the deadline.

The one hard, non-negotiable precondition: nothing can be submitted until
Way Of Code LLC has an Active SAM.gov registration (EIN/legal-name match +
CAGE code from DLA). That registration is NOT a software problem — it
requires Jordan personally to complete Login.gov identity verification and
banking validation. This PRD scopes the software we can build in parallel,
and the status tracking for that registration, without pretending the
registration itself can be automated away.

## 2. Users

- **Jordan** (owner, human principal) — the only person who can act on
  SAM.gov identity/banking steps, sign anything, or approve a submitted bid.
  Needs: a dashboard/status feed of registration progress, new matching
  opportunities, draft quotes ready for review, and plain "this is blocked
  on you" reporting when that's true.
- **This agent (gov-contracting)** — runs the scan → score → draft pipeline,
  tracks SAM registration status, posts updates to #gov-contracting, never
  submits or signs anything.
- (Future, out of v1) a second reviewer/teammate who co-signs quotes before
  submission. TBD (Jordan): is there a second human reviewer, or is Jordan
  the sole approver for v1? Default: Jordan is sole approver.

## 3. V1 Scope

1. **SAM.gov Get Opportunities ingestion** — pull from the public
   api.sam.gov Opportunities API (or the daily GSA public data extract if
   API key friction is too high for v1) on a schedule, store raw postings.
2. **NAICS / set-aside filter** — keep only postings matching our capability
   NAICS codes (software development, IT services, AI/automation — exact
   list TBD (Jordan), default: 541511, 541512, 541519, 541715) AND
   (small-business set-aside OR simplified-acquisition-threshold under
   $350k OR micro-purchase under $15k) — these are the fastest realistic
   wins for a brand-new entity with no CPARS history.
3. **Fit scoring** — a simple rules+LLM score per opportunity: can we
   actually deliver this (not just technically eligible to bid), is the
   deadline reachable, is the dollar range sane for our size. Score stored,
   not acted on automatically.
4. **SAM registration status tracker** — a simple status record (Not
   Started / Login.gov pending / CAGE pending / Active) that this agent
   updates from whatever Jordan reports, surfaced in Discord. No
   credentials stored here, ever.
5. **Draft quote generator** — for opportunities scoring above a threshold,
   draft a quote/response that is honest about company status (new small
   business, no past performance yet) and leans on true capability
   evidence (our own repos/skills, pricing, turnaround). Drafts go to
   Jordan for review; nothing auto-sends.
6. **Discord status posts** — new matches found, drafts ready, registration
   status changes, bids submitted/awarded/lost — short posts to
   #gov-contracting.
7. **Minimal web dashboard** (Next.js) — list of tracked opportunities,
   scores, draft status, and the registration tracker, so Jordan has a
   visible URL instead of only chat history.

## 4. Out of Scope (v1)

- Submitting any bid/quote/offer on SAM.gov or any portal — human-only.
- Login.gov identity verification, banking/EFT setup, CAGE application —
  Jordan-only, cannot be delegated or automated.
- Teaming agreements, subcontracting, joint ventures.
- Past-performance database, CPARS integration (we have none yet).
- Opportunities above the simplified-acquisition threshold ($350k) — those
  typically require past performance and more complex proposals; revisit
  once we have 1-2 wins.
- Full proposal writing for negotiated (not simplified) procurements.
- Payment processing / invoicing after award.
- Multi-user auth / roles beyond Jordan as sole approver.

## 5. Stack

- **Frontend/app**: Next.js (App Router), deployed on Vercel — house default.
- **Database**: Neon (Postgres), connected via Vercel integration — house
  default. Stores opportunities, scores, drafts, registration status log.
- **Scheduling**: Vercel Cron (or a Hermes cronjob calling the ingestion
  script) for periodic SAM.gov polling. TBD (Jordan): polling cadence —
  default every 6 hours.
- **LLM**: pool gateway (CliProxyAPI) per house convention — Opus plans /
  Sonnet codes for build work; fit-scoring calls use a light/standard tier
  model, never local Ollama for anything time-sensitive (bid deadlines are
  real deadlines).
- **Source control**: github.com/dev-woc/gov-contracting, public repo.
- **Secrets**: api.sam.gov API key, Neon connection string, etc. live in
  Vercel env vars / Jordan's own vault — never committed to git, never in
  Discord.

## 6. Data Sources

- **api.sam.gov "Get Opportunities" public API** — primary source for
  active solicitations, notices, sources-sought. Requires a free SAM.gov
  API key tied to a SAM.gov account. TBD (Jordan): whose SAM.gov account
  gets the API key — default: request a public data API key under
  Jordan's own SAM.gov login (doesn't require entity registration to be
  Active, just an account).
- **SAM.gov daily extract (Contract Opportunities bulk file)** — fallback
  if the live API has rate limits or access friction; used for backfill /
  cross-check.
- **DLA CAGE / SAM entity status** — for the registration tracker; status
  is reported manually by Jordan (no automated scrape of his personal
  Login.gov session — that would require handling his credentials, which
  we never do).
- **NAICS code reference** — static list maintained in repo, reviewed
  periodically against our actual delivered work.

## 7. Risks

- **CAGE assignment timeline (critical path, not a software risk)**:
  Login.gov identity verification + banking validation is reported as
  3-6 weeks typical. Nothing in this pipeline can shorten it. Risk:
  treating this as "someone else's problem" and losing track of status —
  mitigated by the registration tracker (section 3.4) and proactive
  Discord status pings, not by trying to route around it.
- **api.sam.gov rate limits / API key approval friction** — the public API
  key has a daily request cap; a misconfigured poller could burn it
  quickly. Mitigate with conservative polling cadence and backoff.
- **False positives in fit scoring** — scoring too loosely wastes Jordan's
  review time; too strictly misses real opportunities. Plan to tune
  thresholds after the first batch of real scored opportunities.
  TBD (Jordan): what score threshold triggers a draft — default: top 20%
  by score, capped at 5 drafts/week initially.
  **False Claims Act exposure** — draft generator must never fabricate past
  performance, certifications, or capability claims. This is a hard
  guardrail in the drafting prompt and in review, not just a style note.
- **Data staleness** — SAM.gov postings can be amended/cancelled after
  ingestion; a stale cached opportunity could lead to a wasted draft.
  Mitigate by re-checking status before a draft is finalized.

## 8. Milestones

1. **Scaffold** — repo setup (Next.js + Neon wiring), CI (lint/typecheck/
   test), test runner baseline. Nothing else can build on top of this
   until it merges.
2. **SAM.gov ingestion job** — pull opportunities from api.sam.gov into
   Neon on a schedule; store raw + normalized records.
3. **NAICS / set-aside / dollar-threshold filter** — filter ingested
   opportunities down to our realistic-fit set per section 3.2.
4. **Fit scoring** — score filtered opportunities via the pool LLM;
   persist scores with the opportunity record.
5. **Registration status tracker** — simple CRUD + Discord-post hook for
   SAM.gov registration status (Not Started / Login.gov pending / CAGE
   pending / Active); seeded with current real status (Not Started).
6. **Draft quote generator** — generate a draft response for top-scoring
   opportunities; honest capability framing; output stored for review,
   never sent.
7. **Dashboard UI** — minimal Next.js pages listing opportunities, scores,
   drafts, and registration status, deployed to Vercel.

Each milestone ships as its own PR against `main`, reviewed before merge.
Milestone 1 blocks everything else; milestones 2-4 can build in parallel
once 1 is merged; 5 is independent of 2-4; 6 depends on 4; 7 depends on
2, 4, and 5 having at least minimal data to show.
