import { getSamApiKey, getSamMaxPages } from "@/lib/env";
import { fetchAllOpportunities } from "@/lib/sam/client";
import { normalizeOpportunity, type SamOpportunityRow } from "@/lib/sam/normalize";

export type QueryFn = (text: string, params: unknown[]) => Promise<unknown>;

const UPSERT_COLUMNS = [
  "notice_id",
  "title",
  "solicitation_number",
  "notice_type",
  "base_type",
  "naics_code",
  "set_aside_code",
  "set_aside_description",
  "classification_code",
  "award_amount",
  "posted_date_raw",
  "posted_date",
  "response_deadline_raw",
  "response_deadline",
  "active",
  "ui_link",
  "raw",
] as const satisfies readonly (keyof SamOpportunityRow)[];

function dedupeByNoticeId(rows: SamOpportunityRow[]): SamOpportunityRow[] {
  const byNoticeId = new Map<string, SamOpportunityRow>();

  for (const row of rows) {
    byNoticeId.set(row.notice_id, row);
  }

  return [...byNoticeId.values()];
}

export async function upsertOpportunities(
  query: QueryFn,
  rows: SamOpportunityRow[],
): Promise<number> {
  const deduped = dedupeByNoticeId(rows);

  const placeholders = UPSERT_COLUMNS.map((_, index) => `$${index + 1}`).join(
    ", ",
  );
  const updateSet = UPSERT_COLUMNS.filter((column) => column !== "notice_id")
    .map((column) => `${column} = EXCLUDED.${column}`)
    .concat("last_seen_at = now()")
    .join(", ");

  const sql = `INSERT INTO sam_opportunities (${UPSERT_COLUMNS.join(", ")})
    VALUES (${placeholders})
    ON CONFLICT (notice_id) DO UPDATE SET ${updateSet}`;

  for (const row of deduped) {
    const values = UPSERT_COLUMNS.map((column) =>
      column === "raw" ? JSON.stringify(row[column]) : row[column],
    );

    await query(sql, values);
  }

  return deduped.length;
}

export type RunIngestionParams = {
  env?: Partial<Record<string, string>>;
  now?: Date;
  fetchImpl?: typeof fetch;
  query: QueryFn;
};

export type RunIngestionSummary = {
  fetched: number;
  upserted: number;
  totalRecords: number;
  pages: number;
};

const WINDOW_DAYS = 2;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export async function runIngestion({
  env = process.env,
  now = new Date(),
  fetchImpl,
  query,
}: RunIngestionParams): Promise<RunIngestionSummary> {
  const postedTo = now;
  const postedFrom = new Date(now.getTime() - WINDOW_DAYS * MS_PER_DAY);
  const startedAt = new Date();

  let status = "success";
  let errorMessage: string | null = null;
  let totalRecords = 0;
  let fetched = 0;
  let upserted = 0;
  let pages = 0;

  try {
    const apiKey = getSamApiKey(env);
    const maxPages = getSamMaxPages(env);

    const result = await fetchAllOpportunities({
      apiKey,
      postedFrom,
      postedTo,
      maxPages,
      fetchImpl,
    });

    totalRecords = result.totalRecords;
    pages = result.pages;
    fetched = result.opportunities.length;

    const rows = result.opportunities
      .map(normalizeOpportunity)
      .filter((row): row is SamOpportunityRow => row !== null);

    upserted = await upsertOpportunities(query, rows);
  } catch (err) {
    status = "error";
    errorMessage = err instanceof Error ? err.message : String(err);
    throw err;
  } finally {
    await query(
      `INSERT INTO sam_ingestion_runs
        (started_at, finished_at, posted_from, posted_to, total_records, fetched, upserted, status, error)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        startedAt.toISOString(),
        new Date().toISOString(),
        postedFrom.toISOString().slice(0, 10),
        postedTo.toISOString().slice(0, 10),
        totalRecords,
        fetched,
        upserted,
        status,
        errorMessage,
      ],
    );
  }

  return { fetched, upserted, totalRecords, pages };
}
