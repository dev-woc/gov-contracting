import {
  TRUE_STATUS_DISCLAIMER,
  type CompanyProfile,
} from "@/config/company-profile";

// Deterministic, no-LLM pass over a drafted quote. Scans only the raw LLM
// output (never the disclaimer/footer this module adds), so the
// disclaimer's own "no certifications" / "no past performance" language
// can never trip its own blocklist.
const FABRICATION_PATTERNS: readonly { flag: string; pattern: RegExp }[] = [
  { flag: "past-performance-claim", pattern: /past performance (on|with|includ)/i },
  { flag: "successful-delivery-claim", pattern: /successfully (delivered|completed)/i },
  { flag: "prior-contract-claim", pattern: /our (previous|prior) (contract|client)/i },
  { flag: "cpars-claim", pattern: /CPARS rating/i },
  { flag: "certification-claim", pattern: /certified|certification/i },
  {
    flag: "set-aside-or-standard-claim",
    pattern: /8\(a\)|HUBZone|SDVOSB|WOSB|EDWOSB|ISO \d+|CMMI|FedRAMP/i,
  },
  { flag: "security-clearance-claim", pattern: /security clearance/i },
];

const ACTIVE_REGISTRATION_PATTERN =
  /SAM(?:\.gov)? registration is active|active in SAM/i;

const DOLLAR_FIGURE_PATTERN = /\$\d/;

const DRAFT_FOOTER =
  "DRAFT — NOT SUBMITTED. Requires Jordan's review; this system never sends quotes.";

export type ReviewStatus = "pending_review" | "flagged";

export type ReviewDraftResult = {
  ok: boolean;
  flags: string[];
  finalText: string;
};

export function reviewDraft(
  text: string,
  profile: CompanyProfile,
  registrationStatus: string,
): ReviewDraftResult {
  const flags: string[] = [];

  for (const { flag, pattern } of FABRICATION_PATTERNS) {
    if (pattern.test(text)) {
      flags.push(flag);
    }
  }

  if (
    registrationStatus !== "Active" &&
    ACTIVE_REGISTRATION_PATTERN.test(text)
  ) {
    flags.push("active-registration-claim");
  }

  if (profile.pricing === null && DOLLAR_FIGURE_PATTERN.test(text)) {
    flags.push("unsupported-pricing-claim");
  }

  const header = [
    TRUE_STATUS_DISCLAIMER,
    `Current SAM.gov registration status: ${registrationStatus}.`,
  ].join("\n");

  const finalText = [header, "", text.trim(), "", DRAFT_FOOTER].join("\n");

  return {
    ok: flags.length === 0,
    flags,
    finalText,
  };
}

export function reviewStatusFor(flags: readonly string[]): ReviewStatus {
  return flags.length > 0 ? "flagged" : "pending_review";
}
