import {
  MICRO_PURCHASE_THRESHOLD_USD,
  SIMPLIFIED_ACQUISITION_THRESHOLD_USD,
  SMALL_BUSINESS_SET_ASIDE_CODES,
  TARGET_NAICS_CODES,
} from "@/config/opportunity-filter";

// Subset of the documented SAM.gov Get Opportunities response fields.
// Source: https://open.gsa.gov/api/get-opportunities-public-api/
export type SamOpportunity = {
  noticeId?: string | null;
  title?: string | null;
  naicsCode?: string | null;
  naicsCodes?: string[] | null;
  typeOfSetAside?: string | null;
  typeOfSetAsideDescription?: string | null;
  setAsideCode?: string | null;
  setAside?: string | null;
  award?: {
    number?: string | null;
    amount?: number | string | null;
    date?: string | null;
    awardee?: unknown;
  } | null;
  active?: string | null;
  type?: string | null;
  postedDate?: string | null;
  responseDeadLine?: string | null;
};

export type OpportunityFilterConfig = {
  targetNaicsCodes: readonly string[];
  smallBusinessSetAsideCodes: readonly string[];
  simplifiedAcquisitionThresholdUsd: number;
  microPurchaseThresholdUsd: number;
};

export const DEFAULT_OPPORTUNITY_FILTER_CONFIG: OpportunityFilterConfig = {
  targetNaicsCodes: TARGET_NAICS_CODES,
  smallBusinessSetAsideCodes: SMALL_BUSINESS_SET_ASIDE_CODES,
  simplifiedAcquisitionThresholdUsd: SIMPLIFIED_ACQUISITION_THRESHOLD_USD,
  microPurchaseThresholdUsd: MICRO_PURCHASE_THRESHOLD_USD,
};

export type FilterResult = {
  noticeId: string | null;
  matches: boolean;
  naicsMatch: boolean;
  setAsideMatch: boolean;
  simplifiedAcquisitionMatch: boolean;
  microPurchaseMatch: boolean;
  reasons: string[];
};

function getSetAsideCode(opp: SamOpportunity): string | null {
  const code = opp.typeOfSetAside ?? opp.setAsideCode;
  if (typeof code !== "string") {
    return null;
  }
  const trimmed = code.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getAwardAmount(opp: SamOpportunity): number | null {
  const amount = opp.award?.amount;

  if (amount == null) {
    return null;
  }

  const parsed = typeof amount === "number" ? amount : Number(amount);

  return Number.isFinite(parsed) ? parsed : null;
}

function getNaicsCodes(opp: SamOpportunity): string[] {
  const codes: string[] = [];

  if (typeof opp.naicsCode === "string") {
    codes.push(opp.naicsCode.trim());
  }

  if (Array.isArray(opp.naicsCodes)) {
    for (const code of opp.naicsCodes) {
      if (typeof code === "string") {
        codes.push(code.trim());
      }
    }
  }

  return codes.filter((code) => code.length > 0);
}

export function evaluateOpportunity(
  opp: SamOpportunity,
  config: OpportunityFilterConfig = DEFAULT_OPPORTUNITY_FILTER_CONFIG,
): FilterResult {
  const naicsCodes = getNaicsCodes(opp);
  const naicsMatch = naicsCodes.some((code) =>
    config.targetNaicsCodes.includes(code),
  );

  const setAsideCode = getSetAsideCode(opp);
  const setAsideMatch =
    setAsideCode != null &&
    config.smallBusinessSetAsideCodes.includes(setAsideCode);

  const amount = getAwardAmount(opp);
  const simplifiedAcquisitionMatch =
    amount != null && amount <= config.simplifiedAcquisitionThresholdUsd;
  const microPurchaseMatch =
    amount != null && amount <= config.microPurchaseThresholdUsd;

  const matches =
    naicsMatch && (setAsideMatch || simplifiedAcquisitionMatch || microPurchaseMatch);

  const reasons: string[] = [];
  if (naicsMatch) {
    reasons.push("naics-match");
  }
  if (setAsideMatch) {
    reasons.push("set-aside-match");
  }
  if (simplifiedAcquisitionMatch) {
    reasons.push("simplified-acquisition-threshold-match");
  }
  if (microPurchaseMatch) {
    reasons.push("micro-purchase-threshold-match");
  }
  if (reasons.length === 0) {
    reasons.push("no-match");
  }

  return {
    noticeId: opp.noticeId ?? null,
    matches,
    naicsMatch,
    setAsideMatch,
    simplifiedAcquisitionMatch,
    microPurchaseMatch,
    reasons,
  };
}

export function filterOpportunities(
  opps: readonly SamOpportunity[],
  config: OpportunityFilterConfig = DEFAULT_OPPORTUNITY_FILTER_CONFIG,
): FilterResult[] {
  return opps
    .map((opp) => evaluateOpportunity(opp, config))
    .filter((result) => result.matches);
}
