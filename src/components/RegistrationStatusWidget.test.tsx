import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import RegistrationStatusWidget from "@/components/RegistrationStatusWidget";
import { REGISTRATION_STATUSES, STATUS_LABELS, type StatusEvent } from "@/lib/registration/status";

function makeStatus(overrides: Partial<StatusEvent> = {}): StatusEvent {
  return {
    id: 1,
    status: "not_started",
    changedBy: "Jordan",
    note: "",
    changedAt: new Date("2026-12-17T00:00:00Z"),
    ...overrides,
  };
}

describe("RegistrationStatusWidget", () => {
  it.each(REGISTRATION_STATUSES)("renders the label for status %s", (status) => {
    render(<RegistrationStatusWidget status={makeStatus({ status })} />);
    expect(screen.getByText(STATUS_LABELS[status])).toBeDefined();
  });

  it("renders changedBy, changedAt, and note", () => {
    const { container } = render(
      <RegistrationStatusWidget
        status={makeStatus({ changedBy: "Alex", note: "Submitted CAGE paperwork" })}
      />,
    );

    expect(container.textContent).toContain("Alex");
    expect(container.textContent).toContain("Submitted CAGE paperwork");
  });

  it("omits the note line when note is an empty string", () => {
    const { container } = render(<RegistrationStatusWidget status={makeStatus({ note: "" })} />);
    expect(container.textContent).not.toContain("Note:");
  });

  it("renders a fallback message when status is null", () => {
    render(<RegistrationStatusWidget status={null} />);
    expect(screen.getByText("No registration status recorded.")).toBeDefined();
  });
});
