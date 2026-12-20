import type { NeonQueryFunction } from "@neondatabase/serverless";
import { FILTER_VERSION } from "@/lib/opportunity-filter-store";
import { SCORING_VERSION } from "@/lib/fit-scoring/rules";
import { defaultSqlStore } from "@/lib/registration/store";
import { STATUS_LABELS, type RegistrationStatus, type StatusEvent } from "@/lib/registration/status";

// Caller supplies the Neon `sql` tagged-template function (e.g. from
// src/lib/db.ts). This module does no I/O of its own and never connects to
// a database -- that keeps it testable with a stub `sql`, mirroring
// src/lib/opportunity-filter-store.ts and src/lib/fit-scoring/store.ts.

// Set-aside codes Way Of Code LLC can honestly claim today -- no
// socio-economic certifications held, only the generic small-business
// set-asides. See docs/PRD.md and the 2026-12-19 filter review notes on
// WAY-251 (PR #3) for why this is narrower than SMALL_BUSINESS_SET_ASIDE_CODES.
export const HONEST_SET_ASIDE_CODES = ["SBA", "SBP"] as const;

export type MatchedOpportunity = {
  noticeId: string;
  title: string | null;
  naicsCode: string | null;
  setAsideCode: string | null;
  setAsideDescription: string | null;
  awardAmount: number | null;
  responseDeadline: string | null;
  uiLink: string | null;
  matches: boolean;
  honestlyEligible: boolean;
  overallScore: number | null;
  deliverabilityScore: number | null;
  rationale: unknown;
};

export type LatestRegistration = {
  status: RegistrationStatus;
  statusLabel: string;
  changedAt: string;
  note: string;
};

export type DashboardSummary = {
  totalOpportunities: number;
  totalMatched: number;
  totalHonestlyEligible: number;
  totalScored: number;
  lastIngestionAt: string | null;
  registration: LatestRegistration | null;
};

export async function getDashboardSummary(
  sql: NeonQueryFunction<false, false>,
): Promise<DashboardSummary> {
  const [matchedRows, totalRow, ingestion, registration] = await Promise.all([
    sql`
      select so.set_aside_code, ofr.set_aside_match, fs.notice_id as scored_notice_id
      from sam_opportunities so
      join opportunity_filter_results ofr
        on ofr.notice_id = so.notice_id and ofr.filter_version = ${FILTER_VERSION}
      left join opportunity_fit_scores fs on fs.notice_id = so.notice_id
      where ofr.matches = true
    `,
    sql`select count(*) as total from sam_opportunities`,
    sql`select max(finished_at) as last_finished_at from sam_ingestion_runs where status = 'success'`,
    sql`
      select status, changed_at, note
      from sam_registration_status_events
      order by changed_at desc, id desc
      limit 1
    `,
  ]);

  const matched = matchedRows as Record<string, unknown>[];
  const honestSet = new Set<string>(HONEST_SET_ASIDE_CODES);
  const totalHonestlyEligible = matched.filter((row) => {
    const setAsideMatch = Boolean(row.set_aside_match);
    if (!setAsideMatch) return true;
    const code = row.set_aside_code as string | null;
    return code != null && honestSet.has(code);
  }).length;
  const totalScored = new Set(
    matched.filter((row) => row.scored_notice_id != null).map((row) => row.scored_notice_id),
  ).size;

  const reg = registration[0] as Record<string, unknown> | undefined;

  return {
    totalOpportunities: Number((totalRow[0] as Record<string, unknown>)?.total ?? 0),
    totalMatched: matched.length,
    totalHonestlyEligible,
    totalScored,
    lastIngestionAt: (ingestion[0] as Record<string, unknown>)?.last_finished_at
      ? String((ingestion[0] as Record<string, unknown>).last_finished_at)
      : null,
    registration: reg
      ? {
          status: reg.status as RegistrationStatus,
          statusLabel: STATUS_LABELS[reg.status as RegistrationStatus] ?? String(reg.status),
          changedAt: String(reg.changed_at),
          note: String(reg.note ?? ""),
        }
      : null,
  };
}

export async function getMatchedOpportunities(
  sql: NeonQueryFunction<false, false>,
  limit = 200,
): Promise<MatchedOpportunity[]> {
  const rows = await sql`
    select
      so.notice_id,
      so.title,
      so.naics_code,
      so.set_aside_code,
      so.set_aside_description,
      so.award_amount,
      so.response_deadline,
      so.ui_link,
      ofr.matches,
      ofr.set_aside_match,
      fs.overall_score,
      fs.deliverability_score,
      fs.rationale
    from sam_opportunities so
    join opportunity_filter_results ofr
      on ofr.notice_id = so.notice_id and ofr.filter_version = ${FILTER_VERSION}
    left join opportunity_fit_scores fs
      on fs.notice_id = so.notice_id
    where ofr.matches = true
      and (so.response_deadline is null or so.response_deadline >= now())
    order by fs.overall_score desc nulls last, so.response_deadline asc nulls last
    limit ${limit}
  `;

  return (rows as Record<string, unknown>[]).map((row) => {
    const setAsideMatch = Boolean(row.set_aside_match);
    const setAsideCode = row.set_aside_code as string | null;
    const honestlyEligible = setAsideMatch
      ? setAsideCode != null &&
        (HONEST_SET_ASIDE_CODES as readonly string[]).includes(setAsideCode)
      : true;

    return {
      noticeId: String(row.notice_id),
      title: row.title as string | null,
      naicsCode: row.naics_code as string | null,
      setAsideCode,
      setAsideDescription: row.set_aside_description as string | null,
      awardAmount: row.award_amount != null ? Number(row.award_amount) : null,
      responseDeadline: row.response_deadline ? String(row.response_deadline) : null,
      uiLink: row.ui_link as string | null,
      matches: Boolean(row.matches),
      honestlyEligible,
      overallScore: row.overall_score != null ? Number(row.overall_score) : null,
      deliverabilityScore:
        row.deliverability_score != null ? Number(row.deliverability_score) : null,
      rationale: row.rationale ?? null,
    };
  });
}

export type DashboardOpportunity = {
  noticeId: string;
  title: string | null;
  solicitationNumber: string | null;
  naicsCode: string | null;
  setAsideCode: string | null;
  awardAmount: number | null;
  postedDate: Date | null;
  responseDeadline: Date | null;
  uiLink: string | null;
  matches: boolean | null;
  overallScore: number | null;
  deliverabilityScore: number | null;
  deadlineScore: number | null;
  dollarScore: number | null;
  scoredAt: Date | null;
};

type SqlRow = Record<string, unknown>;

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
}

function toDate(value: unknown): Date | null {
  if (value === null || value === undefined) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value as string);

  return Number.isNaN(date.getTime()) ? null : date;
}

function toStringOrNull(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function mapOpportunityRow(row: SqlRow): DashboardOpportunity {
  return {
    noticeId: String(row.notice_id),
    title: toStringOrNull(row.title),
    solicitationNumber: toStringOrNull(row.solicitation_number),
    naicsCode: toStringOrNull(row.naics_code),
    setAsideCode: toStringOrNull(row.set_aside_code),
    awardAmount: toNumber(row.award_amount),
    postedDate: toDate(row.posted_date),
    responseDeadline: toDate(row.response_deadline),
    uiLink: toStringOrNull(row.ui_link),
    matches: row.matches === null || row.matches === undefined ? null : Boolean(row.matches),
    overallScore: toNumber(row.overall_score),
    deliverabilityScore: toNumber(row.deliverability_score),
    deadlineScore: toNumber(row.deadline_score),
    dollarScore: toNumber(row.dollar_score),
    scoredAt: toDate(row.scored_at),
  };
}

export type ListScoredOpportunitiesOptions = {
  filterVersion?: string;
  scoringVersion?: string;
  limit?: number;
  includeUnmatched?: boolean;
};

export async function listScoredOpportunities(
  sql: NeonQueryFunction<false, false>,
  options: ListScoredOpportunitiesOptions = {},
): Promise<DashboardOpportunity[]> {
  const {
    filterVersion = FILTER_VERSION,
    scoringVersion = SCORING_VERSION,
    limit = 100,
    includeUnmatched = false,
  } = options;

  const rows = includeUnmatched
    ? await sql`
        select
          so.notice_id,
          so.title,
          so.solicitation_number,
          so.naics_code,
          so.set_aside_code,
          so.award_amount,
          so.posted_date,
          so.response_deadline,
          so.ui_link,
          ofr.matches,
          ofs.overall_score,
          ofs.deliverability_score,
          ofs.deadline_score,
          ofs.dollar_score,
          ofs.scored_at
        from sam_opportunities so
        left join opportunity_filter_results ofr
          on ofr.notice_id = so.notice_id and ofr.filter_version = ${filterVersion}
        left join opportunity_fit_scores ofs
          on ofs.notice_id = so.notice_id and ofs.scoring_version = ${scoringVersion}
        order by ofs.overall_score desc nulls last, so.response_deadline nulls last
        limit ${limit}
      `
    : await sql`
        select
          so.notice_id,
          so.title,
          so.solicitation_number,
          so.naics_code,
          so.set_aside_code,
          so.award_amount,
          so.posted_date,
          so.response_deadline,
          so.ui_link,
          ofr.matches,
          ofs.overall_score,
          ofs.deliverability_score,
          ofs.deadline_score,
          ofs.dollar_score,
          ofs.scored_at
        from sam_opportunities so
        left join opportunity_filter_results ofr
          on ofr.notice_id = so.notice_id and ofr.filter_version = ${filterVersion}
        left join opportunity_fit_scores ofs
          on ofs.notice_id = so.notice_id and ofs.scoring_version = ${scoringVersion}
        where ofr.matches = true
        order by ofs.overall_score desc nulls last, so.response_deadline nulls last
        limit ${limit}
      `;

  return (rows as unknown as SqlRow[]).map(mapOpportunityRow);
}

export type Draft = {
  id: number;
  noticeId: string;
  title: string | null;
  status: "pending_review" | "reviewed";
  createdAt: Date;
  reviewedAt: Date | null;
  reviewedBy: string | null;
};

export type DraftsResult =
  | { available: true; drafts: Draft[] }
  | { available: false };

function isUndefinedTableError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "42P01"
  );
}

function mapDraftRow(row: SqlRow): Draft {
  return {
    id: Number(row.id),
    noticeId: String(row.notice_id),
    title: toStringOrNull(row.title),
    status: row.status as Draft["status"],
    createdAt: toDate(row.created_at) as Date,
    reviewedAt: toDate(row.reviewed_at),
    reviewedBy: toStringOrNull(row.reviewed_by),
  };
}

export async function listDrafts(
  sql: NeonQueryFunction<false, false>,
): Promise<DraftsResult> {
  try {
    const rows = await sql`
      select
        od.id,
        od.notice_id,
        so.title,
        od.status,
        od.created_at,
        od.reviewed_at,
        od.reviewed_by
      from opportunity_drafts od
      left join sam_opportunities so on so.notice_id = od.notice_id
      order by od.created_at desc
    `;

    return {
      available: true,
      drafts: (rows as unknown as SqlRow[]).map(mapDraftRow),
    };
  } catch (error) {
    if (isUndefinedTableError(error)) {
      return { available: false };
    }

    throw error;
  }
}

export type RegistrationSummary = {
  current: StatusEvent | null;
  history: StatusEvent[];
};

export async function getRegistrationSummary(): Promise<RegistrationSummary> {
  const store = defaultSqlStore();

  const [current, history] = await Promise.all([
    store.getCurrent(),
    store.listHistory({ limit: 10 }),
  ]);

  return { current, history };
}
