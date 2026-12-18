// @vitest-environment node
import { describe, expect, it } from "vitest";
import { getDiscordWebhookUrl } from "@/lib/env";

describe("getDiscordWebhookUrl", () => {
  it("returns undefined when the variable is unset", () => {
    expect(getDiscordWebhookUrl({})).toBeUndefined();
  });

  it("returns the value when it is a valid Discord webhook URL", () => {
    const url = "https://discord.com/api/webhooks/123/abc";
    expect(getDiscordWebhookUrl({ DISCORD_WEBHOOK_URL: url })).toBe(url);
  });

  it("throws without echoing the value when the host is wrong", () => {
    const url = "https://discordapp.com/api/webhooks/123/abc";

    try {
      getDiscordWebhookUrl({ DISCORD_WEBHOOK_URL: url });
      throw new Error("expected getDiscordWebhookUrl to throw");
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain("DISCORD_WEBHOOK_URL");
      expect(message).not.toContain(url);
    }
  });

  it("throws on a non-Discord URL", () => {
    expect(() =>
      getDiscordWebhookUrl({ DISCORD_WEBHOOK_URL: "https://example.com/webhook" }),
    ).toThrow(/DISCORD_WEBHOOK_URL/);
  });
});
