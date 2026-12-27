import { describe, expect, it } from "vitest";
import { detectPhone } from "../src/index.ts";

// All phone numbers here are fake.

/** Returns the pieces of text the detector found. */
function found(text: string): string[] {
  return detectPhone(text).map((f) => text.slice(f.start, f.end));
}

describe("detectPhone finds", () => {
  it("a phone number and its exact position", () => {
    expect(detectPhone("call me on 9876543210")).toEqual([
      { type: "PHONE", start: 11, end: 21, score: 0.9 },
    ]);
  });

  it.each([
    "9876543210",
    "98765 43210",
    "98765-43210",
    "987 654 3210",
    "9 8 7 6 5 4 3 2 1 0",
    "+919876543210",
    "+91 98765 43210",
    "+91-98765-43210",
    "919876543210",
    "00919876543210",
    "09876543210",
    "6000000001",
  ])("%s", (phone) => {
    expect(found(`mera number ${phone} hai`)).toEqual([phone]);
  });

  it.each(["ph:9876543210", "(9876543210)", "9876543210.", "9876543210hai", "मेरा नंबर 9876543210 है"])(
    "a number next to other characters: %s",
    (text) => {
      expect(found(text)).toEqual(["9876543210"]);
    },
  );

  it.each(["whatsapp karo9876543210 pe", "call kar do9876543210", "refund is number pe9876543210"])(
    "a number joined to a normal word: %s",
    (text) => expect(found(text)).toEqual(["9876543210"]),
  );

  it("two numbers, in order", () => {
    expect(found("9876543210 ya 8765432109")).toEqual(["9876543210", "8765432109"]);
  });

  it("a number followed by a time", () => {
    expect(found("call 9876543210 10 baje")).toEqual(["9876543210"]);
  });
});

describe("detectPhone ignores", () => {
  it.each([
    ["empty text", ""],
    ["normal text", "loan status batao"],
    ["a number starting with 5", "5876543210"],
    ["too few digits", "987654321"],
    ["a longer number", "98765432101234"],
    ["12 digits in groups of 4", "9876 5432 1098"],
    ["a card number", "4111 1111 1111 1111"],
    ["a code with letters in front", "ORD9876543210"],
    ["an amount", "loan of 500000 for 24 months"],
  ])("%s", (_name, text) => {
    expect(detectPhone(text)).toEqual([]);
  });
});
