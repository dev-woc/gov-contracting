import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { getCronSecret } from "@/lib/env";
import { runIngestion } from "@/lib/sam/ingest";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const cronSecret = getCronSecret();
  const authorization = request.headers.get("authorization");

  if (!cronSecret || authorization !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await runIngestion({
      query: (text, params) => getSql().query(text, params),
    });

    return NextResponse.json(summary);
  } catch {
    return NextResponse.json(
      { error: "SAM.gov ingestion failed" },
      { status: 500 },
    );
  }
}
