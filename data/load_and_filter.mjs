// One-off loader: reads data/opportunities_raw.jsonl (real SAM.gov pull from
// 2026-12-19), upserts into sam_opportunities, then evaluates and stores
// opportunity_filter_results. Mirrors the logic in
// src/lib/sam/normalize.ts, src/lib/sam/ingest.ts (upsertOpportunities),
// src/lib/opportunity-filter.ts and src/lib/opportunity-filter-store.ts so
// results are consistent with the real pipeline, without fighting TS path
// aliases in a plain node script. Run manually: node data/load_and_filter.mjs
import fs from "node:fs";
import readline from "node:readline";
import { Pool } from "@neondatabase/serverless";

const TARGET_NAICS_CODES = [
  "541511",
  "541512",
  "541519",
  "541715",
];
const SMALL_BUSINESS_SET_ASIDE_CODES = [
  "SBA",
  "SBP",
  "8A",
  "8AN",
  "HZC",
  "HZS",
  "SDVOSBC",
  "SDVOSBS",
  "WOSB",
  "WOSBSS",
  "EDWOSB",
  "EDWOSBSS",
  "LAS",
  "IEE",
  "ISBEE",
  "BICiv",
  "VSA",
  "VSS",
];
// Codes Way Of Code LLC can HONESTLY claim today (no socio-economic certs
// held) -- per Jordan's main agent's 2026-12-19 review of PR #3. Used only
// to label "honestly eligible" in the dashboard, not to change what's
// stored as filter_version=2025-10-01 matches (that mirrors src/config as
// merged).
const HONEST_SET_ASIDE_CODES = ["SBA", "SBP"];
const SIMPLIFIED_ACQUISITION_THRESHOLD_USD = 350000;
const MICRO_PURCHASE_THRESHOLD_USD = 15000;
const FILTER_VERSION = "2025-10-01";

function cleanString(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "" || trimmed === "null") return null;
  return value;
}
function parseAwardAmount(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const cleaned = cleanString(value);
  if (cleaned === null) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}
function parsePostedDate(value) {
  const cleaned = cleanString(value);
  if (cleaned === null) return null;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(cleaned);
  return m ? m[1] : null;
}
function parseResponseDeadline(value) {
  const cleaned = cleanString(value);
  if (cleaned === null) return null;
  const ms = Date.parse(cleaned);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}
function parseActive(value) {
  const cleaned = cleanString(value);
  if (cleaned === "Yes") return true;
  if (cleaned === "No") return false;
  return null;
}
function normalizeOpportunity(raw) {
  const noticeId = cleanString(raw.noticeId);
  if (noticeId === null) return null;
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
];

function getSetAsideCode(opp) {
  const code = opp.typeOfSetAside ?? opp.setAsideCode;
  if (typeof code !== "string") return null;
  const trimmed = code.trim();
  return trimmed.length > 0 ? trimmed : null;
}
function getAwardAmount(opp) {
  const amount = opp.award?.amount;
  if (amount == null) return null;
  const parsed = typeof amount === "number" ? amount : Number(amount);
  return Number.isFinite(parsed) ? parsed : null;
}
function getNaicsCodes(opp) {
  const codes = [];
  if (typeof opp.naicsCode === "string") codes.push(opp.naicsCode.trim());
  if (Array.isArray(opp.naicsCodes)) {
    for (const code of opp.naicsCodes) {
      if (typeof code === "string") codes.push(code.trim());
    }
  }
  return codes.filter((c) => c.length > 0);
}
function evaluateOpportunity(opp) {
  const naicsCodes = getNaicsCodes(opp);
  const naicsMatch = naicsCodes.some((code) => TARGET_NAICS_CODES.includes(code));
  const setAsideCode = getSetAsideCode(opp);
  const setAsideMatch = setAsideCode != null && SMALL_BUSINESS_SET_ASIDE_CODES.includes(setAsideCode);
  const honestSetAsideMatch = setAsideCode != null && HONEST_SET_ASIDE_CODES.includes(setAsideCode);
  const amount = getAwardAmount(opp);
  const simplifiedAcquisitionMatch = amount != null && amount <= SIMPLIFIED_ACQUISITION_THRESHOLD_USD;
  const microPurchaseMatch = amount != null && amount <= MICRO_PURCHASE_THRESHOLD_USD;
  const matches = naicsMatch && (setAsideMatch || simplifiedAcquisitionMatch || microPurchaseMatch);
  // Honestly eligible: matches the filter AND (if it matched via set-aside)
  // the set-aside is one WOC can actually claim today. award_amount-based
  // matches are not gated by cert honesty since no claim is being made.
  const honestlyEligible =
    matches && (setAsideMatch ? honestSetAsideMatch : true);
  const reasons = [];
  if (naicsMatch) reasons.push("naics-match");
  if (setAsideMatch) reasons.push("set-aside-match");
  if (simplifiedAcquisitionMatch) reasons.push("simplified-acquisition-threshold-match");
  if (microPurchaseMatch) reasons.push("micro-purchase-threshold-match");
  if (reasons.length === 0) reasons.push("no-match");
  if (matches) {
    reasons.push(honestlyEligible ? "honest-eligible" : "requires-cert-not-held");
  }
  return {
    noticeId: opp.noticeId ?? null,
    matches,
    naicsMatch,
    setAsideMatch,
    simplifiedAcquisitionMatch,
    microPurchaseMatch,
    honestlyEligible,
    reasons,
  };
}

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  const rl = readline.createInterface({
    input: fs.createReadStream("data/opportunities_raw.jsonl"),
    crlfDelay: Infinity,
  });

  const rawOpps = [];
  for await (const line of rl) {
    if (!line.trim()) continue;
    rawOpps.push(JSON.parse(line));
  }
  console.log(`read ${rawOpps.length} raw records`);

  const rows = rawOpps.map(normalizeOpportunity).filter((r) => r !== null);
  const byNoticeId = new Map();
  for (const row of rows) byNoticeId.set(row.notice_id, row);
  const deduped = [...byNoticeId.values()];
  console.log(`normalized+deduped to ${deduped.length} rows`);

  const placeholders = UPSERT_COLUMNS.map((_, i) => `$${i + 1}`).join(", ");
  const updateSet = UPSERT_COLUMNS.filter((c) => c !== "notice_id")
    .map((c) => `${c} = EXCLUDED.${c}`)
    .concat("last_seen_at = now()")
    .join(", ");
  const insertSql = `INSERT INTO sam_opportunities (${UPSERT_COLUMNS.join(", ")})
    VALUES (${placeholders})
    ON CONFLICT (notice_id) DO UPDATE SET ${updateSet}`;

  let upserted = 0;
  for (const row of deduped) {
    const values = UPSERT_COLUMNS.map((c) => (c === "raw" ? JSON.stringify(row[c]) : row[c]));
    await pool.query(insertSql, values);
    upserted++;
    if (upserted % 200 === 0) console.log(`upserted ${upserted}/${deduped.length}`);
  }
  console.log(`upserted ${upserted} opportunities into sam_opportunities`);

  await pool.query(
    `INSERT INTO sam_ingestion_runs (started_at, finished_at, posted_from, posted_to, total_records, fetched, upserted, status, error)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      new Date().toISOString(),
      new Date().toISOString(),
      "2026-12-01",
      "2026-12-19",
      rawOpps.length,
      rows.length,
      upserted,
      "success",
      "Backfilled from data/opportunities_raw.jsonl (real 2026-12-19 SAM.gov pull); see docs for why this ran outside the cron route.",
    ],
  );

  // Evaluate + store filter results for every loaded opportunity.
  let matched = 0;
  for (const raw of rawOpps) {
    if (!raw.noticeId) continue;
    const result = evaluateOpportunity(raw);
    if (result.matches) matched++;
    await pool.query(
      `insert into opportunity_filter_results (
        notice_id, filter_version, matches, naics_match, set_aside_match,
        simplified_acquisition_match, micro_purchase_match, reasons
      ) values ($1,$2,$3,$4,$5,$6,$7,$8)
      on conflict (notice_id, filter_version) do update set
        matches = excluded.matches,
        naics_match = excluded.naics_match,
        set_aside_match = excluded.set_aside_match,
        simplified_acquisition_match = excluded.simplified_acquisition_match,
        micro_purchase_match = excluded.micro_purchase_match,
        reasons = excluded.reasons,
        evaluated_at = now()`,
      [
        result.noticeId,
        FILTER_VERSION,
        result.matches,
        result.naicsMatch,
        result.setAsideMatch,
        result.simplifiedAcquisitionMatch,
        result.microPurchaseMatch,
        JSON.stringify(result.reasons),
      ],
    );
  }
  console.log(`filter_results: ${matched} matches out of ${rawOpps.length} evaluated`);

  await pool.end();
}

main().catch((err) => {
  console.error("FAILED", err);
  process.exit(1);
});
