// @vitest-environment node
import { describe, expect, it } from "vitest";
import { assertNoCredentials } from "@/lib/registration/sensitive";

describe("assertNoCredentials", () => {
  it("rejects an EIN-shaped value", () => {
    expect(() => assertNoCredentials("EIN is 12-3456789")).toThrow();
  });

  it("rejects a 9+ digit run (e.g. a routing number)", () => {
    expect(() => assertNoCredentials("routing details 123456789")).toThrow();
  });

  it('rejects the word "password"', () => {
    expect(() => assertNoCredentials("the password is in 1Password")).toThrow();
  });

  it("rejects a CAGE code mention", () => {
    expect(() => assertNoCredentials("CAGE code 1ABC2")).toThrow();
  });

  it("does not repeat the rejected input in the error message", () => {
    const secret = "EIN 12-3456789 super-secret-value";
    try {
      assertNoCredentials(secret);
      throw new Error("expected assertNoCredentials to throw");
    } catch (error) {
      const message = (error as Error).message;
      expect(message).not.toContain(secret);
      expect(message).not.toContain("12-3456789");
    }
  });

  it("accepts a harmless note", () => {
    expect(() =>
      assertNoCredentials("Jordan started Login.gov identity verification today."),
    ).not.toThrow();
  });
});
