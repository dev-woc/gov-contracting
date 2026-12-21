import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/lib/db", () => ({
  getSql: vi.fn(() => (() => Promise.resolve([])) as unknown),
}));

vi.mock("@/lib/dashboard/queries", () => ({
  getDashboardSummary: vi.fn(() =>
    Promise.resolve({
      totalOpportunities: 1467,
      totalMatched: 127,
      totalHonestlyEligible: 103,
      totalScored: 0,
      lastIngestionAt: "2026-12-19T05:15:16.817Z",
      registration: {
        status: "not_started",
        statusLabel: "Not Started",
        changedAt: "2026-12-17T00:00:00Z",
        note: "Seed: Not Started as of 2026-12-17 (reported by Jordan)",
      },
    }),
  ),
  getMatchedOpportunities: vi.fn(() =>
    Promise.resolve([
      {
        noticeId: "SYNTH-TEST-1",
        title: "Synthetic test opportunity",
        naicsCode: "541511",
        setAsideCode: "SBA",
        setAsideDescription: "Small Business Set Aside - Total",
        awardAmount: null,
        responseDeadline: "2027-01-01T00:00:00Z",
        uiLink: "https://sam.gov/workspace/contract/opp/SYNTH-TEST-1/view",
        matches: true,
        honestlyEligible: true,
        overallScore: null,
        deliverabilityScore: null,
        rationale: null,
      },
    ]),
  ),
}));

describe("Home", () => {
  it("renders the gov-contracting heading and summary stats", async () => {
    const Home = (await import("@/app/page")).default;
    const ui = await Home();
    render(ui);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("gov-contracting");
    expect(screen.getByText("1467")).toBeTruthy();
    expect(screen.getByText("127")).toBeTruthy();
    expect(screen.getByText("103")).toBeTruthy();
    expect(screen.getByText("Synthetic test opportunity")).toBeTruthy();
  });
});
