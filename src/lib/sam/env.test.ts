import { describe, expect, it } from "vitest";
import { getCronSecret, getSamApiKey, getSamMaxPages } from "@/lib/env";

describe("getSamApiKey", () => {
  it("returns a set key", () => {
    expect(getSamApiKey({ SAM_GOV_API_KEY: "test-key" })).toBe("test-key");
  });

  it("throws when the key is missing", () => {
    expect(() => getSamApiKey({})).toThrow(/SAM_GOV_API_KEY/);
  });

  it("throws when the key is empty", () => {
    expect(() => getSamApiKey({ SAM_GOV_API_KEY: "" })).toThrow(
      /SAM_GOV_API_KEY/,
    );
  });
});

describe("getCronSecret", () => {
  it("returns the configured secret", () => {
    expect(getCronSecret({ CRON_SECRET: "shh" })).toBe("shh");
  });

  it("returns undefined when unset", () => {
    expect(getCronSecret({})).toBeUndefined();
  });
});

describe("getSamMaxPages", () => {
  it("defaults to 2 when unset", () => {
    expect(getSamMaxPages({})).toBe(2);
  });

  it("parses a configured integer", () => {
    expect(getSamMaxPages({ SAM_GOV_MAX_PAGES: "5" })).toBe(5);
  });
});
