import { describe, expect, it } from "vitest";
import { detect, detectAadhaar, detectCard, detectPan, redact } from "../src/index.ts";
import { hasValidChecksum } from "../src/verhoeff.ts";

// All values here are fake.

const mask = (text: string) => redact(text, detect(text));

describe("a value joined to a word is hidden", () => {
  it.each([
    "card no5221-2249-5633-1985 block",
    "my card4312 7330 0484 4701nt wrking",
    "CARD5221224956331985",
    "cc 5221224956331985",
    "cardnumber 3782 822463 10005",
  ])("card: %s", (text) => {
    expect(mask(text)).toMatch(/<CARD_1>/);
    expect(mask(text)).not.toMatch(/[0-9]{4}/);
  });

  it("card with the exact words around it", () => {
    expect(mask("card no5221-2249-5633-1985 block")).toBe("card no<CARD_1> block");
    expect(mask("my card4312 7330 0484 4701nt wrking")).toBe("my card<CARD_1>nt wrking");
  });

  it.each(["aadhaar8924 977896 18", "adhar892497789618", "AADHAAR892497789618"])("Aadhaar: %s", (text) => {
    expect(detectAadhaar(text).map((f) => text.slice(f.start, f.end)).join()).toMatch(/8924/);
    expect(mask(text)).not.toMatch(/977896/);
  });

  it.each(["pan GREPL 7510 Y", "mera panGREPL7510Y hai", "PAN:GREPL7510Y"])("PAN: %s", (text) => {
    expect(detectPan(text).map((f) => text.slice(f.start, f.end))).toEqual([
      text.includes("GREPL 7510 Y") ? "GREPL 7510 Y" : "GREPL7510Y",
    ]);
  });
});

describe("an Aadhaar written in groups of 4, 6 and 2", () => {
  it("has a correct check digit in this test", () => {
    expect(hasValidChecksum("892497789618")).toBe(true);
  });

  it.each(["8924 977896 18", "8924-977896-18", "8924  977896  18", "8924.977896.18"])("%s", (aadhaar) => {
    expect(mask(`aadhar no ${aadhaar} name kiran`)).toBe("aadhar no <AADHAAR_1> name kiran");
  });

  it("hides all 12 digits, not only the part that looks like a phone number", () => {
    expect(mask("aadhar no 8924 977896 18")).toBe("aadhar no <AADHAAR_1>");
    expect(detectCard("8924 977896 18")).toEqual([]);
  });

  it("a mistyped number when the message mentions Aadhaar", () => {
    expect(mask("aadhaar 8924 977896 19")).toMatch(/^aadhaar <(?:AADHAAR|PHONE)_1>$/);
  });
});

describe("harmless text stays", () => {
  it.each([
    "Order 4111111111111112",
    "Order4111111111111111",
    "product HELLO2024XYZ",
    "form number 8924 of 2026",
    "OTP 452198",
    "card is blocked, call later",
  ])("%s", (text) => {
    expect(mask(text)).toBe(text);
  });
});
