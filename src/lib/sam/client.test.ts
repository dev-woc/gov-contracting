import { describe, expect, it, vi } from "vitest";
import {
  fetchAllOpportunities,
  fetchOpportunitiesPage,
  formatSamDate,
} from "@/lib/sam/client";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("formatSamDate", () => {
  it("formats a UTC date as MM/dd/yyyy", () => {
    expect(formatSamDate(new Date(Date.UTC(2026, 0, 5)))).toBe("01/05/2026");
  });
});

describe("fetchOpportunitiesPage", () => {
  const postedFrom = new Date(Date.UTC(2026, 0, 1));
  const postedTo = new Date(Date.UTC(2026, 0, 3));

  it("sends the expected endpoint and query params", async () => {
    let capturedUrl = "";
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      capturedUrl = String(input);
      return jsonResponse(200, {
        totalRecords: 0,
        limit: 10,
        offset: 0,
        opportunitiesData: [],
      });
    });

    await fetchOpportunitiesPage({
      apiKey: "test-key",
      postedFrom,
      postedTo,
      limit: 10,
      offset: 0,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const url = new URL(capturedUrl);
    expect(`${url.origin}${url.pathname}`).toBe(
      "https://api.sam.gov/opportunities/v2/search",
    );
    expect(url.searchParams.get("api_key")).toBe("test-key");
    expect(url.searchParams.get("postedFrom")).toBe("01/01/2026");
    expect(url.searchParams.get("postedTo")).toBe("01/03/2026");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
  });

  it("throws on a non-200 status without leaking the api key", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response("An invalid api_key was supplied", { status: 401 }),
    );

    await expect(
      fetchOpportunitiesPage({
        apiKey: "super-secret-key",
        postedFrom,
        postedTo,
        limit: 10,
        offset: 0,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/401/);

    try {
      await fetchOpportunitiesPage({
        apiKey: "super-secret-key",
        postedFrom,
        postedTo,
        limit: 10,
        offset: 0,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      });
      throw new Error("expected fetchOpportunitiesPage to throw");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      expect(message).not.toContain("super-secret-key");
    }
  });

  it("throws on a 500 status", async () => {
    const fetchImpl = vi.fn(async () => new Response("boom", { status: 500 }));

    await expect(
      fetchOpportunitiesPage({
        apiKey: "test-key",
        postedFrom,
        postedTo,
        limit: 10,
        offset: 0,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/500/);
  });

  it("treats a 404 as an empty result", async () => {
    const fetchImpl = vi.fn(
      async () => new Response("No Data found", { status: 404 }),
    );

    const result = await fetchOpportunitiesPage({
      apiKey: "test-key",
      postedFrom,
      postedTo,
      limit: 10,
      offset: 0,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(result.totalRecords).toBe(0);
    expect(result.opportunitiesData).toEqual([]);
  });

  it("returns no rows for an explicitly empty response", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, {
        totalRecords: 0,
        limit: 10,
        offset: 0,
        opportunitiesData: [],
      }),
    );

    const result = await fetchOpportunitiesPage({
      apiKey: "test-key",
      postedFrom,
      postedTo,
      limit: 10,
      offset: 0,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(result.totalRecords).toBe(0);
    expect(result.opportunitiesData).toEqual([]);
  });
});

describe("fetchAllOpportunities", () => {
  const postedFrom = new Date(Date.UTC(2026, 0, 1));
  const postedTo = new Date(Date.UTC(2026, 0, 3));

  it("stops paging at maxPages even if more records remain", async () => {
    let calls = 0;
    const fetchImpl = vi.fn(async () => {
      calls += 1;
      return jsonResponse(200, {
        totalRecords: 100,
        limit: 1,
        offset: 0,
        opportunitiesData: [{}],
      });
    });

    const result = await fetchAllOpportunities({
      apiKey: "test-key",
      postedFrom,
      postedTo,
      maxPages: 3,
      pageSize: 1,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(calls).toBe(3);
    expect(result.pages).toBe(3);
    expect(result.opportunities).toHaveLength(3);
  });
});
