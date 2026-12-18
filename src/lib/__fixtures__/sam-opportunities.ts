// SYNTHETIC TEST FIXTURE DATA -- none of the opportunities below are real.
// Notice IDs, titles, NAICS codes, and amounts are made up for testing
// src/lib/opportunity-filter.ts and do not describe any actual SAM.gov
// solicitation, agency, contact, or company.
import type { SamOpportunity } from "@/lib/opportunity-filter";

export const naicsMatchOnly: SamOpportunity = {
  noticeId: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  title: "SYNTHETIC TEST FIXTURE – Custom Software Development Support",
  naicsCode: "541511",
  type: "Solicitation",
  active: "Yes",
  postedDate: "2026-01-05",
  responseDeadLine: "2026-02-05",
  award: {
    amount: "800620",
  },
};

export const setAsideMatchOnly: SamOpportunity = {
  noticeId: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  title: "SYNTHETIC TEST FIXTURE – Construction Set-Aside Notice",
  naicsCode: "236220",
  typeOfSetAside: "SBA",
  typeOfSetAsideDescription: "Total Small Business Set-Aside",
  type: "Solicitation",
  active: "Yes",
  award: null,
};

export const dollarThresholdMatchOnly: SamOpportunity = {
  noticeId: "ccccccccccccccccccccccccccccccc1",
  title: "SYNTHETIC TEST FIXTURE – Non-Target NAICS Small Buy",
  naicsCode: "236220",
  type: "Solicitation",
  active: "Yes",
  award: {
    amount: "12000",
  },
};

export const nonMatching: SamOpportunity = {
  noticeId: "ddddddddddddddddddddddddddddddd1",
  title: "SYNTHETIC TEST FIXTURE – Non-Target Everything",
  naicsCode: "236220",
  type: "Solicitation",
  active: "Yes",
  award: {
    amount: "900000",
  },
};

export const naicsAndSetAside: SamOpportunity = {
  noticeId: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
  title: "SYNTHETIC TEST FIXTURE – NAICS Plus Set-Aside",
  naicsCode: "541512",
  typeOfSetAside: "SBA",
  type: "Solicitation",
  active: "Yes",
  award: {
    amount: "800620",
  },
};

export const naicsAndSimplifiedAcquisitionBoundary: SamOpportunity = {
  noticeId: "fffffffffffffffffffffffffffffff0",
  title: "SYNTHETIC TEST FIXTURE – NAICS Plus Boundary Amount",
  naicsCode: "541519",
  award: {
    amount: "350000.00",
  },
};

export const naicsAndMicroPurchase: SamOpportunity = {
  noticeId: "1111111111111111111111111111111a",
  title: "SYNTHETIC TEST FIXTURE – NAICS Plus Micro Purchase Amount",
  naicsCode: "541715",
  award: {
    amount: "14999",
  },
};

export const overSimplifiedAcquisitionThreshold: SamOpportunity = {
  noticeId: "2222222222222222222222222222222b",
  title: "SYNTHETIC TEST FIXTURE – NAICS Plus Just Over Threshold",
  naicsCode: "541511",
  award: {
    amount: "350001",
  },
};

export const missingAward: SamOpportunity = {
  noticeId: "3333333333333333333333333333333c",
  title: "SYNTHETIC TEST FIXTURE – NAICS With No Award Field",
  naicsCode: "541511",
};

export const nullAward: SamOpportunity = {
  noticeId: "4444444444444444444444444444444d",
  title: "SYNTHETIC TEST FIXTURE – NAICS With Null Award",
  naicsCode: "541511",
  award: null,
};

export const setAsideCodeFallback: SamOpportunity = {
  noticeId: "5555555555555555555555555555555e",
  title: "SYNTHETIC TEST FIXTURE – Set-Aside Code Fallback Field",
  naicsCode: "541511",
  setAsideCode: "WOSB",
};
