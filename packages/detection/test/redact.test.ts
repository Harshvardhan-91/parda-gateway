import { describe, expect, it } from "vitest";
import { detect, detectPan, redact } from "../src/index.ts";

// All PANs and phone numbers here are fake.

/** Finds all personal data in the text and hides it. */
function mask(text: string): string {
  return redact(text, detect(text));
}

describe("redact", () => {
  it.each([
    ["hides a PAN", "Mera PAN ABCDE1234F hai", "Mera PAN <PAN_1> hai"],
    ["hides a PAN with spaces", "Mera PAN ABCDE 1234 F hai", "Mera PAN <PAN_1> hai"],
    ["hides a PAN when it is the whole message", "ABCDE1234F", "<PAN_1>"],
    ["gives different PANs different numbers", "ABCDE1234F aur PQRSX5678K", "<PAN_1> aur <PAN_2>"],
    ["gives the same PAN the same number", "ABCDE1234F, haan ABCDE1234F", "<PAN_1>, haan <PAN_1>"],
    [
      "knows the same PAN written in different ways",
      "PAN ABCDE1234F, abcde1234f, ABCDE 1234 F, ABCDE-1234-F",
      "PAN <PAN_1>, <PAN_1>, <PAN_1>, <PAN_1>",
    ],
    [
      "counts each type separately",
      "PAN ABCDE1234F, call 98765 43210 ya 8765432109",
      "PAN <PAN_1>, call <PHONE_1> ya <PHONE_2>",
    ],
    ["hides a phone number that comes before a PAN", "9876543210, PAN ABCDE1234F", "<PHONE_1>, PAN <PAN_1>"],
    [
      "knows the same phone number with and without +91",
      "+91 98765 43210, 9876543210, 09876543210",
      "<PHONE_1>, <PHONE_1>, <PHONE_1>",
    ],
    ["keeps Hindi text and emoji unchanged", "😀 मेरा पैन ABCDE1234F है", "😀 मेरा पैन <PAN_1> है"],
    ["leaves text without a PAN unchanged", "loan status batao", "loan status batao"],
    ["handles empty text", "", ""],
  ])("%s", (_name, text, expected) => {
    expect(mask(text)).toBe(expected);
  });

  it("works when findings are not in order", () => {
    const text = "ABCDE1234F aur PQRSX5678K";
    expect(redact(text, detectPan(text).reverse())).toBe("<PAN_1> aur <PAN_2>");
  });

  it("stops with an error when findings overlap", () => {
    const findings = [
      { type: "PAN" as const, start: 0, end: 10, score: 0.9 },
      { type: "PAN" as const, start: 5, end: 12, score: 0.9 },
    ];
    expect(() => redact("ABCDE1234F hai", findings)).toThrow("overlap");
  });
});
