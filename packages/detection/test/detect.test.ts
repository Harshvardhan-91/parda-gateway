import { describe, expect, it } from "vitest";
import { detect, redact } from "../src/index.ts";

// All values here are fake.

/** Finds all personal data in the text and hides it. */
function mask(text: string): string {
  return redact(text, detect(text));
}

describe("detect", () => {
  it("finds every type in one message", () => {
    expect(mask("PAN ABCDE1234F, aadhaar 2345 6789 0124, call 98765 43210")).toBe(
      "PAN <PAN_1>, aadhaar <AADHAAR_1>, call <PHONE_1>",
    );
  });

  it("chooses Aadhaar when a number could also be a phone number with 91", () => {
    expect(mask("number 9198 7654 3216")).toBe("number <AADHAAR_1>");
  });

  it("chooses phone when the Aadhaar check digit is wrong", () => {
    expect(mask("number 9198 7654 3210")).toBe("number <PHONE_1>");
  });

  it("hides the whole area when two findings partly overlap", () => {
    // "6789 0124 10" also has the shape of a phone number.
    expect(mask("aadhaar 2345 6789 0124 10 baje")).toBe("aadhaar <AADHAAR_1> baje");
  });
});
