import { describe, expect, it, vi } from "vitest";
import type { NeonQueryFunction } from "@neondatabase/serverless";
import { saveQuoteDrafts, selectTopScoredWithoutDraft } from "@/lib/quote-drafts/store";
import type { GenerateQuoteDraftResult } from "@/lib/quote-drafts/generate";

function createSqlStub(resolvedValue: unknown = []) {
  const fn = vi.fn().mockResolvedValue(resolvedValue);
  return fn as unknown as NeonQueryFunction<false, false>;
}

const SUCCESSFUL_RESULT: GenerateQuoteDraftResult = {
  ok: true,
  noticeId: "SYNTH-TEST-STORE-1",
  model: "test-model-light",
  draftVersion: "draft-v1",
  draftText: "disclaimer + draft + footer",
  reviewStatus: "pending_review",
  reviewFlags: [],
};

const FAILED_RESULT: GenerateQuoteDraftResult = {
  ok: false,
  noticeId: "SYNTH-TEST-STORE-2",
  reason: "network-error",
};

describe("saveQuoteDrafts", () => {
  it("inserts once per successful result and skips failed ones", async () => {
    const sql = createSqlStub();

    await saveQuoteDrafts(sql, [SUCCESSFUL_RESULT, FAILED_RESULT]);

    expect(sql).toHaveBeenCalledTimes(1);
  });

  it("does nothing when there are no successful results", async () => {
    const sql = createSqlStub();

    await saveQuoteDrafts(sql, [FAILED_RESULT]);

    expect(sql).not.toHaveBeenCalled();
  });

  it("uses an insert with on conflict ... do nothing, never an update", async () => {
    const sql = createSqlStub();

    await saveQuoteDrafts(sql, [SUCCESSFUL_RESULT]);

    const callArgs = (sql as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    const sqlText = (callArgs[0] as string[]).join(" ").toLowerCase();

    expect(sqlText).toContain("insert into opportunity_quote_drafts");
    expect(sqlText).toContain("on conflict");
    expect(sqlText).toContain("do nothing");
    expect(sqlText).not.toContain("do update");
  });
});

describe("selectTopScoredWithoutDraft", () => {
  it("queries with the given score threshold, scoring version, draft version, and limit", async () => {
    const sql = createSqlStub([]);

    await selectTopScoredWithoutDraft(sql, {
      minScore: 70,
      limit: 5,
      scoringVersion: "2026-12-19",
      draftVersion: "draft-v1",
    });

    expect(sql).toHaveBeenCalledTimes(1);
    const callArgs = (sql as unknown as ReturnType<typeof vi.fn>).mock.calls[0];

    expect(callArgs).toContain(70);
    expect(callArgs).toContain(5);
    expect(callArgs).toContain("2026-12-19");
    expect(callArgs).toContain("draft-v1");
  });

  it("returns the rows the stub sql resolves with", async () => {
    const fakeRow = { notice_id: "SYNTH-TEST-STORE-3" };
    const sql = createSqlStub([fakeRow]);

    const rows = await selectTopScoredWithoutDraft(sql, {
      minScore: 70,
      limit: 5,
      scoringVersion: "2026-12-19",
      draftVersion: "draft-v1",
    });

    expect(rows).toEqual([fakeRow]);
  });
});
