import type { NeonQueryFunction } from "@neondatabase/serverless";
import type { FilterResult } from "@/lib/opportunity-filter";

export const FILTER_VERSION = "2025-10-01";

// Caller supplies the Neon `sql` tagged-template function (e.g. from
// src/lib/db.ts). This module does no I/O of its own and never connects to
// a database -- that keeps it testable with a stub `sql`.
export async function saveFilterResults(
  sql: NeonQueryFunction<false, false>,
  results: readonly FilterResult[],
  filterVersion: string = FILTER_VERSION,
): Promise<void> {
  for (const result of results) {
    if (result.noticeId == null) {
      continue;
    }

    await sql`
      insert into opportunity_filter_results (
        notice_id,
        filter_version,
        matches,
        naics_match,
        set_aside_match,
        simplified_acquisition_match,
        micro_purchase_match,
        reasons
      ) values (
        ${result.noticeId},
        ${filterVersion},
        ${result.matches},
        ${result.naicsMatch},
        ${result.setAsideMatch},
        ${result.simplifiedAcquisitionMatch},
        ${result.microPurchaseMatch},
        ${JSON.stringify(result.reasons)}
      )
      on conflict (notice_id, filter_version) do update set
        matches = excluded.matches,
        naics_match = excluded.naics_match,
        set_aside_match = excluded.set_aside_match,
        simplified_acquisition_match = excluded.simplified_acquisition_match,
        micro_purchase_match = excluded.micro_purchase_match,
        reasons = excluded.reasons,
        evaluated_at = now()
    `;
  }
}
