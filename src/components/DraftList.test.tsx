import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import DraftList from "@/components/DraftList";
import type { Draft } from "@/lib/dashboard/queries";

function makeDraft(overrides: Partial<Draft> = {}): Draft {
  return {
    id: 1,
    noticeId: "NOTICE-1",
    title: "Draft title",
    status: "pending_review",
    createdAt: new Date("2026-12-10T12:00:00Z"),
    reviewedAt: null,
    reviewedBy: null,
    ...overrides,
  };
}

describe("DraftList", () => {
  it("renders the not-deployed message when drafts are unavailable", () => {
    render(<DraftList result={{ available: false }} />);
    expect(
      screen.getByText("Draft generator not yet deployed (PRD milestone 6) — no drafts exist."),
    ).toBeDefined();
  });

  it("renders the empty message when there are no drafts", () => {
    render(<DraftList result={{ available: true, drafts: [] }} />);
    expect(screen.getByText("No drafts yet.")).toBeDefined();
  });

  it("splits drafts into pending review and reviewed sections", () => {
    const pending = makeDraft({ id: 1, noticeId: "NOTICE-PENDING", title: "Pending draft" });
    const reviewed = makeDraft({
      id: 2,
      noticeId: "NOTICE-REVIEWED",
      title: "Reviewed draft",
      status: "reviewed",
      reviewedAt: new Date("2026-12-11T00:00:00Z"),
      reviewedBy: "Jordan",
    });

    render(<DraftList result={{ available: true, drafts: [pending, reviewed] }} />);

    expect(screen.getByRole("heading", { name: "Pending review" })).toBeDefined();
    expect(screen.getByRole("heading", { name: "Reviewed" })).toBeDefined();
    expect(screen.getByText(/Pending draft/)).toBeDefined();
    expect(screen.getByText(/Reviewed draft/)).toBeDefined();
  });
});
