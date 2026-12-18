import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  cleanString,
  normalizeOpportunity,
  type SamOpportunityRaw,
  type SamOpportunityRow,
} from "@/lib/sam/normalize";
import { upsertOpportunities, type QueryFn } from "@/lib/sam/ingest";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(here, "__fixtures__");

function listFixtureFiles(): string[] {
  try {
    return readdirSync(fixturesDir).filter((file) => file.endsWith(".json"));
  } catch {
    return [];
  }
}

const fixtureFiles = listFixtureFiles();
const noFixtures = fixtureFiles.length === 0;

describe.skipIf(noFixtures)(
  noFixtures
    ? "SAM.gov fixture ingestion (skipped: no fixture recorded — run `SAM_GOV_API_KEY=... node scripts/record-sam-fixture.mjs`)"
    : "SAM.gov fixture ingestion",
  () => {
    for (const file of fixtureFiles) {
      describe(file, () => {
        const body = JSON.parse(
          readFileSync(path.join(fixturesDir, file), "utf-8"),
        ) as { opportunitiesData: SamOpportunityRaw[] };

        it("keeps noticeId, title, naicsCode and typeOfSetAside exactly", () => {
          for (const record of body.opportunitiesData) {
            const normalized = normalizeOpportunity(record);
            const expectedNoticeId = cleanString(record.noticeId);

            if (expectedNoticeId === null) {
              expect(normalized).toBeNull();
              continue;
            }

            expect(normalized?.notice_id).toBe(expectedNoticeId);
            expect(normalized?.title).toBe(cleanString(record.title));
            expect(normalized?.naics_code).toBe(cleanString(record.naicsCode));
            expect(normalized?.set_aside_code).toBe(
              cleanString(record.typeOfSetAside),
            );
          }
        });

        it("upserting twice yields one row per unique notice id", async () => {
          const rows = body.opportunitiesData
            .map(normalizeOpportunity)
            .filter((row): row is SamOpportunityRow => row !== null);

          const uniqueIds = new Set(rows.map((row) => row.notice_id));

          const store = new Map<string, unknown[]>();
          const query: QueryFn = async (_text, params) => {
            const noticeId = params[0] as string;
            store.set(noticeId, params);
            return [];
          };

          await upsertOpportunities(query, rows);
          expect(store.size).toBe(uniqueIds.size);

          await upsertOpportunities(query, rows);
          expect(store.size).toBe(uniqueIds.size);
        });
      });
    }
  },
);
