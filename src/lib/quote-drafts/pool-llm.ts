import type { SamOpportunityRow } from "@/lib/sam/normalize";
import type { PoolLlmConfig } from "@/lib/fit-scoring/pool-llm";
import { COMPANY_PROFILE } from "@/config/company-profile";

// Gateway: CLIProxyAPI, OpenAI-compatible chat completions.
// Endpoint + auth header shape: https://github.com/router-for-me/CLIProxyAPI
// and https://router-for-me-cliproxyapi.mintlify.app/concepts/authentication
// Mirrors src/lib/fit-scoring/pool-llm.ts.
const DESCRIPTION_TRUNCATE_LENGTH = 4000;
const RATIONALE_MAX_LENGTH = 2000;
const DRAFT_MAX_LENGTH = 6000;
const DEFAULT_TIMEOUT_MS = 30_000;

export type { PoolLlmConfig };

export type DraftQuoteSuccess = {
  ok: true;
  draft: string;
};

export type DraftQuoteFailure = {
  ok: false;
  reason: `http-${number}` | "network-error" | "invalid-response";
};

export type DraftQuoteResult = DraftQuoteSuccess | DraftQuoteFailure;

export const SYSTEM_PROMPT = [
  "You are drafting a quote/response for a federal contracting opportunity on behalf of Way Of Code LLC.",
  "True facts, and only these facts: Way Of Code LLC has no past performance and no CPARS record.",
  "It holds no certifications or socio-economic designations.",
  "Its current SAM.gov registration status is exactly the value given to you below as the registration status -- state it exactly as given, never as active or registered unless that is the literal value given.",
  "Never fabricate capabilities, past contracts, clients, certifications, set-aside eligibility, prices, or timelines that are not given to you.",
  "For any fact you do not have -- pricing, turnaround, capability evidence -- write a literal placeholder such as [JORDAN TO FILL: pricing] instead of inventing one.",
  'Respond with JSON only, no prose, no markdown fences: {"draft": "<text>"}.',
].join(" ");

function buildUserPrompt(
  row: SamOpportunityRow,
  fitRationale: string,
  registrationStatus: string,
): string {
  const description = (row.raw.description ?? "").slice(
    0,
    DESCRIPTION_TRUNCATE_LENGTH,
  );

  return [
    `Title: ${row.title ?? "unknown"}`,
    `NAICS: ${row.naics_code ?? "unknown"}`,
    `Set-aside: ${row.set_aside_code ?? "none"}`,
    `Amount: ${row.award_amount ?? "unknown"}`,
    `Deadline: ${row.response_deadline ?? "unknown"}`,
    `Notice type: ${row.notice_type ?? "unknown"}`,
    `Description: ${description}`,
    `Fit rationale: ${fitRationale.slice(0, RATIONALE_MAX_LENGTH)}`,
    `Company profile: ${JSON.stringify(COMPANY_PROFILE)}`,
    `Current SAM.gov registration status: ${registrationStatus}`,
  ].join("\n");
}

function parseContent(content: string): DraftQuoteResult {
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return { ok: false, reason: "invalid-response" };
  }

  if (typeof parsed !== "object" || parsed === null) {
    return { ok: false, reason: "invalid-response" };
  }

  const draft = (parsed as Record<string, unknown>).draft;

  if (typeof draft !== "string" || draft.trim().length === 0) {
    return { ok: false, reason: "invalid-response" };
  }

  return { ok: true, draft: draft.slice(0, DRAFT_MAX_LENGTH) };
}

export async function draftQuote(
  row: SamOpportunityRow,
  fitRationale: string,
  registrationStatus: string,
  {
    baseUrl,
    apiKey,
    model,
    fetchImpl = fetch,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  }: PoolLlmConfig,
): Promise<DraftQuoteResult> {
  let response: Response;

  try {
    response = await fetchImpl(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: buildUserPrompt(row, fitRationale, registrationStatus),
          },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return { ok: false, reason: "network-error" };
  }

  if (!response.ok) {
    return { ok: false, reason: `http-${response.status}` };
  }

  try {
    const body: unknown = await response.json();
    const content = (
      body as { choices?: { message?: { content?: unknown } }[] }
    )?.choices?.[0]?.message?.content;

    if (typeof content !== "string") {
      return { ok: false, reason: "invalid-response" };
    }

    return parseContent(content);
  } catch {
    return { ok: false, reason: "invalid-response" };
  }
}
