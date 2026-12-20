// SYNTHETIC TEST FIXTURE: every notice ID, title, and description below is
// invented for src/lib/fit-scoring tests only. None represents a real
// opportunity, and none is presented as a past contract that was won or
// completed -- Way Of Code LLC has no past performance history.
import type { SamOpportunityRow } from "@/lib/sam/normalize";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Fixed reference "now" so deadline-relative fixtures are deterministic.
export const FIXED_NOW = new Date("2026-01-01T00:00:00.000Z");

export function daysFromFixedNow(days: number): string {
  return new Date(FIXED_NOW.getTime() + days * MS_PER_DAY).toISOString();
}

export function makeOpportunityRow(
  overrides: Partial<SamOpportunityRow> = {},
): SamOpportunityRow {
  return {
    notice_id: "SYNTH-TEST-0000",
    title: "Synthetic test opportunity (fit-scoring fixture)",
    solicitation_number: null,
    notice_type: "Solicitation",
    base_type: null,
    naics_code: "541511",
    set_aside_code: "SBA",
    set_aside_description: null,
    classification_code: null,
    award_amount: 10_000,
    posted_date_raw: null,
    posted_date: null,
    response_deadline_raw: null,
    response_deadline: daysFromFixedNow(20),
    active: true,
    ui_link: null,
    raw: {
      description:
        "Synthetic test fixture: small custom software task with no real-world counterpart.",
    },
    ...overrides,
  };
}

// Good-fit micro-purchase software buy, due in 20 days.
export const goodFitMicroPurchase: SamOpportunityRow = makeOpportunityRow({
  notice_id: "SYNTH-TEST-GOOD-FIT",
  title: "Synthetic test: small custom scripting micro-purchase",
  award_amount: 5_000,
  response_deadline: daysFromFixedNow(20),
});

// Deadline already passed.
export const pastDeadlineOpportunity: SamOpportunityRow = makeOpportunityRow({
  notice_id: "SYNTH-TEST-PAST-DEADLINE",
  title: "Synthetic test: opportunity with an already-passed deadline",
  award_amount: 10_000,
  response_deadline: daysFromFixedNow(-5),
});

// Above the simplified-acquisition threshold ($350k).
export const aboveSimplifiedAcquisitionThreshold: SamOpportunityRow =
  makeOpportunityRow({
    notice_id: "SYNTH-TEST-ABOVE-THRESHOLD",
    title: "Synthetic test: opportunity above the simplified-acquisition threshold",
    award_amount: 500_000,
    response_deadline: daysFromFixedNow(20),
  });

// No award amount present in the source record.
export const unknownAmountOpportunity: SamOpportunityRow = makeOpportunityRow({
  notice_id: "SYNTH-TEST-UNKNOWN-AMOUNT",
  title: "Synthetic test: opportunity with no award amount field",
  award_amount: null,
  response_deadline: daysFromFixedNow(20),
});

// No response deadline present (missing/unparseable).
export const unknownDeadlineOpportunity: SamOpportunityRow = makeOpportunityRow({
  notice_id: "SYNTH-TEST-UNKNOWN-DEADLINE",
  title: "Synthetic test: opportunity with no response deadline",
  award_amount: 5_000,
  response_deadline: null,
});
