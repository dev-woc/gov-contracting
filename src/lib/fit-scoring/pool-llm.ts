import type { SamOpportunityRow } from "@/lib/sam/normalize";

// Gateway: CLIProxyAPI, OpenAI-compatible chat completions.
// Endpoint + auth header shape: https://github.com/router-for-me/CLIProxyAPI
// and https://router-for-me-cliproxyapi.mintlify.app/concepts/authentication
const DESCRIPTION_TRUNCATE_LENGTH = 4000;
const RATIONALE_MAX_LENGTH = 2000;
const DEFAULT_TIMEOUT_MS = 30_000;

export type PoolLlmConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export type ScoreDeliverabilitySuccess = {
  ok: true;
  score: number;
  rationale: string;
};

export type ScoreDeliverabilityFailure = {
  ok: false;
  reason: `http-${number}` | "network-error" | "invalid-response";
};

export type ScoreDeliverabilityResult =
  | ScoreDeliverabilitySuccess
  | ScoreDeliverabilityFailure;

const SYSTEM_PROMPT = [
  "You are assessing whether Way Of Code LLC can realistically deliver a federal contracting opportunity.",
  "True facts about Way Of Code LLC, and only these facts: it is a new, small software/automation business.",
  "It has no past performance history and no CPARS record.",
  "Its SAM.gov registration is not yet Active.",
  "Do not invent capabilities, past wins, certifications, or any fact not given here or in the opportunity details.",
  'Respond with JSON only, no prose, no markdown fences: {"deliverability_score": <integer 0-100>, "rationale": "<short reason>"}.',
].join(" ");

function buildUserPrompt(row: SamOpportunityRow): string {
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
  ].join("\n");
}

function parseContent(content: string): ScoreDeliverabilityResult {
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

  const score = (parsed as Record<string, unknown>).deliverability_score;
  const rationale = (parsed as Record<string, unknown>).rationale;

  if (
    typeof score !== "number" ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > 100
  ) {
    return { ok: false, reason: "invalid-response" };
  }

  if (typeof rationale !== "string" || rationale.trim().length === 0) {
    return { ok: false, reason: "invalid-response" };
  }

  return { ok: true, score, rationale: rationale.slice(0, RATIONALE_MAX_LENGTH) };
}

export async function scoreDeliverability(
  row: SamOpportunityRow,
  {
    baseUrl,
    apiKey,
    model,
    fetchImpl = fetch,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  }: PoolLlmConfig,
): Promise<ScoreDeliverabilityResult> {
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
          { role: "user", content: buildUserPrompt(row) },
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
