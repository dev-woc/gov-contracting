import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/cron/quote-drafts/route";

describe("GET /api/cron/quote-drafts", () => {
  const originalSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    process.env.CRON_SECRET = "test-secret";
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = originalSecret;
    }
  });

  it("returns 401 without an authorization header", async () => {
    const response = await GET(
      new Request("http://localhost/api/cron/quote-drafts"),
    );

    expect(response.status).toBe(401);
  });

  it("returns 401 with the wrong secret", async () => {
    const response = await GET(
      new Request("http://localhost/api/cron/quote-drafts", {
        headers: { authorization: "Bearer wrong-secret" },
      }),
    );

    expect(response.status).toBe(401);
  });

  it("returns 401 when CRON_SECRET is not configured", async () => {
    delete process.env.CRON_SECRET;

    const response = await GET(
      new Request("http://localhost/api/cron/quote-drafts", {
        headers: { authorization: "Bearer test-secret" },
      }),
    );

    expect(response.status).toBe(401);
  });
});
