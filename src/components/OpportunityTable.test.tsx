import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import OpportunityTable from "@/components/OpportunityTable";
import type { DashboardOpportunity } from "@/lib/dashboard/queries";

function makeOpportunity(overrides: Partial<DashboardOpportunity> = {}): DashboardOpportunity {
  return {
    noticeId: "NOTICE-1",
    title: "Test opportunity title",
    solicitationNumber: "SOL-1",
    naicsCode: "541512",
    setAsideCode: "SBA",
    awardAmount: 125000,
    postedDate: new Date("2026-12-01T00:00:00Z"),
    responseDeadline: new Date("2026-12-20T00:00:00Z"),
    uiLink: "https://sam.gov/opp/NOTICE-1",
    matches: true,
    overallScore: 87,
    deliverabilityScore: 90,
    deadlineScore: 80,
    dollarScore: 70,
    scoredAt: new Date("2026-12-05T00:00:00Z"),
    ...overrides,
  };
}

describe("OpportunityTable", () => {
  it("renders opportunity title and score details", () => {
    render(
      <OpportunityTable
        opportunities={[
          makeOpportunity(),
          makeOpportunity({
            noticeId: "NOTICE-2",
            title: "Second opportunity",
            uiLink: null,
            overallScore: 42,
            deliverabilityScore: null,
            deadlineScore: 50,
            dollarScore: null,
          }),
        ]}
      />,
    );

    const link = screen.getByRole("link", { name: "Test opportunity title" });
    expect(link.getAttribute("href")).toBe("https://sam.gov/opp/NOTICE-1");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");

    expect(screen.getByText("87")).toBeDefined();
    expect(screen.getByText("D: 90 / L: 80 / $: 70")).toBeDefined();

    expect(screen.getByText("Second opportunity")).toBeDefined();
    expect(screen.queryByRole("link", { name: "Second opportunity" })).toBeNull();
    expect(screen.getByText("L: 50")).toBeDefined();
  });

  it("renders 'Not scored' when overallScore is null", () => {
    render(<OpportunityTable opportunities={[makeOpportunity({ overallScore: null })]} />);
    expect(screen.getByText("Not scored")).toBeDefined();
  });

  it("renders a fallback message when there are no opportunities", () => {
    render(<OpportunityTable opportunities={[]} />);
    expect(screen.getByText("No matching opportunities ingested yet.")).toBeDefined();
  });
});
