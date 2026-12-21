// Only true, verifiable facts about Way Of Code LLC belong here. Nothing
// unknown gets invented -- every unknown field stays null/empty and the
// quote-draft pipeline (src/lib/quote-drafts/*) renders it as a literal
// "[JORDAN TO FILL: ...]" placeholder instead.

export type CapabilityEvidence = {
  label: string;
  url: string;
};

export type CompanyProfile = {
  legalName: string;
  status: string;
  pastPerformance: null;
  certifications: string[];
  capabilityEvidence: CapabilityEvidence[];
  pricing: null;
  turnaround: null;
};

export const COMPANY_PROFILE: Readonly<CompanyProfile> = Object.freeze({
  legalName: "Way Of Code LLC",
  status: "new small business",
  pastPerformance: null,
  certifications: [],
  // Jordan fills this in with real repo/skill/portfolio links as they
  // become available. Do not invent URLs here.
  capabilityEvidence: [],
  pricing: null,
  turnaround: null,
});

export const TRUE_STATUS_DISCLAIMER =
  "Way Of Code LLC is a new small business. We have no federal past performance and no CPARS record, and we hold no certifications or socio-economic designations at this time.";
