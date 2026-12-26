import { describe, expect, it } from "vitest";
import { detect, detectEmail, detectUpi, redact } from "../src/index.ts";

// All emails and UPI IDs here are fake.

/** Finds all personal data in the text and hides it. */
function mask(text: string): string {
  return redact(text, detect(text));
}

describe("detectEmail", () => {
  it("finds an email and its exact position", () => {
    expect(detectEmail("mail me at rahul@example.com please")).toEqual([
      { type: "EMAIL", start: 11, end: 28, score: 0.98 },
    ]);
  });

  it.each([
    "rahul@example.com",
    "Rahul.Sharma+loan@example.co.in",
    "rahul_99@mail.example.com",
    "rahul@my-company.in",
  ])("finds %s", (email) => {
    expect(mask(`email ${email} hai`)).toBe("email <EMAIL_1> hai");
  });

  it.each(["", "rahul@okaxis", "@rahul", "rahul at example"])("ignores %j", (text) => {
    expect(detectEmail(text)).toEqual([]);
  });
});

describe("detectUpi", () => {
  it("finds a UPI ID and its exact position", () => {
    expect(detectUpi("pay rahul@okaxis now")).toEqual([
      { type: "UPI", start: 4, end: 16, score: 0.95 },
    ]);
  });

  it.each(["rahul@okaxis", "RAHUL@YBL", "rahul.sharma-1@okhdfcbank", "9876543210@paytm"])(
    "finds %s",
    (upi) => {
      expect(mask(`UPI ${upi} hai`)).toBe("UPI <UPI_1> hai");
    },
  );

  it.each(["", "rahul@example.com", "@rahul", "rice 2kg@50"])("ignores %j", (text) => {
    expect(detectUpi(text)).toEqual([]);
  });
});

describe("emails and UPI IDs together", () => {
  it("tells them apart", () => {
    expect(mask("mail rahul@example.com, UPI rahul@okaxis.")).toBe("mail <EMAIL_1>, UPI <UPI_1>.");
  });

  it("gives the same address in capitals the same number", () => {
    expect(mask("rahul@okaxis, Rahul@OKAXIS")).toBe("<UPI_1>, <UPI_1>");
  });

  it("does not treat a-b and ab as the same address", () => {
    expect(mask("a-b@example.com, ab@example.com")).toBe("<EMAIL_1>, <EMAIL_2>");
  });
});
