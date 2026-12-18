import { describe, expect, it } from "vitest";
import { getDatabaseUrl } from "@/lib/env";

describe("getDatabaseUrl", () => {
  it("returns a valid postgres URL", () => {
    const url = "postgresql://user:pass@localhost:5432/test";
    expect(getDatabaseUrl({ DATABASE_URL: url })).toBe(url);
  });

  it("throws when the value is missing", () => {
    expect(() => getDatabaseUrl({})).toThrow(/DATABASE_URL/);
  });

  it("throws when the value is empty", () => {
    expect(() => getDatabaseUrl({ DATABASE_URL: "" })).toThrow(/DATABASE_URL/);
  });

  it("throws when the value does not use a postgres scheme", () => {
    expect(() =>
      getDatabaseUrl({ DATABASE_URL: "mysql://user:pass@localhost:3306/test" }),
    ).toThrow(/DATABASE_URL/);
  });
});
