import { describe, expect, it } from "vitest";
import { scoreDeadline, scoreDollarRange } from "@/lib/fit-scoring/rules";
import {
  FIXED_NOW,
  daysFromFixedNow,
  makeOpportunityRow,
} from "@/lib/fit-scoring/__fixtures__/opportunities";

describe("scoreDeadline", () => {
  it("returns null with deadline-unknown when the deadline is missing", () => {
    const row = makeOpportunityRow({ response_deadline: null });
    const result = scoreDeadline(row, FIXED_NOW);

    expect(result.score).toBeNull();
    expect(result.reason).toBe("deadline-unknown");
  });

  it("returns 0 when the deadline has already passed", () => {
    const row = makeOpportunityRow({ response_deadline: daysFromFixedNow(-5) });
    const result = scoreDeadline(row, FIXED_NOW);

    expect(result.score).toBe(0);
    expect(result.reason).toBe("deadline-passed");
  });

  it("scores under 3 days away at or below 20", () => {
    const row = makeOpportunityRow({ response_deadline: daysFromFixedNow(2) });
    const result = scoreDeadline(row, FIXED_NOW);

    expect(result.score).not.toBeNull();
    expect(result.score as number).toBeLessThanOrEqual(20);
    expect(result.reason).toBe("deadline-urgent");
  });

  it("scores 3-7 days away at or below 60", () => {
    const row = makeOpportunityRow({ response_deadline: daysFromFixedNow(5) });
    const result = scoreDeadline(row, FIXED_NOW);

    expect(result.score).not.toBeNull();
    expect(result.score as number).toBeLessThanOrEqual(60);
    expect(result.reason).toBe("deadline-soon");
  });

  it("scores 7 or more days away at or above 80", () => {
    const row = makeOpportunityRow({ response_deadline: daysFromFixedNow(20) });
    const result = scoreDeadline(row, FIXED_NOW);

    expect(result.score).not.toBeNull();
    expect(result.score as number).toBeGreaterThanOrEqual(80);
    expect(result.reason).toBe("deadline-comfortable");
  });
});

describe("scoreDollarRange", () => {
  it("returns null with amount-unknown when the amount is missing", () => {
    const row = makeOpportunityRow({ award_amount: null });
    const result = scoreDollarRange(row);

    expect(result.score).toBeNull();
    expect(result.reason).toBe("amount-unknown");
  });

  it("returns 0 for a zero amount", () => {
    const row = makeOpportunityRow({ award_amount: 0 });
    const result = scoreDollarRange(row);

    expect(result.score).toBe(0);
    expect(result.reason).toBe("amount-invalid");
  });

  it("returns 0 for a negative amount", () => {
    const row = makeOpportunityRow({ award_amount: -100 });
    const result = scoreDollarRange(row);

    expect(result.score).toBe(0);
    expect(result.reason).toBe("amount-invalid");
  });

  it("scores up to the micro-purchase threshold at or above 80", () => {
    const row = makeOpportunityRow({ award_amount: 5_000 });
    const result = scoreDollarRange(row);

    expect(result.score).not.toBeNull();
    expect(result.score as number).toBeGreaterThanOrEqual(80);
    expect(result.reason).toBe("amount-micro-purchase");
  });

  it("scores up to the simplified-acquisition threshold between 50 and 79", () => {
    const row = makeOpportunityRow({ award_amount: 200_000 });
    const result = scoreDollarRange(row);

    expect(result.score).not.toBeNull();
    expect(result.score as number).toBeGreaterThanOrEqual(50);
    expect(result.score as number).toBeLessThanOrEqual(79);
    expect(result.reason).toBe("amount-simplified-acquisition");
  });

  it("scores above the simplified-acquisition threshold at or below 10", () => {
    const row = makeOpportunityRow({ award_amount: 500_000 });
    const result = scoreDollarRange(row);

    expect(result.score).not.toBeNull();
    expect(result.score as number).toBeLessThanOrEqual(10);
    expect(result.reason).toBe("amount-above-threshold");
  });
});
