#!/usr/bin/env node
// Run by hand: SAM_GOV_API_KEY=... node scripts/record-sam-fixture.mjs
// Makes one real call to the SAM.gov opportunities API and writes the
// response body to src/lib/sam/__fixtures__/, redacting the API key
// wherever it appears in the body.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SAM_OPPORTUNITIES_URL = "https://api.sam.gov/opportunities/v2/search";
const WINDOW_DAYS = 2;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function formatSamDate(date) {
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const year = date.getUTCFullYear();

  return `${month}/${day}/${year}`;
}

function redactKey(value, apiKey) {
  if (typeof value === "string") {
    return value.split(apiKey).join("REDACTED");
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactKey(item, apiKey));
  }

  if (value && typeof value === "object") {
    const result = {};

    for (const [key, val] of Object.entries(value)) {
      result[key] = redactKey(val, apiKey);
    }

    return result;
  }

  return value;
}

async function main() {
  const apiKey = process.env.SAM_GOV_API_KEY;

  if (!apiKey) {
    console.error("Missing required environment variable: SAM_GOV_API_KEY");
    process.exitCode = 1;
    return;
  }

  const now = new Date();
  const postedFrom = new Date(now.getTime() - WINDOW_DAYS * MS_PER_DAY);

  const params = new URLSearchParams({
    api_key: apiKey,
    postedFrom: formatSamDate(postedFrom),
    postedTo: formatSamDate(now),
    limit: "25",
    offset: "0",
  });

  const response = await fetch(`${SAM_OPPORTUNITIES_URL}?${params.toString()}`);

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error(
      `SAM.gov API request failed with status ${response.status}: ${body.slice(0, 500)}`,
    );
    process.exitCode = 1;
    return;
  }

  const body = await response.json();
  const redacted = redactKey(body, apiKey);

  const here = path.dirname(fileURLToPath(import.meta.url));
  const fixturesDir = path.join(here, "..", "src", "lib", "sam", "__fixtures__");
  await mkdir(fixturesDir, { recursive: true });

  const dateStamp = now.toISOString().slice(0, 10);
  const outputPath = path.join(fixturesDir, `opportunities-${dateStamp}.json`);

  await writeFile(outputPath, JSON.stringify(redacted, null, 2));
  console.log(`Wrote fixture to ${outputPath}`);
}

main().catch((err) => {
  console.error("Failed to record SAM.gov fixture:", err.message);
  process.exitCode = 1;
});
