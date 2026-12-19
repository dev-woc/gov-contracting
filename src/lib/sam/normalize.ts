// Field documentation: https://open.gsa.gov/api/get-opportunities-public-api/

export type SamAward = {
  number?: string | number | null;
  amount?: string | number | null;
  date?: string | null;
  awardee?: unknown;
};

export type SamOpportunityRaw = {
  noticeId?: string | null;
  title?: string | null;
  solicitationNumber?: string | null;
  fullParentPathName?: string | null;
  postedDate?: string | null;
  type?: string | null;
  baseType?: string | null;
  archiveType?: string | null;
  archiveDate?: string | null;
  typeOfSetAside?: string | null;
  typeOfSetAsideDescription?: string | null;
  responseDeadLine?: string | null;
  naicsCode?: string | null;
  classificationCode?: string | null;
  active?: string | null;
  award?: SamAward | null;
  pointOfContact?: unknown[] | null;
  description?: string | null;
  officeAddress?: unknown;
  placeOfPerformance?: unknown;
  uiLink?: string | null;
  links?: unknown;
  resourceLinks?: unknown[] | null;
};

export type SamOpportunityRow = {
  notice_id: string;
  title: string | null;
  solicitation_number: string | null;
  notice_type: string | null;
  base_type: string | null;
  naics_code: string | null;
  set_aside_code: string | null;
  set_aside_description: string | null;
  classification_code: string | null;
  award_amount: number | null;
  posted_date_raw: string | null;
  posted_date: string | null;
  response_deadline_raw: string | null;
  response_deadline: string | null;
  active: boolean | null;
  ui_link: string | null;
  raw: SamOpportunityRaw;
};

const POSTED_DATE_RE = /^(\d{4}-\d{2}-\d{2})/;

export function cleanString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  if (trimmed === "" || trimmed === "null") {
    return null;
  }

  return value;
}

export function parseAwardAmount(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  const cleaned = cleanString(value);

  if (cleaned === null) {
    return null;
  }

  const parsed = Number(cleaned);

  return Number.isFinite(parsed) ? parsed : null;
}

export function parsePostedDate(value: unknown): string | null {
  const cleaned = cleanString(value);

  if (cleaned === null) {
    return null;
  }

  const match = POSTED_DATE_RE.exec(cleaned);

  return match ? match[1] : null;
}

export function parseResponseDeadline(value: unknown): string | null {
  const cleaned = cleanString(value);

  if (cleaned === null) {
    return null;
  }

  const ms = Date.parse(cleaned);

  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

export function parseActive(value: unknown): boolean | null {
  const cleaned = cleanString(value);

  if (cleaned === "Yes") {
    return true;
  }

  if (cleaned === "No") {
    return false;
  }

  return null;
}

export function normalizeOpportunity(
  raw: SamOpportunityRaw,
): SamOpportunityRow | null {
  const noticeId = cleanString(raw.noticeId);

  if (noticeId === null) {
    return null;
  }

  return {
    notice_id: noticeId,
    title: cleanString(raw.title),
    solicitation_number: cleanString(raw.solicitationNumber),
    notice_type: cleanString(raw.type),
    base_type: cleanString(raw.baseType),
    naics_code: cleanString(raw.naicsCode),
    set_aside_code: cleanString(raw.typeOfSetAside),
    set_aside_description: cleanString(raw.typeOfSetAsideDescription),
    classification_code: cleanString(raw.classificationCode),
    award_amount: parseAwardAmount(raw.award?.amount),
    posted_date_raw: cleanString(raw.postedDate),
    posted_date: parsePostedDate(raw.postedDate),
    response_deadline_raw: cleanString(raw.responseDeadLine),
    response_deadline: parseResponseDeadline(raw.responseDeadLine),
    active: parseActive(raw.active),
    ui_link: cleanString(raw.uiLink),
    raw,
  };
}
