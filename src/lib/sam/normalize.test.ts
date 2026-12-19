import { describe, expect, it } from "vitest";
import {
  parseActive,
  parseAwardAmount,
  parsePostedDate,
  parseResponseDeadline,
} from "@/lib/sam/normalize";

// Values below are the documented/example values from
// https://open.gsa.gov/api/get-opportunities-public-api/, not fabricated
// opportunity records.

describe("parseAwardAmount", () => {
  it("parses a numeric string", () => {
    expect(parseAwardAmount("350567.00")).toBe(350567);
  });

  it("parses an integer-looking string", () => {
    expect(parseAwardAmount("800620")).toBe(800620);
  });

  it("passes through a number", () => {
    expect(parseAwardAmount(800620)).toBe(800620);
  });

  it("treats the literal string null as null", () => {
    expect(parseAwardAmount("null")).toBeNull();
  });

  it("treats a missing value as null", () => {
    expect(parseAwardAmount(undefined)).toBeNull();
    expect(parseAwardAmount(null)).toBeNull();
  });
});

describe("parsePostedDate", () => {
  it("parses a YYYY-MM-DD date", () => {
    expect(parsePostedDate("2018-05-04")).toBe("2018-05-04");
  });

  it("parses the date portion of a timestamp", () => {
    expect(parsePostedDate("2018-05-04 12:00:00")).toBe("2018-05-04");
  });

  it("returns null for the literal string null", () => {
    expect(parsePostedDate("null")).toBeNull();
  });
});

describe("parseResponseDeadline", () => {
  it("returns null when the value can't be parsed", () => {
    expect(parseResponseDeadline("not-a-date")).toBeNull();
  });

  it("returns null for a missing value", () => {
    expect(parseResponseDeadline(undefined)).toBeNull();
  });

  it("parses an ISO-like timestamp", () => {
    expect(parseResponseDeadline("2018-05-04T12:00:00Z")).toBe(
      "2018-05-04T12:00:00.000Z",
    );
  });
});

describe("parseActive", () => {
  it("maps Yes to true", () => {
    expect(parseActive("Yes")).toBe(true);
  });

  it("maps No to false", () => {
    expect(parseActive("No")).toBe(false);
  });

  it("maps anything else to null", () => {
    expect(parseActive(undefined)).toBeNull();
  });
});
