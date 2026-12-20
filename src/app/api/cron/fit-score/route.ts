import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import {
  getCronSecret,
  getPoolLlmApiKey,
  getPoolLlmBaseUrl,
  getPoolLlmFitModel,
} from "@/lib/env";
import { runFitScoring } from "@/lib/fit-scoring/run";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const cronSecret = getCronSecret();
  const authorization = request.headers.get("authorization");

  if (!cronSecret || authorization !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await runFitScoring({
      sql: getSql(),
      llmConfig: {
        baseUrl: getPoolLlmBaseUrl(),
        apiKey: getPoolLlmApiKey(),
        model: getPoolLlmFitModel(),
      },
    });

    return NextResponse.json(summary);
  } catch {
    return NextResponse.json({ error: "Fit scoring failed" }, { status: 500 });
  }
}
