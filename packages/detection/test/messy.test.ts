import { describe, expect, it } from "vitest";
import { detect, redact } from "../src/index.ts";

// All values here are fake.

/** Finds all personal data in the text and hides it. */
function mask(text: string): string {
  return redact(text, detect(text));
}

describe("messy formats that must be hidden", () => {
  it.each([
    ["dots in a phone number", "call 98765.43210", "call <PHONE_1>"],
    ["dots in an Aadhaar number", "aadhar 2345.6789.0124", "aadhar <AADHAAR_1>"],
    ["dots in a card", "card 4111.1111.1111.1111", "card <CARD_1>"],
    ["dots in a PAN", "pan ABCDE.1234.F", "pan <PAN_1>"],
    ["a word joined before a phone number", "mob9876543210", "mob<PHONE_1>"],
    ["a word joined after a PAN", "pan ABCDE1234Fhai", "pan <PAN_1>hai"],
    ["a word joined after a PAN, without the word PAN", "ye lo ABCDE1234Fhai", "ye lo <PAN_1>hai"],
    ["the word pan joined before a PAN", "panABCDE1234F", "pan<PAN_1>"],
    ["a space between every letter of a PAN", "PAN A B C D E 1 2 3 4 F", "PAN <PAN_1>"],
    ["spaces around @ in an email", "mail rahul @ example.com", "mail <EMAIL_1>"],
    ["spaces around @ in a UPI ID", "upi rahul @ paytm", "upi <UPI_1>"],
    ["spaces around @ with a known UPI handle", "bhej do rahul @ okaxis", "bhej do <UPI_1>"],
  ])("%s", (_name, text, expected) => {
    expect(mask(text)).toBe(expected);
  });

  it("gives the same number to the same value in a messy format", () => {
    expect(mask("98765.43210, 9876543210")).toBe("<PHONE_1>, <PHONE_1>");
    expect(mask("rahul @ example.com, rahul@example.com")).toBe("<EMAIL_1>, <EMAIL_1>");
  });
});

describe("harmless messages that must stay unchanged", () => {
  it.each([
    "Invoice INV9876543210 bhejo",
    "Order ORD9876543210",
    "meet me @ office",
    "loan @ ten percent",
    "interest 10.5 hai, amount 98765.43",
    "date 26.12.2026 ko call karo",
    "server 65.0.112.138 is down",
    "mera pan card march 2024 applied",
    "SINCE 2020 Important",
    "product HELLO2024XYZ",
  ])("%s", (text) => {
    expect(mask(text)).toBe(text);
  });
});
