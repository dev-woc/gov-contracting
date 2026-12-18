// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { postDiscordMessage } from "@/lib/discord";
import { defaultNotifier } from "@/lib/registration/service";

const FAKE_WEBHOOK_URL = "https://discord.com/api/webhooks/123/abc";

describe("postDiscordMessage", () => {
  it("posts JSON with allowed_mentions.parse empty to the webhook URL", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));

    const result = await postDiscordMessage("hello", {
      webhookUrl: FAKE_WEBHOOK_URL,
      fetchImpl,
    });

    expect(result).toEqual({ posted: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(FAKE_WEBHOOK_URL);
    expect(init.method).toBe("POST");
    const body = JSON.parse(init.body as string);
    expect(body.content).toBe("hello");
    expect(body.allowed_mentions).toEqual({ parse: [] });
  });

  it("truncates content to 2000 characters", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const longContent = "x".repeat(2500);

    await postDiscordMessage(longContent, { webhookUrl: FAKE_WEBHOOK_URL, fetchImpl });

    const [, init] = fetchImpl.mock.calls[0];
    const body = JSON.parse(init.body as string);
    expect(body.content).toHaveLength(2000);
  });

  it("treats a 204 response as posted", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const result = await postDiscordMessage("hi", { webhookUrl: FAKE_WEBHOOK_URL, fetchImpl });
    expect(result.posted).toBe(true);
  });

  it("returns posted:false without throwing on an HTTP error", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 500 }));
    const result = await postDiscordMessage("hi", { webhookUrl: FAKE_WEBHOOK_URL, fetchImpl });
    expect(result.posted).toBe(false);
    expect(result.reason).toBe("http-500");
  });

  it("returns posted:false without throwing on a network error", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("network down"));
    const result = await postDiscordMessage("hi", { webhookUrl: FAKE_WEBHOOK_URL, fetchImpl });
    expect(result.posted).toBe(false);
    expect(result.reason).toBe("network-error");
  });

  it("is reported as not configured when DISCORD_WEBHOOK_URL is unset", async () => {
    const original = process.env.DISCORD_WEBHOOK_URL;
    delete process.env.DISCORD_WEBHOOK_URL;

    try {
      const result = await defaultNotifier()("hi");
      expect(result).toEqual({ posted: false, reason: "not-configured" });
    } finally {
      if (original === undefined) {
        delete process.env.DISCORD_WEBHOOK_URL;
      } else {
        process.env.DISCORD_WEBHOOK_URL = original;
      }
    }
  });
});
