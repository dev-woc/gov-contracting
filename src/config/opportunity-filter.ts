// NAICS codes this filter targets. See PRD §3.2 / "TBD (Jordan)" -- confirm with
// Jordan before relying on this list for anything beyond draft filtering.
export const TARGET_NAICS_CODES = [
  "541511", // Custom Computer Programming Services
  "541512", // Computer Systems Design Services
  "541519", // Other Computer Related Services
  "541715", // Research and Development in the Physical, Engineering, and Life Sciences
] as const;

// SAM.gov set-aside codes (typeOfSetAside / setAsideCode).
// Source: https://open.gsa.gov/api/get-opportunities-public-api/
//
// Open question for Jordan (not resolved here): LAS is not a small-business
// program, and the socioeconomic codes (8A, HZ*, SDVOSB*, WOSB*, EDWOSB*,
// VSA/VSS, IEE/ISBEE/BICiv) require certifications Way Of Code LLC may not
// hold. This list is the full editable default -- decide eligibility, don't
// encode it here.
export const SMALL_BUSINESS_SET_ASIDE_CODES = [
  "SBA", // Total Small Business Set-Aside, FAR 19.5
  "SBP", // Partial Small Business Set-Aside, FAR 19.5
  "8A", // 8(a) Set-Aside, FAR 19.8
  "8AN", // 8(a) Sole Source
  "HZC", // HUBZone Set-Aside, FAR 19.13
  "HZS", // HUBZone Sole Source
  "SDVOSBC", // Service-Disabled Veteran-Owned Small Business Set-Aside, FAR 19.14
  "SDVOSBS", // Service-Disabled Veteran-Owned Small Business Sole Source
  "WOSB", // Women-Owned Small Business Set-Aside, FAR 19.15
  "WOSBSS", // Women-Owned Small Business Sole Source
  "EDWOSB", // Economically Disadvantaged Women-Owned Small Business Set-Aside
  "EDWOSBSS", // Economically Disadvantaged Women-Owned Small Business Sole Source
  "LAS", // Local Area Set-Aside, FAR 26.2 (not a small-business program)
  "IEE", // Indian Economic Enterprise, Interior
  "ISBEE", // Indian Small Business Economic Enterprise, Interior
  "BICiv", // Buy Indian, HHS/IHS
  "VSA", // Veteran-Owned Small Business Set-Aside, VA
  "VSS", // Veteran-Owned Small Business Sole Source, VA
] as const;

// FAR 2.101 simplified acquisition threshold, raised by FAR Case 2024-001 /
// FAC 2025-06 (Federal Register 2025-08-27), effective for solicitations on
// or after 2025-10-01.
// Source: https://www.acquisition.gov/threshold-changes
export const SIMPLIFIED_ACQUISITION_THRESHOLD_USD = 350_000;

// FAR 2.101 micro-purchase threshold, raised by the same FAC 2025-06 rule,
// effective 2025-10-01.
// Source: https://www.acquisition.gov/threshold-changes
export const MICRO_PURCHASE_THRESHOLD_USD = 15_000;
