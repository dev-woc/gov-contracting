import { describe, expect, it, vi } from "vitest";
import { scoreDeliverability } from "@/lib/fit-scoring/pool-llm";
import { makeOpportunityRow } from "@/lib/fit-scoring/__fixtures__/opportunities";

const BASE_URL = "https://pool-llm.example.test";
const API_KEY = "test-key";
const MODEL = "test-model-light";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function chatCompletion(content: string): unknown {
  return { choices: [{ message: { content } }] };
}

describe("scoreDeliverability", () => {
  it("POSTs to <base>/v1/chat/completions with a Bearer header, the model, and temperature 0", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(
        chatCompletion(JSON.stringify({ deliverability_score: 70, rationale: "ok" })),
      ),
    );

    await scoreDeliverability(makeOpportunityRow(), {
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      model: MODEL,
      fetchImpl,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];

    expect(url).toBe(`${BASE_URL}/v1/chat/completions`);
    expect(init.method).toBe("POST");
    expect(init.headers.authorization).toBe(`Bearer ${API_KEY}`);
    expect(init.headers["content-type"]).toBe("application/json");

    const body = JSON.parse(init.body as string);
    expect(body.model).toBe(MODEL);
    expect(body.temperature).toBe(0);
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("parses a plain JSON response body", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(
        chatCompletion(
          JSON.stringify({ deliverability_score: 65, rationale: "plausible fit" }),
        ),
      ),
    );

    const result = await scoreDeliverability(makeOpportunityRow(), {
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      model: MODEL,
      fetchImpl,
    });

    expect(result).toEqual({ ok: true, score: 65, rationale: "plausible fit" });
  });

  it("parses a ```json-fenced response body", async () => {
    const fenced = [
      "```json",
      JSON.stringify({ deliverability_score: 42, rationale: "fenced" }),
      "```",
    ].join("\n");

    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(chatCompletion(fenced)));

    const result = await scoreDeliverability(makeOpportunityRow(), {
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      model: MODEL,
      fetchImpl,
    });

    expect(result).toEqual({ ok: true, score: 42, rationale: "fenced" });
  });

  it("returns invalid-response for malformed JSON", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse(chatCompletion("not json at all")));

    const result = await scoreDeliverability(makeOpportunityRow(), {
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      model: MODEL,
      fetchImpl,
    });

    expect(result).toEqual({ ok: false, reason: "invalid-response" });
  });

  it("returns invalid-response for an out-of-range score", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(
        chatCompletion(
          JSON.stringify({ deliverability_score: 150, rationale: "too high" }),
        ),
      ),
    );

    const result = await scoreDeliverability(makeOpportunityRow(), {
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      model: MODEL,
      fetchImpl,
    });

    expect(result).toEqual({ ok: false, reason: "invalid-response" });
  });

  it("returns http-<status> on a non-2xx response", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ error: "boom" }, 500));

    const result = await scoreDeliverability(makeOpportunityRow(), {
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      model: MODEL,
      fetchImpl,
    });

    expect(result).toEqual({ ok: false, reason: "http-500" });
  });

  it("returns network-error when fetch throws", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("connection refused"));

    const result = await scoreDeliverability(makeOpportunityRow(), {
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      model: MODEL,
      fetchImpl,
    });

    expect(result).toEqual({ ok: false, reason: "network-error" });
  });

  it("never includes the API key in the result", async () => {
    const secretKey = "super-secret-pool-key-should-not-leak";
    const fetchImpl = vi.fn().mockRejectedValue(new Error(`auth failed for ${secretKey}`));

    const result = await scoreDeliverability(makeOpportunityRow(), {
      baseUrl: BASE_URL,
      apiKey: secretKey,
      model: MODEL,
      fetchImpl,
    });

    expect(JSON.stringify(result)).not.toContain(secretKey);
  });
});
