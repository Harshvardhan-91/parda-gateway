import { describe, expect, it } from "vitest";
import { detect, findSplitNumbers, redact, restore, Vault } from "../src/index.ts";

// All numbers here are made up. Lines that start with "AI:" are replies from the AI.

function hideChat(lines: string[]) {
  const messages = lines.map((line) => ({
    text: line.replace(/^AI: /, ""),
    isUser: !line.startsWith("AI: "),
  }));
  const vault = new Vault();
  const found = messages.map(({ text }) => detect(text));
  const findings = findSplitNumbers(messages, found, vault);
  return { hidden: messages.map(({ text }, i) => redact(text, findings[i]!, vault)), vault };
}

const hide = (...lines: string[]) => hideChat(lines).hidden;

describe("hides every piece of a split number", () => {
  it.each([
    ["phone", ["mera number 98765", "43210"], ["mera number <PHONE_1>", "<PHONE_1>"]],
    [
      "phone, with the AI in between",
      ["my phone is 98765", "AI: What comes next?", "43210"],
      ["my phone is <PHONE_1>", "What comes next?", "<PHONE_1>"],
    ],
    [
      "phone in three parts",
      ["call me on 987", "654", "then 3210"],
      ["call me on <PHONE_1>", "<PHONE_1>", "then <PHONE_1>"],
    ],
    [
      "phone described by its start and end",
      ["my number starts with 98111", "and ends with 22333"],
      ["my number starts with <PHONE_1>", "and ends with <PHONE_1>"],
    ],
    [
      "phone after words like oh and no",
      ["reach me at 91919", "AI: Looks incomplete.", "oh, 82828"],
      ["reach me at <PHONE_1>", "Looks incomplete.", "oh, <PHONE_1>"],
    ],
    ["phone with only digits", ["98765", "43210"], ["<PHONE_1>", "<PHONE_1>"]],
    [
      "phone with another number in the message",
      ["pehle 5 digit 98765", "baaki ke 5 digit 43210 hai"],
      ["pehle 5 digit <PHONE_1>", "baaki ke 5 digit <PHONE_1> hai"],
    ],
    [
      "phone with a message in between",
      ["mera number 98765", "ek minute ruko", "43210 likh do"],
      ["mera number <PHONE_1>", "ek minute ruko", "<PHONE_1> likh do"],
    ],
    [
      "phone in words",
      ["mera number nau aath saat chhe paanch", "chaar teen do ek shunya"],
      ["mera number <PHONE_1>", "<PHONE_1>"],
    ],
    ["phone in Hindi digits", ["मेरा नंबर ९८७६५", "४३२१०"], ["मेरा नंबर <PHONE_1>", "<PHONE_1>"]],
    [
      "Aadhaar",
      ["aadhaar 2345 6789", "AI: Baaki digits?", "0124"],
      ["aadhaar <AADHAAR_1>", "Baaki digits?", "<AADHAAR_1>"],
    ],
    [
      "Aadhaar with a typing mistake",
      ["mera aadhaar 2345 6789", "0125"],
      ["mera aadhaar <AADHAAR_1>", "<AADHAAR_1>"],
    ],
    ["card", ["card number 4111 1111", "1111 1111"], ["card number <CARD_1>", "<CARD_1>"]],
    ["PAN", ["mera pan ABCDE", "1234F"], ["mera pan <PAN_1>", "<PAN_1>"]],
    ["PAN in small letters", ["pan abcde1234", "f"], ["pan <PAN_1>", "<PAN_1>"]],
  ])("%s", (_name, lines, expected) => {
    expect(hide(...lines)).toEqual(expected);
  });

  it("also where the AI or the user repeats a piece", () => {
    expect(
      hide("mera number 98765", "AI: 98765 likh liya, aage?", "43210", "AI: Last digits 3210, sahi?"),
    ).toEqual([
      "mera number <PHONE_1>",
      "<PHONE_1> likh liya, aage?",
      "<PHONE_1>",
      "Last digits <PHONE_1>, sahi?",
    ]);
  });
});

describe("puts it back", () => {
  it("as the full number", () => {
    const { vault } = hideChat(["mera number 98765", "43210"]);
    expect(restore("<PHONE_1> save ho gaya", vault)).toBe("9876543210 save ho gaya");
  });

  it("with the same placeholder as the number written in one go", () => {
    expect(hide("mera number 98765", "43210", "yaani 98765 43210")[2]).toBe("yaani <PHONE_1>");
  });
});

describe("does not join", () => {
  it.each([
    ["amounts", ["loan 90000 chahiye", "salary 45000 hai"]],
    ["amounts after a word like number", ["mera number update karo", "loan 90000", "salary 45000"]],
    ["short answers to questions about money", ["AI: Loan amount?", "90000", "AI: Monthly salary?", "45000"]],
    ["amounts with commas", ["number batao, 90,000", "45,000"]],
    ["an order number", ["order number 98765", "43210"]],
    ["parts of a code", ["mera number ORD98765", "43210"]],
    ["digits that are too few or too many", ["mera number 98765", "4321"]],
    ["digits that can't start a phone number", ["mera number 18765", "43210"]],
    ["pieces that are far apart", ["mera number 98765", "ok", "haan", "acha", "theek", "43210"]],
    ["pieces that came from the AI", ["AI: number 98765", "AI: 43210"]],
    ["maths", ["8000 + 9000", "120000 / 4"]],
    ["years", ["2024 ka data", "2025 ka data", "2026 ka data"]],
    ["words", ["pan card chahiye", "hello", "5 min"]],
  ])("%s", (_name, lines) => {
    expect(hide(...lines)).toEqual(lines.map((line) => line.replace(/^AI: /, "")));
  });
});

// The gateway accepts up to 100 KB, and these are about as big as that allows.
it("stays fast on the longest chats", () => {
  const start = performance.now();
  hide(...Array.from({ length: 1800 }, () => "number 98 76 a 12 b 34 c 5"));
  hide(...Array.from({ length: 3300 }, () => "7"));
  hide("number " + "98 a ".repeat(10_000), "number " + "12 b ".repeat(10_000));
  expect(performance.now() - start).toBeLessThan(3000);
});
