import { describe, expect, it } from "vitest";
import {
  getPoolLlmApiKey,
  getPoolLlmBaseUrl,
  getPoolLlmFitModel,
} from "@/lib/env";

describe("getPoolLlmBaseUrl", () => {
  it("returns an http(s) URL with a trailing slash stripped", () => {
    expect(
      getPoolLlmBaseUrl({ POOL_LLM_BASE_URL: "http://localhost:8317/" }),
    ).toBe("http://localhost:8317");
  });

  it("accepts an https URL without a trailing slash", () => {
    const url = "https://pool-llm.example.test";
    expect(getPoolLlmBaseUrl({ POOL_LLM_BASE_URL: url })).toBe(url);
  });

  it("throws when the value is missing", () => {
    expect(() => getPoolLlmBaseUrl({})).toThrow(/POOL_LLM_BASE_URL/);
  });

  it("throws when the value does not start with http:// or https://", () => {
    expect(() =>
      getPoolLlmBaseUrl({ POOL_LLM_BASE_URL: "ftp://example.test" }),
    ).toThrow(/POOL_LLM_BASE_URL/);
  });
});

describe("getPoolLlmApiKey", () => {
  it("returns the configured key", () => {
    expect(getPoolLlmApiKey({ POOL_LLM_API_KEY: "test-key" })).toBe(
      "test-key",
    );
  });

  it("throws when the value is missing", () => {
    expect(() => getPoolLlmApiKey({})).toThrow(/POOL_LLM_API_KEY/);
  });
});

describe("getPoolLlmFitModel", () => {
  it("returns the configured model", () => {
    expect(
      getPoolLlmFitModel({ POOL_LLM_FIT_MODEL: "test-model-light" }),
    ).toBe("test-model-light");
  });

  it("throws when the value is missing", () => {
    expect(() => getPoolLlmFitModel({})).toThrow(/POOL_LLM_FIT_MODEL/);
  });
});
