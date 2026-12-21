// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { NeonQueryFunction } from "@neondatabase/serverless";
import type { StatusEvent } from "@/lib/registration/status";

const getCurrentMock = vi.fn();
const listHistoryMock = vi.fn();

vi.mock("@/lib/registration/store", () => ({
  defaultSqlStore: () => ({
    getCurrent: getCurrentMock,
    listHistory: listHistoryMock,
  }),
}));

const {
  getDashboardSummary,
  getMatchedOpportunities,
  getRegistrationSummary,
  listDrafts,
} = await import("@/lib/dashboard/queries");
const { FILTER_VERSION } = await import("@/lib/opportunity-filter-store");
const { SCORING_VERSION } = await import("@/lib/fit-scoring/rules");

function createSequentialSqlStub(resolvedValues: unknown[][]) {
  let call = 0;
  const fn = vi.fn(() => Promise.resolve(resolvedValues[call++] ?? []));
  return fn as unknown as NeonQueryFunction<false, false>;
}

function createSqlStub(resolvedValue: unknown = []) {
  const fn = vi.fn().mockResolvedValue(resolvedValue);
  return fn as unknown as NeonQueryFunction<false, false>;
}

function flattenCallArgs(sql: NeonQueryFunction<false, false>): unknown[] {
  const call = (sql as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
  const [strings, ...values] = call;
  return [...(strings as string[]), ...values];
}

describe("getDashboardSummary", () => {
  it("counts matched, honestly-eligible and scored opportunities", async () => {
    const sql = createSequentialSqlStub([
      // matchedRows
      [
        { set_aside_code: "SBA", set_aside_match: true, scored_notice_id: "A" },
        { set_aside_code: "8A", set_aside_match: true, scored_notice_id: null },
        { set_aside_code: null, set_aside_match: false, scored_notice_id: "C" },
      ],
      // totalRow
      [{ total: 1467 }],
      // ingestion
      [{ last_finished_at: "2026-12-19T05:15:16.817Z" }],
      // registration
      [{ status: "not_started", changed_at: "2026-12-17T00:00:00Z", note: "Seed" }],
    ]);

    const summary = await getDashboardSummary(sql);

    expect(summary.totalOpportunities).toBe(1467);
    expect(summary.totalMatched).toBe(3);
    // SBA (honest) + dollar-threshold match with no set-aside (honest by default) = 2
    expect(summary.totalHonestlyEligible).toBe(2);
    expect(summary.totalScored).toBe(2);
    expect(summary.registration?.status).toBe("not_started");
  });

  it("returns null registration when no status events exist", async () => {
    const sql = createSequentialSqlStub([[], [{ total: 0 }], [{ last_finished_at: null }], []]);

    const summary = await getDashboardSummary(sql);

    expect(summary.registration).toBeNull();
    expect(summary.lastIngestionAt).toBeNull();
  });

  it("filters the fit-scores join by SCORING_VERSION so multiple versions can't inflate counts", async () => {
    const sql = createSequentialSqlStub([[], [{ total: 0 }], [{ last_finished_at: null }], []]);

    await getDashboardSummary(sql);

    const args = flattenCallArgs(sql);
    expect(args).toContain(SCORING_VERSION);
  });
});

describe("getMatchedOpportunities", () => {
  it("marks set-aside matches as honestly eligible only for SBA/SBP", async () => {
    const sql = createSequentialSqlStub([
      [
        {
          notice_id: "HONEST-1",
          title: "Honest match",
          naics_code: "541511",
          set_aside_code: "SBA",
          set_aside_description: "Small Business Set Aside",
          award_amount: null,
          response_deadline: null,
          ui_link: null,
          matches: true,
          set_aside_match: true,
          overall_score: null,
          deliverability_score: null,
          rationale: null,
        },
        {
          notice_id: "DISHONEST-1",
          title: "Requires cert not held",
          naics_code: "541511",
          set_aside_code: "8A",
          set_aside_description: "8(a) Set-Aside",
          award_amount: null,
          response_deadline: null,
          ui_link: null,
          matches: true,
          set_aside_match: true,
          overall_score: null,
          deliverability_score: null,
          rationale: null,
        },
      ],
    ]);

    const rows = await getMatchedOpportunities(sql);

    expect(rows.find((r) => r.noticeId === "HONEST-1")?.honestlyEligible).toBe(true);
    expect(rows.find((r) => r.noticeId === "DISHONEST-1")?.honestlyEligible).toBe(false);
  });

  it("maps a full row, including the merged fields, to a typed DashboardOpportunity", async () => {
    const fakeRow = {
      notice_id: "SYNTH-NOTICE-1",
      title: "Synthetic Opportunity",
      solicitation_number: "SOL-1",
      naics_code: "541511",
      set_aside_code: "SBA",
      set_aside_description: "Small Business Set Aside",
      award_amount: "12345.67",
      posted_date: "2026-12-01",
      response_deadline: "2026-12-20T00:00:00.000Z",
      ui_link: "https://sam.gov/opp/1",
      matches: true,
      set_aside_match: true,
      overall_score: "82",
      deliverability_score: "90",
      deadline_score: "70",
      dollar_score: "95",
      rationale: { notes: "fits" },
      scored_at: "2026-12-10T00:00:00.000Z",
    };
    const sql = createSqlStub([fakeRow]);

    const rows = await getMatchedOpportunities(sql);

    expect(rows).toEqual([
      {
        noticeId: "SYNTH-NOTICE-1",
        title: "Synthetic Opportunity",
        solicitationNumber: "SOL-1",
        naicsCode: "541511",
        setAsideCode: "SBA",
        setAsideDescription: "Small Business Set Aside",
        awardAmount: 12345.67,
        postedDate: new Date("2026-12-01"),
        responseDeadline: new Date("2026-12-20T00:00:00.000Z"),
        uiLink: "https://sam.gov/opp/1",
        matches: true,
        honestlyEligible: true,
        overallScore: 82,
        deliverabilityScore: 90,
        deadlineScore: 70,
        dollarScore: 95,
        rationale: { notes: "fits" },
        scoredAt: new Date("2026-12-10T00:00:00.000Z"),
      },
    ]);
  });

  it("maps null sub-scores, amounts and rationale to null", async () => {
    const fakeRow = {
      notice_id: "SYNTH-NOTICE-2",
      title: null,
      solicitation_number: null,
      naics_code: null,
      set_aside_code: null,
      set_aside_description: null,
      award_amount: null,
      posted_date: null,
      response_deadline: null,
      ui_link: null,
      matches: null,
      set_aside_match: null,
      overall_score: null,
      deliverability_score: null,
      deadline_score: null,
      dollar_score: null,
      rationale: null,
      scored_at: null,
    };
    const sql = createSqlStub([fakeRow]);

    const [row] = await getMatchedOpportunities(sql);

    expect(row.title).toBeNull();
    expect(row.setAsideDescription).toBeNull();
    expect(row.awardAmount).toBeNull();
    expect(row.postedDate).toBeNull();
    expect(row.overallScore).toBeNull();
    expect(row.matches).toBeNull();
    expect(row.rationale).toBeNull();
    // set_aside_match is falsy, so default-eligible per the honest-eligibility rule.
    expect(row.honestlyEligible).toBe(true);
  });

  it("filters to matches, excludes expired deadlines, joins on scoring_version and orders by score", async () => {
    const sql = createSqlStub([]);

    await getMatchedOpportunities(sql);

    const args = flattenCallArgs(sql).join(" ");
    expect(args).toContain("ofr.matches = true");
    expect(args).toContain("response_deadline >= now()");
    expect(args).toContain("scoring_version");
    expect(args).toContain("overall_score desc nulls last");
  });

  it("passes the default filter version, scoring version and limit as query parameters", async () => {
    const sql = createSqlStub([]);

    await getMatchedOpportunities(sql);

    const args = flattenCallArgs(sql);
    expect(args).toContain(FILTER_VERSION);
    expect(args).toContain(SCORING_VERSION);
    expect(args).toContain(200);
  });

  it("passes explicit filter version, scoring version and limit as query parameters", async () => {
    const sql = createSqlStub([]);

    await getMatchedOpportunities(sql, {
      filterVersion: "2099-01-01",
      scoringVersion: "2099-01-02",
      limit: 7,
    });

    const args = flattenCallArgs(sql);
    expect(args).toContain("2099-01-01");
    expect(args).toContain("2099-01-02");
    expect(args).toContain(7);
  });

  it("passes includeExpired as a query parameter when set", async () => {
    const sql = createSqlStub([]);

    await getMatchedOpportunities(sql, { includeExpired: true });

    const args = flattenCallArgs(sql);
    expect(args).toContain(true);
  });
});

describe("listDrafts", () => {
  it("returns available: true with mapped drafts when the table exists", async () => {
    const fakeRow = {
      id: "1",
      notice_id: "SYNTH-NOTICE-3",
      title: "Draft title",
      status: "pending_review",
      created_at: "2026-12-10T00:00:00.000Z",
      reviewed_at: null,
      reviewed_by: null,
    };
    const sql = createSqlStub([fakeRow]);

    const result = await listDrafts(sql);

    expect(result).toEqual({
      available: true,
      drafts: [
        {
          id: 1,
          noticeId: "SYNTH-NOTICE-3",
          title: "Draft title",
          status: "pending_review",
          createdAt: new Date("2026-12-10T00:00:00.000Z"),
          reviewedAt: null,
          reviewedBy: null,
        },
      ],
    });
  });

  it("returns available: false when the table does not exist (42P01)", async () => {
    const sql = vi.fn().mockRejectedValue(
      Object.assign(new Error("relation \"opportunity_drafts\" does not exist"), {
        code: "42P01",
      }),
    ) as unknown as NeonQueryFunction<false, false>;

    const result = await listDrafts(sql);

    expect(result).toEqual({ available: false });
  });

  it("rethrows any other error", async () => {
    const sql = vi.fn().mockRejectedValue(
      Object.assign(new Error("connection refused"), { code: "ECONNREFUSED" }),
    ) as unknown as NeonQueryFunction<false, false>;

    await expect(listDrafts(sql)).rejects.toThrow("connection refused");
  });
});

describe("getRegistrationSummary", () => {
  it("wraps defaultSqlStore, limiting history to 10", async () => {
    const current: StatusEvent = {
      id: 1,
      status: "active",
      changedBy: "Jordan",
      note: "",
      changedAt: new Date("2026-12-01T00:00:00.000Z"),
    };
    getCurrentMock.mockResolvedValueOnce(current);
    listHistoryMock.mockResolvedValueOnce([current]);

    const summary = await getRegistrationSummary();

    expect(summary).toEqual({ current, history: [current] });
    expect(listHistoryMock).toHaveBeenCalledWith({ limit: 10 });
  });

  it("returns a null current status when there is no history", async () => {
    getCurrentMock.mockResolvedValueOnce(null);
    listHistoryMock.mockResolvedValueOnce([]);

    const summary = await getRegistrationSummary();

    expect(summary).toEqual({ current: null, history: [] });
  });
});
