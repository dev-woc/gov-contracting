import { describe, expect, it } from "vitest";
import {
  DEFAULT_OPPORTUNITY_FILTER_CONFIG,
  evaluateOpportunity,
  filterOpportunities,
} from "@/lib/opportunity-filter";
import {
  dollarThresholdMatchOnly,
  missingAward,
  naicsAndMicroPurchase,
  naicsAndSetAside,
  naicsAndSimplifiedAcquisitionBoundary,
  naicsMatchOnly,
  nonMatching,
  nullAward,
  overSimplifiedAcquisitionThreshold,
  setAsideCodeFallback,
  setAsideMatchOnly,
} from "@/lib/__fixtures__/sam-opportunities";

describe("evaluateOpportunity", () => {
  it("NAICS match only: target NAICS, no set-aside, award over $350k", () => {
    const result = evaluateOpportunity(naicsMatchOnly);

    expect(result.matches).toBe(false);
    expect(result.naicsMatch).toBe(true);
    expect(result.setAsideMatch).toBe(false);
    expect(result.simplifiedAcquisitionMatch).toBe(false);
    expect(result.microPurchaseMatch).toBe(false);
  });

  it("set-aside match only: typeOfSetAside SBA, non-target NAICS", () => {
    const result = evaluateOpportunity(setAsideMatchOnly);

    expect(result.matches).toBe(false);
    expect(result.naicsMatch).toBe(false);
    expect(result.setAsideMatch).toBe(true);
    expect(result.simplifiedAcquisitionMatch).toBe(false);
    expect(result.microPurchaseMatch).toBe(false);
  });

  it("dollar-threshold match only: non-target NAICS, no set-aside, amount under both thresholds", () => {
    const result = evaluateOpportunity(dollarThresholdMatchOnly);

    expect(result.matches).toBe(false);
    expect(result.naicsMatch).toBe(false);
    expect(result.setAsideMatch).toBe(false);
    expect(result.simplifiedAcquisitionMatch).toBe(true);
    expect(result.microPurchaseMatch).toBe(true);
  });

  it("non-matching: nothing matches", () => {
    const result = evaluateOpportunity(nonMatching);

    expect(result.matches).toBe(false);
    expect(result.naicsMatch).toBe(false);
    expect(result.setAsideMatch).toBe(false);
    expect(result.simplifiedAcquisitionMatch).toBe(false);
    expect(result.microPurchaseMatch).toBe(false);
  });

  it("matches on target NAICS plus a small-business set-aside", () => {
    const result = evaluateOpportunity(naicsAndSetAside);

    expect(result.matches).toBe(true);
    expect(result.naicsMatch).toBe(true);
    expect(result.setAsideMatch).toBe(true);
  });

  it("matches on target NAICS plus an amount at the simplified acquisition boundary", () => {
    const result = evaluateOpportunity(naicsAndSimplifiedAcquisitionBoundary);

    expect(result.matches).toBe(true);
    expect(result.naicsMatch).toBe(true);
    expect(result.simplifiedAcquisitionMatch).toBe(true);
  });

  it("matches on target NAICS plus a micro-purchase amount", () => {
    const result = evaluateOpportunity(naicsAndMicroPurchase);

    expect(result.matches).toBe(true);
    expect(result.naicsMatch).toBe(true);
    expect(result.microPurchaseMatch).toBe(true);
    expect(result.simplifiedAcquisitionMatch).toBe(true);
  });

  it("treats an amount just over the simplified acquisition threshold as not matching on dollar threshold", () => {
    const result = evaluateOpportunity(overSimplifiedAcquisitionThreshold);

    expect(result.simplifiedAcquisitionMatch).toBe(false);
    expect(result.microPurchaseMatch).toBe(false);
    expect(result.matches).toBe(false);
  });

  it("treats a missing award as no threshold match", () => {
    const result = evaluateOpportunity(missingAward);

    expect(result.simplifiedAcquisitionMatch).toBe(false);
    expect(result.microPurchaseMatch).toBe(false);
  });

  it("treats a null award as no threshold match", () => {
    const result = evaluateOpportunity(nullAward);

    expect(result.simplifiedAcquisitionMatch).toBe(false);
    expect(result.microPurchaseMatch).toBe(false);
  });

  it("falls back to setAsideCode when typeOfSetAside is absent", () => {
    const result = evaluateOpportunity(setAsideCodeFallback);

    expect(result.setAsideMatch).toBe(true);
    expect(result.matches).toBe(true);
  });

  it("applies a custom NAICS config instead of the defaults", () => {
    const customConfig = {
      ...DEFAULT_OPPORTUNITY_FILTER_CONFIG,
      targetNaicsCodes: ["236220"],
    };

    const resultUnderCustomConfig = evaluateOpportunity(
      dollarThresholdMatchOnly,
      customConfig,
    );
    expect(resultUnderCustomConfig.naicsMatch).toBe(true);
    expect(resultUnderCustomConfig.matches).toBe(true);

    const resultUnderDefaultConfig = evaluateOpportunity(
      dollarThresholdMatchOnly,
    );
    expect(resultUnderDefaultConfig.naicsMatch).toBe(false);
  });
});

describe("filterOpportunities", () => {
  it("returns only the opportunities that match", () => {
    const results = filterOpportunities([
      naicsMatchOnly,
      setAsideMatchOnly,
      dollarThresholdMatchOnly,
      nonMatching,
      naicsAndSetAside,
    ]);

    expect(results).toHaveLength(1);
    expect(results[0].noticeId).toBe(naicsAndSetAside.noticeId);
  });

  it("does not mutate the input array", () => {
    const input = [naicsAndSetAside, nonMatching];
    const snapshot = JSON.stringify(input);

    filterOpportunities(input);

    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
