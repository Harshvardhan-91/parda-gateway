import { describe, expect, it } from "vitest";
import { detect, redact } from "../src/index.ts";

// All values here are fake.

/** Finds all personal data in the text and hides it. */
function mask(text: string): string {
  return redact(text, detect(text));
}

const PHONE = "nau aath saat chhe paanch char teen do ek zero"; // 9876543210

describe("numbers in words", () => {
  it("gives the exact position in the original text", () => {
    const text = `mera number ${PHONE} hai`;
    expect(detect(text)).toEqual([
      { type: "PHONE", start: 12, end: 12 + PHONE.length, score: 0.9 },
    ]);
  });

  it.each([
    PHONE,
    "nine eight seven six five four three two one zero",
    "Nine Eight Seven Six Five Four Three Two One Zero",
    "nau aath saat double five char teen do ek zero",
    "nine triple eight five four three two one zero",
    "nine double 8 seven five four three two one zero",
    "nau, aath, saat, chhe, paanch, char, teen, do, ek, zero",
    "nau-aath-saat-chhe-paanch-char-teen-do-ek-zero",
    "nou ath sat che panch chaar tin do ek shunya",
    "nau eight saat six paanch four teen two ek zero",
    "नौ आठ सात छह पांच चार तीन दो एक शून्य",
    "नौ आठ सात छः पाँच चार तीन दो एक ज़ीरो",
    "ninety eight seventy six fifty four thirty two ten",
    "ninety-eight seventy-six fifty-four thirty-two ten",
    "ninety eight seven six five forty three twenty one zero",
    "nau aath saat umm chhe paanch char teen do ek zero",
    "nau... aath... saat... chhe... paanch... char... teen... do... ek... zero",
    "nine eight seven six five four three two one oh",
    "naw aat saat chhe paanch char teen doh ek jero",
    "nau aath saat chhe paanch 43210",
    "98765 char teen do ek zero",
    "98765chaar teen do ek zero",
    "91 nau aath saat chhe paanch char teen do ek zero",
    "zero nau aath saat chhe paanch char teen do ek zero",
  ])("phone: %s", (phone) => {
    expect(mask(`mera number ${phone} hai`)).toBe("mera number <PHONE_1> hai");
  });

  it("Aadhaar", () => {
    const spoken = "do teen char paanch chhe saat aath nau zero ek do char"; // 2345 6789 0124
    expect(mask(`aadhaar ${spoken} hai`)).toBe("aadhaar <AADHAAR_1> hai");
  });

  it("card", () => {
    const spoken = `four ${"one ".repeat(15)}`.trim(); // 4111 1111 1111 1111
    expect(mask(`card ${spoken} hai`)).toBe("card <CARD_1> hai");
  });

  it("PAN with its digits in words", () => {
    expect(mask("mera PAN ABCDE one two three four F hai")).toBe("mera PAN <PAN_1> hai");
  });

  it("UPI ID", () => {
    expect(mask(`refund ${PHONE}@paytm par`)).toBe("refund <UPI_1> par");
  });

  it("two numbers in one message", () => {
    expect(mask(`${PHONE} ya aath saat chhe paanch char teen do ek zero nau`)).toBe(
      "<PHONE_1> ya <PHONE_2>",
    );
  });
});

describe("digits of other scripts", () => {
  it.each([
    ["Hindi", "९८७६५ ४३२१०"],
    ["Bengali", "৯৮৭৬৫৪৩২১০"],
    ["Gujarati", "૯૮૭૬૫૪૩૨૧૦"],
    ["Tamil", "௯௮௭௬௫௪௩௨௧௦"],
    ["Urdu", "۹۸۷۶۵۴۳۲۱۰"],
    ["mixed", "९८७६५ 43210"],
  ])("%s", (_script, phone) => {
    expect(mask(`number ${phone} hai`)).toBe("number <PHONE_1> hai");
  });

  it("PAN and Aadhaar", () => {
    expect(mask("पैन ABCDE१२३४F आधार २३४५ ६७८९ ०१२४")).toBe("पैन <PAN_1> आधार <AADHAAR_1>");
  });
});

describe('"do" and "ek" are also normal words', () => {
  it.each([
    [`note kar do ${PHONE}`, "note kar do <PHONE_1>"],
    [`${PHONE} do baje call karna`, "<PHONE_1> do baje call karna"],
    [`${PHONE} ek baar try karo`, "<PHONE_1> ek baar try karo"],
    ["९८७६५४३२१० do baje", "<PHONE_1> do baje"],
    ["98765 43210 do baje", "<PHONE_1> do baje"],
  ])("%s", (text, expected) => {
    expect(mask(text)).toBe(expected);
  });

  it("hides too much instead of too little when the end is unclear", () => {
    expect(mask(`${PHONE} saat baje call karna`)).toBe("<PHONE_1> baje call karna");
  });
});

describe("ignores", () => {
  it.each([
    "mujhe do loan chahiye, ek ghar ke liye aur ek car ke liye",
    "ek do teen char paanch chhe saat aath nau",
    "zero one two three four five six seven eight nine",
    "one two three testing",
    "teen saal ka loan, saat lakh, nau percent",
    "since two zero two zero I have a loan",
    "Order 845612345678 do din me aayega?",
    "donate one lakh",
    "ऑर्डर १२३४५ कब आएगा?",
    "double check kar do",
    "twenty one thousand in twenty twenty six",
    "ninety days, umm, ya sixty five days?",
  ])("%s", (text) => {
    expect(detect(text)).toEqual([]);
  });
});

it("stays fast on a very long message", () => {
  const start = performance.now();
  detect("do ek x ".repeat(12_000));
  detect("do ".repeat(33_000));
  detect("nau ".repeat(25_000));
  expect(performance.now() - start).toBeLessThan(2000);
});
