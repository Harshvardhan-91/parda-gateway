import { describe, expect, it } from "vitest";
import { detect, detectCard, redact } from "../src/index.ts";
import { passesLuhn } from "../src/luhn.ts";

// These are public test card numbers or made-up ones, never real cards.

/** Finds all personal data in the text and hides it. */
function mask(text: string): string {
  return redact(text, detect(text));
}

describe("passesLuhn", () => {
  it.each(["4111111111111111", "5555555555554444", "378282246310005"])("accepts %s", (digits) => {
    expect(passesLuhn(digits)).toBe(true);
  });

  it("rejects every other last digit", () => {
    for (const last of "023456789") {
      expect(passesLuhn(`411111111111111${last}`)).toBe(false);
    }
  });
});

describe("detectCard finds", () => {
  it("a card and its exact position", () => {
    expect(detectCard("number 4111 1111 1111 1111 hai")).toEqual([
      { type: "CARD", start: 7, end: 26, score: 0.97 },
    ]);
  });

  it.each([
    ["no spaces", "4111111111111111"],
    ["spaces", "5555 5555 5555 4444"],
    ["hyphens", "4111-1111-1111-1111"],
    ["RuPay", "8200 0000 0000 0001"],
    ["Amex, 15 digits", "3782 822463 10005"],
    ["19 digits", `62${"0".repeat(17)}`],
  ])("a card with %s", (_name, card) => {
    expect(mask(`number ${card} hai`)).toBe("number <CARD_1> hai");
  });

  it("a mistyped card when the message mentions a card", () => {
    expect(detectCard("mera card 4111 1111 1111 1112 hai")).toEqual([
      { type: "CARD", start: 10, end: 29, score: 0.6 },
    ]);
  });
});

describe("detectCard ignores", () => {
  it.each([
    ["empty text", ""],
    ["an order ID with a wrong check digit", "Order 4111111111111112"],
    ["an Aadhaar number", "aadhaar card 2345 6789 0124"],
    ["a phone number", "9876543210"],
    ["a 20-digit number", "card 41111111111111111111"],
  ])("%s", (_name, text) => {
    expect(detectCard(text)).toEqual([]);
  });
});

describe("cards next to other types", () => {
  it("hides the whole card even when its first 12 digits look like Aadhaar", () => {
    expect(mask("number 2345 6789 0124 0005")).toBe("number <CARD_1>");
  });

  it("hides every type in one message", () => {
    expect(
      mask(
        "PAN ABCDE1234F, aadhaar 2345 6789 0124, call 98765 43210, mail rahul@example.com, " +
          "UPI rahul@okaxis, card 4111 1111 1111 1111",
      ),
    ).toBe(
      "PAN <PAN_1>, aadhaar <AADHAAR_1>, call <PHONE_1>, mail <EMAIL_1>, UPI <UPI_1>, card <CARD_1>",
    );
  });
});
