import { describe, expect, it } from "vitest";
import { detect, detectAddress, redact } from "../src/index.ts";

// All addresses here are made up. None of them are in the benchmark.

const found = (text: string) => detectAddress(text).map((f) => text.slice(f.start, f.end));

describe("detectAddress finds", () => {
  it.each([
    ["I live at ", "Flat 1204, Tower B, Lotus Heights, Sector 78, Noida 201301", "."],
    ["Please courier it to ", "27/B Ashok Marg, Lucknow", " today"],
    ["Ship to ", "Plot No. 88, Phase 2, Industrial Estate, Panchkula", ""],
    ["My house is ", "No 4, Third Cross Street, Adyar, Chennai 600020", "."],
    ["Office address: ", "Block C, Rajiv Chowk, New Delhi - 110001", ""],
    ["mera address ", "H.No 7-B, Model Town, Ludhiana", " hai"],
    ["main ", "Koramangala 5th Block, Bengaluru", " me rehta hoon"],
    ["parcel ", "Shastri Nagar, Bahraich", " bhej do"],
    ["ghar ka pata ", "gaon Sonbarsa, tehsil Bansi, jila Siddharthnagar", " hai"],
    ["hum ", "Malviya Nagar, Bhopal", " me rehte hain"],
    ["main ", "Karol Bagh, Delhi", " se bol raha hoon"],
    ["address likho ", "makan no 56, main road, Gaya", ""],
    ["i stay at ", "b-12 saket colony, indore", ""],
    ["send it to ", "flat 5, sai krupa society, kothrud, pune", " please"],
    ["मेरा पता ", "फ्लैट 12, शास्त्री नगर, भोपाल", " है"],
    ["हम ", "गली नंबर 3, करोल बाग, दिल्ली", " में रहते हैं"],
    ["ship to ", "1-8-303, Begumpet, Hyderabad", ""],
    ["hamara ghar ", "naya gaon, bhagalpur", " me hai"],
    ["", "SCO 45, Sector 17, Chandigarh", " pe office hai"],
    ["bhejo ", "14/2 MG Road, Indore", ""],
    ["Address:\n", "Flat 6, Sea View Apartments\nLinking Road\nMumbai 400050", "\nThanks"],
  ])("%s%s%s", (before, address, after) => {
    expect(found(before + address + after)).toEqual([address]);
  });
});

describe("detectAddress ignores", () => {
  it.each([
    "MG Road pe bahut traffic hai",
    "Is there a branch in Delhi, Mumbai or Pune?",
    "Delhi, Mumbai, Pune, Jaipur me office hai kya?",
    "I live in Pune",
    "10 gram gold ka rate kya hai?",
    "flat 10% discount on processing fee",
    "home loan ka interest rate 8 percent hai",
    "Which career path is better?",
    "Is the stock market open today?",
    "address proof me kya chalega?",
    "mera address change karna hai",
    "Pincode 281004 me delivery hai?",
    "post office me account hai",
    "block 2 cards please",
    "Loan of 450000 for 24 months",
    "park my money in FD or RD?",
    "online shopping ke liye card chahiye",
    "मेरा पता बदलना है",
    "Delhi Metro line 2 kab start hogi?",
    "Delhi flight 12/08 confirm hai kya?",
    "T-20 match Mumbai me kab hai?",
    "a b c d e f",
    "",
  ])("%s", (text) => {
    expect(found(text)).toEqual([]);
  });
});

describe("together with other data", () => {
  const mask = (text: string) => redact(text, detect(text));

  it("keeps an address and a phone number apart", () => {
    expect(mask("Flat 9, Rose Villa, Pune 411001, 98765 43210")).toBe("<ADDRESS_1>, <PHONE_1>");
  });

  it("does not take the name before the address", () => {
    expect(mask("Asha Rao, 22 Tilak Path, Nashik 422001")).toBe("Asha Rao, <ADDRESS_1>");
  });
});

it("stays fast on a very long message", () => {
  const start = performance.now();
  detectAddress("flat 5, gandhi nagar, delhi ".repeat(3500));
  detectAddress("nagar ".repeat(16_000));
  detectAddress("no ".repeat(33_000));
  detectAddress("flat no no ".repeat(9000));
  detectAddress("a-".repeat(50_000));
  expect(performance.now() - start).toBeLessThan(2000);
});
