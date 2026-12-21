import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import OpportunityTable from "@/components/OpportunityTable";
import type { DashboardOpportunity } from "@/lib/dashboard/queries";

function makeOpportunity(overrides: Partial<DashboardOpportunity> = {}): DashboardOpportunity {
  return {
    noticeId: "NOTICE-1",
    title: "Test opportunity title",
    solicitationNumber: "SOL-1",
    naicsCode: "541512",
    setAsideCode: "SBA",
    setAsideDescription: "Small Business Set Aside",
    awardAmount: 125000,
    postedDate: new Date("2026-12-01T00:00:00Z"),
    responseDeadline: new Date("2026-12-20T00:00:00Z"),
    uiLink: "https://sam.gov/opp/NOTICE-1",
    matches: true,
    honestlyEligible: true,
    overallScore: 87,
    deliverabilityScore: 90,
    deadlineScore: 80,
    dollarScore: 70,
    rationale: null,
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

  it("renders eligibility status based on honestlyEligible", () => {
    const { container } = render(
      <OpportunityTable
        opportunities={[
          makeOpportunity({ noticeId: "NOTICE-ELIGIBLE", honestlyEligible: true }),
          makeOpportunity({ noticeId: "NOTICE-INELIGIBLE", honestlyEligible: false }),
        ]}
      />,
    );

    expect(within(container).getByText("Yes")).toBeDefined();
    expect(within(container).getByText("No (cert)")).toBeDefined();
  });

  it("renders without throwing when date fields are a string or undefined", () => {
    const { container } = render(
      <OpportunityTable
        opportunities={[
          makeOpportunity({
            responseDeadline: "2027-01-01T00:00:00Z" as unknown as Date,
            postedDate: undefined as unknown as Date,
          }),
        ]}
      />,
    );

    expect(within(container).getByText("Test opportunity title")).toBeDefined();
  });

  it("sorts by response deadline, soonest first, when that header is clicked", () => {
    const { container } = render(
      <OpportunityTable
        opportunities={[
          makeOpportunity({
            noticeId: "LATER",
            title: "Later deadline",
            responseDeadline: new Date("2027-03-01T00:00:00Z"),
          }),
          makeOpportunity({
            noticeId: "NO-DEADLINE",
            title: "No deadline",
            responseDeadline: null,
          }),
          makeOpportunity({
            noticeId: "SOONEST",
            title: "Soonest deadline",
            responseDeadline: new Date("2027-01-01T00:00:00Z"),
          }),
        ]}
      />,
    );

    const scope = within(container);

    fireEvent.click(scope.getByRole("button", { name: /Response deadline/ }));

    const titleCells = scope.getAllByRole("row").slice(1).map((row) => within(row).getAllByRole("cell")[0].textContent);
    expect(titleCells).toEqual(["Soonest deadline", "Later deadline", "No deadline"]);

    fireEvent.click(scope.getByRole("button", { name: /Response deadline/ }));

    const reversedTitleCells = scope.getAllByRole("row").slice(1).map((row) => within(row).getAllByRole("cell")[0].textContent);
    expect(reversedTitleCells).toEqual(["Later deadline", "Soonest deadline", "No deadline"]);
  });
});
