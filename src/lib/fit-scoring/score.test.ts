import { afterEach, describe, expect, it, vi } from "vitest";
import { scoreOpportunity } from "@/lib/fit-scoring/score";
import * as poolLlm from "@/lib/fit-scoring/pool-llm";
import {
  FIXED_NOW,
  aboveSimplifiedAcquisitionThreshold,
  goodFitMicroPurchase,
  pastDeadlineOpportunity,
  unknownAmountOpportunity,
} from "@/lib/fit-scoring/__fixtures__/opportunities";

const LLM_CONFIG = {
  baseUrl: "https://pool-llm.example.test",
  apiKey: "test-key",
  model: "test-model-light",
};

function stubLlmSuccess(score: number, rationale = "stubbed rationale") {
  return vi
    .spyOn(poolLlm, "scoreDeliverability")
    .mockResolvedValue({ ok: true, score, rationale });
}

describe("scoreOpportunity", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("scores a good-fit micro-purchase software buy due in 20 days at or above 70", async () => {
    stubLlmSuccess(90);

    const result = await scoreOpportunity(goodFitMicroPurchase, {
      llm: LLM_CONFIG,
      now: FIXED_NOW,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.overallScore).toBeGreaterThanOrEqual(70);
      expect(result.deadlineScore).not.toBeNull();
      expect(result.dollarScore).not.toBeNull();
    }
  });

  it("caps the overall score at 10 when the deadline has passed", async () => {
    stubLlmSuccess(90);

    const result = await scoreOpportunity(pastDeadlineOpportunity, {
      llm: LLM_CONFIG,
      now: FIXED_NOW,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.overallScore).toBeLessThanOrEqual(10);
    }
  });

  it("caps the overall score at 10 when above the simplified-acquisition threshold", async () => {
    stubLlmSuccess(90);

    const result = await scoreOpportunity(aboveSimplifiedAcquisitionThreshold, {
      llm: LLM_CONFIG,
      now: FIXED_NOW,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.overallScore).toBeLessThanOrEqual(10);
    }
  });

  it("still scores an opportunity with an unknown amount, with dollarScore null", async () => {
    stubLlmSuccess(80);

    const result = await scoreOpportunity(unknownAmountOpportunity, {
      llm: LLM_CONFIG,
      now: FIXED_NOW,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.dollarScore).toBeNull();
      expect(result.overallScore).toBeGreaterThanOrEqual(0);
      expect(result.overallScore).toBeLessThanOrEqual(100);
    }
  });

  it("returns ok: false when the LLM call fails, without inventing a score", async () => {
    vi.spyOn(poolLlm, "scoreDeliverability").mockResolvedValue({
      ok: false,
      reason: "network-error",
    });

    const result = await scoreOpportunity(goodFitMicroPurchase, {
      llm: LLM_CONFIG,
      now: FIXED_NOW,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("network-error");
    }
  });
});
