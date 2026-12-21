import { describe, expect, it, vi } from "vitest";
import { DRAFT_VERSION, generateQuoteDraft } from "@/lib/quote-drafts/generate";
import { TRUE_STATUS_DISCLAIMER } from "@/config/company-profile";
import { makeOpportunityRow } from "@/lib/fit-scoring/__fixtures__/opportunities";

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

describe("generateQuoteDraft", () => {
  it("produces a pending_review draft end to end for a clean LLM response", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(
        chatCompletion(
          JSON.stringify({ draft: "Thank you for considering Way Of Code LLC." }),
        ),
      ),
    );

    const result = await generateQuoteDraft(
      makeOpportunityRow(),
      JSON.stringify({ llm: "plausible synthetic fit" }),
      {
        llm: { baseUrl: BASE_URL, apiKey: API_KEY, model: MODEL, fetchImpl },
        registrationStatus: "Not Started",
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("expected ok result");
    }

    expect(result.noticeId).toBe("SYNTH-TEST-0000");
    expect(result.model).toBe(MODEL);
    expect(result.draftVersion).toBe(DRAFT_VERSION);
    expect(result.reviewStatus).toBe("pending_review");
    expect(result.reviewFlags).toEqual([]);
    expect(result.draftText).toContain(TRUE_STATUS_DISCLAIMER);
    expect(result.draftText).toContain("DRAFT — NOT SUBMITTED");
  });

  it("produces a flagged draft end to end when the LLM fabricates a claim", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(
        chatCompletion(
          JSON.stringify({
            draft: "We are 8(a) certified and look forward to working with you.",
          }),
        ),
      ),
    );

    const result = await generateQuoteDraft(
      makeOpportunityRow(),
      JSON.stringify({ llm: "plausible synthetic fit" }),
      {
        llm: { baseUrl: BASE_URL, apiKey: API_KEY, model: MODEL, fetchImpl },
        registrationStatus: "Not Started",
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("expected ok result");
    }

    expect(result.reviewStatus).toBe("flagged");
    expect(result.reviewFlags.length).toBeGreaterThan(0);
    expect(result.draftText).toContain(TRUE_STATUS_DISCLAIMER);
  });

  it("propagates an LLM failure without reviewing anything", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("connection refused"));

    const result = await generateQuoteDraft(
      makeOpportunityRow(),
      JSON.stringify({ llm: "plausible synthetic fit" }),
      {
        llm: { baseUrl: BASE_URL, apiKey: API_KEY, model: MODEL, fetchImpl },
        registrationStatus: "Not Started",
      },
    );

    expect(result).toEqual({
      ok: false,
      noticeId: "SYNTH-TEST-0000",
      reason: "network-error",
    });
  });
});
