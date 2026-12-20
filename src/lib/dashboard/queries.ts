import type { NeonQueryFunction } from "@neondatabase/serverless";
import { FILTER_VERSION } from "@/lib/opportunity-filter-store";
import { STATUS_LABELS, type RegistrationStatus } from "@/lib/registration/status";

// Set-aside codes Way Of Code LLC can honestly claim today -- no
// socio-economic certifications held, only the generic small-business
// set-asides. See docs/PRD.md and the 2026-12-19 filter review notes on
// WAY-251 (PR #3) for why this is narrower than SMALL_BUSINESS_SET_ASIDE_CODES.
export const HONEST_SET_ASIDE_CODES = ["SBA", "SBP"] as const;

export type DashboardOpportunity = {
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

export type RegistrationSummary = {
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
  registration: RegistrationSummary | null;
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
): Promise<DashboardOpportunity[]> {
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
