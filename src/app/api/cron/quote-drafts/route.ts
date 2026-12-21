import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import {
  getCronSecret,
  getPoolLlmApiKey,
  getPoolLlmBaseUrl,
  getPoolLlmDraftModel,
  getQuoteDraftMinScore,
} from "@/lib/env";
import { defaultSqlStore } from "@/lib/registration/store";
import { runQuoteDrafting } from "@/lib/quote-drafts/run";

// Not scheduled in vercel.json, same as /api/cron/fit-score -- run manually
// or on-demand until Jordan decides on a cadence.
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const cronSecret = getCronSecret();
  const authorization = request.headers.get("authorization");

  if (!cronSecret || authorization !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await runQuoteDrafting({
      sql: getSql(),
      llmConfig: {
        baseUrl: getPoolLlmBaseUrl(),
        apiKey: getPoolLlmApiKey(),
        model: getPoolLlmDraftModel(),
      },
      registrationStore: defaultSqlStore(),
      minScore: getQuoteDraftMinScore(),
    });

    return NextResponse.json(summary);
  } catch {
    return NextResponse.json({ error: "Quote drafting failed" }, { status: 500 });
  }
}
