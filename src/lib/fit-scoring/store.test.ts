import { describe, expect, it, vi } from "vitest";
import type { NeonQueryFunction } from "@neondatabase/serverless";
import { saveFitScores, selectUnscoredMatches } from "@/lib/fit-scoring/store";
import type { ScoreOpportunityResult } from "@/lib/fit-scoring/score";

function createSqlStub(resolvedValue: unknown = []) {
  const fn = vi.fn().mockResolvedValue(resolvedValue);
  return fn as unknown as NeonQueryFunction<false, false>;
}

const SUCCESSFUL_RESULT: ScoreOpportunityResult = {
  ok: true,
  noticeId: "SYNTH-TEST-STORE-1",
  scoringVersion: "2026-12-19",
  model: "test-model-light",
  deliverabilityScore: 70,
  deadlineScore: 85,
  dollarScore: 90,
  overallScore: 78,
  rationale: JSON.stringify({ llm: "ok", deadlineReason: "deadline-comfortable" }),
};

const FAILED_RESULT: ScoreOpportunityResult = {
  ok: false,
  noticeId: "SYNTH-TEST-STORE-2",
  reason: "network-error",
};

describe("saveFitScores", () => {
  it("upserts once per successful result and skips failed ones", async () => {
    const sql = createSqlStub();

    await saveFitScores(sql, [SUCCESSFUL_RESULT, FAILED_RESULT]);

    expect(sql).toHaveBeenCalledTimes(1);
  });

  it("does nothing when there are no successful results", async () => {
    const sql = createSqlStub();

    await saveFitScores(sql, [FAILED_RESULT]);

    expect(sql).not.toHaveBeenCalled();
  });
});

describe("selectUnscoredMatches", () => {
  it("queries with the given scoring version and limit", async () => {
    const sql = createSqlStub([]);

    await selectUnscoredMatches(sql, "2026-12-19", 5);

    expect(sql).toHaveBeenCalledTimes(1);
    const callArgs = (sql as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(callArgs).toContain("2026-12-19");
    expect(callArgs).toContain(5);
  });

  it("scopes the query to the given filter version", async () => {
    const sql = createSqlStub([]);

    await selectUnscoredMatches(sql, "2026-12-19", 5, "2025-10-01");

    expect(sql).toHaveBeenCalledTimes(1);
    const callArgs = (sql as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(callArgs).toContain("2025-10-01");
  });

  it("returns the rows the stub sql resolves with", async () => {
    const fakeRow = { notice_id: "SYNTH-TEST-STORE-3" };
    const sql = createSqlStub([fakeRow]);

    const rows = await selectUnscoredMatches(sql, "2026-12-19", 20);

    expect(rows).toEqual([fakeRow]);
  });
});
