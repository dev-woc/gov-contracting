// Endpoint and params: https://open.gsa.gov/api/get-opportunities-public-api/
import type { SamOpportunityRaw } from "@/lib/sam/normalize";

const SAM_OPPORTUNITIES_URL = "https://api.sam.gov/opportunities/v2/search";
const ERROR_BODY_TRUNCATE_LENGTH = 500;
const MAX_LIMIT = 1000;

export type SamSearchResponse = {
  totalRecords: number;
  limit: number;
  offset: number;
  opportunitiesData: SamOpportunityRaw[];
  links?: unknown;
};

export type FetchOpportunitiesPageParams = {
  apiKey: string;
  postedFrom: Date;
  postedTo: Date;
  limit: number;
  offset: number;
  fetchImpl?: typeof fetch;
};

export function formatSamDate(date: Date): string {
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const year = date.getUTCFullYear();

  return `${month}/${day}/${year}`;
}

export async function fetchOpportunitiesPage({
  apiKey,
  postedFrom,
  postedTo,
  limit,
  offset,
  fetchImpl = fetch,
}: FetchOpportunitiesPageParams): Promise<SamSearchResponse> {
  const params = new URLSearchParams({
    api_key: apiKey,
    postedFrom: formatSamDate(postedFrom),
    postedTo: formatSamDate(postedTo),
    limit: String(Math.min(limit, MAX_LIMIT)),
    offset: String(offset),
  });

  const response = await fetchImpl(`${SAM_OPPORTUNITIES_URL}?${params.toString()}`);

  if (response.status === 404) {
    return { totalRecords: 0, limit, offset, opportunitiesData: [] };
  }

  if (response.status !== 200) {
    const body = await response.text().catch(() => "");
    const truncated = body.slice(0, ERROR_BODY_TRUNCATE_LENGTH);

    throw new Error(
      `SAM.gov API request failed with status ${response.status}: ${truncated}`,
    );
  }

  return (await response.json()) as SamSearchResponse;
}

export type FetchAllOpportunitiesParams = {
  apiKey: string;
  postedFrom: Date;
  postedTo: Date;
  maxPages: number;
  pageSize?: number;
  fetchImpl?: typeof fetch;
};

export type FetchAllOpportunitiesResult = {
  totalRecords: number;
  opportunities: SamOpportunityRaw[];
  pages: number;
};

const DEFAULT_PAGE_SIZE = 1000;

export async function fetchAllOpportunities({
  apiKey,
  postedFrom,
  postedTo,
  maxPages,
  pageSize = DEFAULT_PAGE_SIZE,
  fetchImpl = fetch,
}: FetchAllOpportunitiesParams): Promise<FetchAllOpportunitiesResult> {
  const opportunities: SamOpportunityRaw[] = [];
  let offset = 0;
  let totalRecords = 0;
  let pages = 0;

  for (let page = 0; page < maxPages; page += 1) {
    const result = await fetchOpportunitiesPage({
      apiKey,
      postedFrom,
      postedTo,
      limit: pageSize,
      offset,
      fetchImpl,
    });

    totalRecords = result.totalRecords;
    opportunities.push(...result.opportunitiesData);
    pages += 1;
    offset += result.opportunitiesData.length;

    if (
      result.opportunitiesData.length === 0 ||
      opportunities.length >= totalRecords
    ) {
      break;
    }
  }

  return { totalRecords, opportunities, pages };
}
