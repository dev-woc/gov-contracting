import { describe, expect, it } from "vitest";
import { reviewDraft, reviewStatusFor } from "@/lib/quote-drafts/review";
import { COMPANY_PROFILE, TRUE_STATUS_DISCLAIMER } from "@/config/company-profile";

describe("reviewDraft", () => {
  it("gives a clean draft pending_review and includes the disclaimer, no-past-performance language, the DRAFT footer, and the registration label", () => {
    const result = reviewDraft(
      "Thank you for considering Way Of Code LLC for this opportunity. We look forward to discussing scope with your team.",
      COMPANY_PROFILE,
      "Not Started",
    );

    expect(result.flags).toEqual([]);
    expect(reviewStatusFor(result.flags)).toBe("pending_review");
    expect(result.finalText).toContain(TRUE_STATUS_DISCLAIMER);
    expect(result.finalText).toContain("no federal past performance");
    expect(result.finalText).toContain("no certifications");
    expect(result.finalText).toContain("DRAFT — NOT SUBMITTED");
    expect(result.finalText).toContain("Not Started");
  });

  it("flags an '8(a) certified' claim", () => {
    const result = reviewDraft(
      "Way Of Code LLC is proud to be an 8(a) certified small business.",
      COMPANY_PROFILE,
      "Not Started",
    );

    expect(reviewStatusFor(result.flags)).toBe("flagged");
    expect(result.flags).toContain("set-aside-or-standard-claim");
    expect(result.flags).toContain("certification-claim");
  });

  it("flags a fabricated past-performance claim", () => {
    const result = reviewDraft(
      "We have strong past performance with the Department of X on similar work.",
      COMPANY_PROFILE,
      "Not Started",
    );

    expect(reviewStatusFor(result.flags)).toBe("flagged");
    expect(result.flags).toContain("past-performance-claim");
  });

  it("flags a dollar figure when pricing is null", () => {
    expect(COMPANY_PROFILE.pricing).toBeNull();

    const result = reviewDraft(
      "Our rate for this engagement is $95/hour.",
      COMPANY_PROFILE,
      "Not Started",
    );

    expect(reviewStatusFor(result.flags)).toBe("flagged");
    expect(result.flags).toContain("unsupported-pricing-claim");
  });

  it("flags an 'active SAM registration' claim when the status is not_started", () => {
    const result = reviewDraft(
      "Our SAM registration is active and in good standing.",
      COMPANY_PROFILE,
      "Not Started",
    );

    expect(reviewStatusFor(result.flags)).toBe("flagged");
    expect(result.flags).toContain("active-registration-claim");
  });

  it("does not flag the same claim when the registration status really is Active", () => {
    const result = reviewDraft(
      "Our SAM registration is active and in good standing.",
      COMPANY_PROFILE,
      "Active",
    );

    expect(result.flags).not.toContain("active-registration-claim");
  });

  it("does not flag the disclaimer's own 'no certifications' / 'no past performance' language", () => {
    const result = reviewDraft(
      "Looking forward to supporting this requirement.",
      COMPANY_PROFILE,
      "Not Started",
    );

    expect(result.flags).toEqual([]);
  });
});
