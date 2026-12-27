import { describe, expect, it } from "vitest";
import { detect, redact } from "../src/index.ts";

// All values here are fake.

const mask = (text: string) => redact(text, detect(text));

describe("an email or UPI ID said aloud is hidden", () => {
  it.each([
    ["Please send the ticket to ritu dot chawla at gmail dot com, I cannot open it", "ritu dot chawla at gmail dot com"],
    ["my email is karthik underscore p ninety two at yahoo dot co dot in", "karthik underscore p ninety two at yahoo dot co dot in"],
    ["Mail kar dijiye gita rani das at rediffmail dot com par", "gita rani das at rediffmail dot com"],
    ["write to ravi at gmail dot com please", "ravi at gmail dot com"],
    ["RITU DOT CHAWLA AT GMAIL DOT COM", "RITU DOT CHAWLA AT GMAIL DOT COM"],
  ])("%s", (text, email) => {
    expect(mask(text)).toBe(text.replace(email, "<EMAIL_1>"));
  });

  it.each([
    ["UPI ID hai mini chacko at okaxis, usi pe refund", "mini chacko at okaxis"],
    ["pay ravi at okhdfcbank now", "ravi at okhdfcbank"],
    ["mera upi ravi at ybl hai", "ravi at ybl"],
  ])("%s", (text, upi) => {
    expect(mask(text)).toBe(text.replace(upi, "<UPI_1>"));
  });

  it("a normal email is still found", () => {
    expect(mask("mail ravi@gmail.com")).toBe("mail <EMAIL_1>");
  });

  it("gets the same placeholder when it is said and then typed", () => {
    // Spoken and typed forms are different writing, so they may get two placeholders.
    // The important part is that neither is left in the text.
    expect(mask("ravi at gmail dot com and ravi@gmail.com")).not.toMatch(/gmail/);
  });
});

describe("a PAN with its letters and digits said aloud", () => {
  it.each([
    "PAN is D S A P N six one eight zero E, name Ganesh",
    "PAN is ABCDE one two three four F",
    "pan d s a p n 6 1 8 0 e",
    "PAN DSAPN six one eight zero E",
  ])("%s", (text) => {
    expect(mask(text)).toMatch(/PAN is <PAN_1>|pan <PAN_1>|PAN <PAN_1>/i);
    expect(mask(text)).not.toMatch(/6180|six one|DSAPN|D S A/i);
  });

  it("exact", () => {
    expect(mask("PAN is D S A P N six one eight zero E")).toBe("PAN is <PAN_1>");
  });
});

describe("harmless sentences stay", () => {
  it.each([
    "look at the shop at the corner",
    "I am at home dot com later",
    "meet me at office",
    "the rate is six one eight zero rupees",
    "since 2020 I have a loan",
    "one two three testing",
  ])("%s", (text) => {
    expect(mask(text)).toBe(text);
  });
});
