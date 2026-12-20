import { describe, expect, it, vi } from "vitest";
import type { NeonQueryFunction } from "@neondatabase/serverless";
import { getDashboardSummary, getMatchedOpportunities } from "@/lib/dashboard/queries";

function createSqlStub(resolvedValues: unknown[][]) {
  let call = 0;
  const fn = vi.fn(() => Promise.resolve(resolvedValues[call++] ?? []));
  return fn as unknown as NeonQueryFunction<false, false>;
}

describe("getDashboardSummary", () => {
  it("counts matched, honestly-eligible and scored opportunities", async () => {
    const sql = createSqlStub([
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
    const sql = createSqlStub([[], [{ total: 0 }], [{ last_finished_at: null }], []]);

    const summary = await getDashboardSummary(sql);

    expect(summary.registration).toBeNull();
    expect(summary.lastIngestionAt).toBeNull();
  });
});

describe("getMatchedOpportunities", () => {
  it("marks set-aside matches as honestly eligible only for SBA/SBP", async () => {
    const sql = createSqlStub([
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
});
