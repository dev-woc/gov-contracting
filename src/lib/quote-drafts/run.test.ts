import { describe, expect, it, vi } from "vitest";
import type { NeonQueryFunction } from "@neondatabase/serverless";
import { runQuoteDrafting } from "@/lib/quote-drafts/run";
import { createMemoryStore } from "@/lib/registration/store";

const BASE_URL = "https://pool-llm.example.test";
const API_KEY = "test-key";
const MODEL = "test-model-light";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function chatCompletion(content: string): unknown {
  return { choices: [{ message: { content } }] };
}

function makeCandidateRow(noticeId: string) {
  return {
    notice_id: noticeId,
    title: `Synthetic test opportunity ${noticeId}`,
    solicitation_number: null,
    notice_type: "Solicitation",
    base_type: null,
    naics_code: "541511",
    set_aside_code: "SBA",
    set_aside_description: null,
    classification_code: null,
    award_amount: 10_000,
    posted_date_raw: null,
    posted_date: null,
    response_deadline_raw: null,
    response_deadline: null,
    active: true,
    ui_link: null,
    raw: { description: "Synthetic test fixture for run.test.ts." },
    fit_rationale: JSON.stringify({ llm: "plausible synthetic fit" }),
    scoring_version: "2026-12-19",
    overall_score: 80,
  };
}

describe("runQuoteDrafting", () => {
  it("summarizes selected, drafted, flagged, and failed counts", async () => {
    const candidates = [
      makeCandidateRow("SYNTH-RUN-CLEAN"),
      makeCandidateRow("SYNTH-RUN-FLAGGED"),
      makeCandidateRow("SYNTH-RUN-FAILED"),
    ];

    const sql = vi.fn().mockResolvedValue(candidates) as unknown as NeonQueryFunction<
      false,
      false
    >;

    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(chatCompletion(JSON.stringify({ draft: "Clean draft text." }))),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          chatCompletion(
            JSON.stringify({ draft: "We are 8(a) certified for this work." }),
          ),
        ),
      )
      .mockRejectedValueOnce(new Error("connection refused"));

    const summary = await runQuoteDrafting({
      sql,
      llmConfig: { baseUrl: BASE_URL, apiKey: API_KEY, model: MODEL, fetchImpl },
      registrationStore: createMemoryStore(),
    });

    expect(summary).toEqual({ selected: 3, drafted: 1, flagged: 1, failed: 1 });
  });
});
