import { describe, expect, it } from "vitest";
import {
  createDetectWithNames,
  detect,
  findRepeatedNames,
  findSplitNumbers,
  redact,
  Vault,
} from "../src/index.ts";

// All values here are fake.

const mask = (text: string) => redact(text, detect(text));

const ZERO_WIDTH_SPACE = "\u200b";

describe("a number with unusual separators is hidden", () => {
  it.each([
    "98765*43210",
    "98765 / 43210",
    "98765/43210",
    "98765_43210",
    "98765|43210",
    "98765, 43210",
    "98765 – 43210",
    "98765—43210",
    "98765~43210",
    "98765....43210",
    "98765      43210",
    "98765 🙂 43210",
    "987/654/3210",
    "9876*543*210",
    "9876/543210",
    "987654/3210",
    "98*76*54*32*10",
    "9*8*7*6*5*4*3*2*1*0",
    "9, 8, 7, 6, 5, 4, 3, 2, 1, 0",
    "+91*98765*43210",
    "+91/98765/43210",
    "nau/aath/saat/chhe/paanch/char/teen/do/ek/zero",
  ])("phone: %s", (phone) => {
    expect(mask(`call ${phone} now`)).toBe("call <PHONE_1> now");
  });

  it("phone with brackets", () => {
    expect(mask("call (98765) 43210 now")).toBe("call (<PHONE_1> now");
    expect(mask("call +91 (98765) 43210 now")).toBe("call <PHONE_1> now");
  });

  it.each(["2345/6789/0124", "2345*6789*0124", "2345 | 6789 | 0124", "2345_6789_0124", "2345, 6789, 0124"])(
    "Aadhaar: %s",
    (aadhaar) => expect(mask(`id ${aadhaar} hai`)).toBe("id <AADHAAR_1> hai"),
  );

  it.each(["4111/1111/1111/1111", "4111*1111*1111*1111", "4111 | 1111 | 1111 | 1111"])("card: %s", (card) => {
    expect(mask(`pay ${card} se`)).toBe("pay <CARD_1> se");
  });

  it.each(["ABCDE/1234/F", "ABCDE*1234*F", "ABCDE | 1234 | F", "ABCDE_1234_F"])("PAN: %s", (pan) => {
    expect(mask(`mera ${pan} hai`)).toBe("mera <PAN_1> hai");
  });

  it("gets the same placeholder as the normal way of writing it", () => {
    expect(mask("98765*43210, +91 (98765) 43210; 9876543210")).toBe("<PHONE_1>, <PHONE_1>; <PHONE_1>");
  });
});

describe("invisible characters can't hide a value", () => {
  // Zero-width space, non-joiner and joiner, word joiner, byte order mark, soft hyphen,
  // right-to-left mark, variation selector, Hangul filler, tag character and a control character.
  it.each(["200b", "200c", "200d", "2060", "feff", "ad", "200f", "fe0f", "3164", "e0020", "0"])(
    "U+%s",
    (code) => {
      const x = String.fromCodePoint(parseInt(code, 16));
      expect(mask(`aadhaar 2345${x}6789${x}0124 hai`)).toBe("aadhaar <AADHAAR_1> hai");
      expect(mask(`call 98765${x}43210 now`)).toBe("call <PHONE_1> now");
      expect(mask(`call ${[..."9876543210"].join(x)} now`)).toBe("call <PHONE_1> now");
      expect(mask(`pan ABC${x}DE1234F hai`)).toBe("pan <PAN_1> hai");
      expect(mask(`card 4111${x}1111${x}1111${x}1111 hai`)).toBe("card <CARD_1> hai");
      expect(mask(`mail ravi${x}@exam${x}ple.com now`)).toBe("mail <EMAIL_1> now");
      expect(mask(`upi ravi@${x}okaxis now`)).toBe("upi <UPI_1> now");
      expect(mask(`call na${x}u aath saat six five four three two one zero now`)).toBe("call <PHONE_1> now");
    },
  );

  it("positions are correct in the original text", () => {
    const text = `${ZERO_WIDTH_SPACE}hi${ZERO_WIDTH_SPACE} 98765${ZERO_WIDTH_SPACE}43210${ZERO_WIDTH_SPACE}!`;
    const [finding] = detect(text);
    expect(text.slice(finding!.start, finding!.end)).toBe(`98765${ZERO_WIDTH_SPACE}43210`);
  });

  it("the value gets the same placeholder with and without them", () => {
    expect(mask(`9876543210 or 98765${ZERO_WIDTH_SPACE}43210`)).toBe("<PHONE_1> or <PHONE_1>");
  });

  it("text without personal data is not changed", () => {
    const text = `नमस्ते, क्\u200dष 👨\u200d👩\u200d👧 loan${ZERO_WIDTH_SPACE} status`;
    expect(mask(text)).toBe(text);
  });

  it("a number split across messages", () => {
    const messages = [`mera number 98${ZERO_WIDTH_SPACE}765`, `432${ZERO_WIDTH_SPACE}10`].map((text) => ({
      text,
      isUser: true,
    }));
    const vault = new Vault();
    const findings = findSplitNumbers(messages, messages.map(({ text }) => detect(text)), vault);
    expect(messages.map(({ text }, i) => redact(text, findings[i]!, vault))).toEqual([
      "mera number <PHONE_1>",
      "<PHONE_1>",
    ]);
  });

  it("a name used again", () => {
    const texts = [`Main Ra${ZERO_WIDTH_SPACE}hul Sharma hoon`, `ra${ZERO_WIDTH_SPACE}hul ka loan`, "rahul here"];
    const findings = findRepeatedNames(texts, [[{ type: "NAME", start: 5, end: 18, score: 0.9 }], [], []]);
    const vault = new Vault();
    expect(texts.map((text, i) => redact(text, findings[i]!, vault))).toEqual([
      "Main <NAME_1> hoon",
      "<NAME_1> ka loan",
      "<NAME_1> here",
    ]);
  });

  it("the names service gets the clean text", async () => {
    const realFetch = globalThis.fetch;
    let sent = "";
    globalThis.fetch = async (_url, options) => {
      sent = JSON.parse(String(options?.body)).text;
      return Response.json({ findings: [{ start: 5, end: 10, score: 0.9 }] });
    };
    try {
      const text = `Main Ra${ZERO_WIDTH_SPACE}hul hoon`;
      const [finding] = await createDetectWithNames("http://names")(text);
      expect(sent).toBe("Main Rahul hoon");
      expect(text.slice(finding!.start, finding!.end)).toBe(`Ra${ZERO_WIDTH_SPACE}hul`);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});

describe("harmless numbers stay", () => {
  it.each([
    "loan 65,000 / 70,000 milega",
    "salary 60000 / 80000",
    "₹65500 + ₹72500 = ₹138000",
    "9/12/2026, 10:30 AM",
    "from 8/10/2025 to 9/10/2025",
    "server 98.76.54.32:80 is down",
    "EMI 8500 x 12 months",
    "marks 78/100 aur 85/100",
    "plan 799, 899, 1099 rupees",
    "sizes 650, 700, 2024 model",
    "Kolkata 700001, 2026",
    "rate 8.5%, 9.25%, 10%",
    "march/2024/a report",
  ])("%s", (text) => {
    expect(mask(text)).toBe(text);
  });
});

it("stays fast on long texts", () => {
  const texts = ["9*".repeat(50_000), "98765 ".repeat(16_000), `9${ZERO_WIDTH_SPACE}`.repeat(50_000), "*".repeat(100_000)];
  for (const text of texts) {
    const start = performance.now();
    detect(text);
    expect(performance.now() - start).toBeLessThan(2000);
  }
});
