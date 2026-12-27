import { describe, expect, it } from "vitest";
import { detectAadhaar } from "../src/index.ts";
import { hasValidChecksum } from "../src/verhoeff.ts";

// All Aadhaar numbers here are made up. Some have a correct check digit so the maths can be tested.

/** Returns the pieces of text the detector found. */
function found(text: string): string[] {
  return detectAadhaar(text).map((f) => text.slice(f.start, f.end));
}

describe("hasValidChecksum", () => {
  it.each(["2363", "234567890124", "919876543216"])("accepts %s", (digits) => {
    expect(hasValidChecksum(digits)).toBe(true);
  });

  it("rejects every other last digit", () => {
    for (const last of "012356789") {
      expect(hasValidChecksum(`23456789012${last}`)).toBe(false);
    }
  });

  it("rejects two neighbouring digits typed in the wrong order", () => {
    expect(hasValidChecksum("324567890124")).toBe(false);
  });
});

describe("detectAadhaar finds", () => {
  it("an Aadhaar number and its exact position", () => {
    expect(detectAadhaar("number 2345 6789 0124 hai")).toEqual([
      { type: "AADHAAR", start: 7, end: 21, score: 0.95 },
    ]);
  });

  it.each(["234567890124", "2345 6789 0124", "2345-6789-0124", "2345  6789  0124"])("%s", (aadhaar) => {
    expect(found(`mera number ${aadhaar} hai`)).toEqual([aadhaar]);
  });

  it.each(["sending aadhaar234567890124", "AADHAAR234567890124", "mera number hai234567890124"])(
    "a number joined to a word: %s",
    (text) => expect(found(text)).toEqual(["234567890124"]),
  );

  it("a number that comes right after other digits", () => {
    expect(found("OTP 4521 2345 6789 0124")).toEqual(["2345 6789 0124"]);
  });

  it.each(["mera aadhaar 2345 6789 0123 hai", "Aadhar: 2345 6789 0123", "मेरा आधार 2345 6789 0123 है"])(
    "a mistyped number when the message mentions Aadhaar: %s",
    (text) => {
      expect(found(text)).toEqual(["2345 6789 0123"]);
      expect(detectAadhaar(text)[0]?.score).toBe(0.6);
    },
  );
});

describe("detectAadhaar ignores", () => {
  it.each([
    ["empty text", ""],
    ["an order ID with a wrong check digit", "Order 234567890123"],
    ["a number starting with 1", "mera aadhaar 1234 5678 9012"],
    ["too few digits", "mera aadhaar 2345 6789 012"],
    ["a longer number", "mera aadhaar 2345678901245"],
    ["a phone number with +91", "+919876543216"],
  ])("%s", (_name, text) => {
    expect(detectAadhaar(text)).toEqual([]);
  });
});
