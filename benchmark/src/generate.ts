import type { EntityType } from "@parda/detection";
import { createRandom, pick, type Random } from "./random.ts";
import * as fake from "./values.ts";

export const CATEGORIES = ["clean", "hinglish", "messy", "words", "names", "lookalike"] as const;
export type Category = (typeof CATEGORIES)[number];

/** NAME and ADDRESS have no detector yet, so the benchmark shows them as missed. */
export type LabelType = EntityType | "NAME" | "ADDRESS";
export type Label = { type: LabelType; start: number; end: number };
export type Message = { category: Category; text: string; labels: Label[] };

type Values = Partial<Record<LabelType, string>>;

/** Puts values into a template such as "Mera PAN {PAN} hai" and remembers where they went. */
export function fill(category: Category, template: string, values: Values): Message {
  const labels: Label[] = [];
  let text = "";
  let position = 0;

  for (const match of template.matchAll(/\{([A-Z]+)\}/g)) {
    const type = match[1] as LabelType;
    const value = values[type];
    if (value === undefined) throw new Error(`No value for ${type}`);

    text += template.slice(position, match.index);
    labels.push({ type, start: text.length, end: text.length + value.length });
    text += value;
    position = match.index + match[0].length;
  }
  return { category, text: text + template.slice(position), labels };
}

/** Values written the way most people write them. */
function usualValues(random: Random): Values {
  const pan = fake.pan(random);
  const phone = fake.phone(random);
  const aadhaar = fake.aadhaar(random);
  const card = fake.card(random);
  return {
    PAN: pick(random, [pan, pan.toLowerCase()]),
    PHONE: pick(random, [phone, fake.group(phone, [5, 5], " "), `+91 ${phone}`]),
    AADHAAR: pick(random, [aadhaar, fake.group(aadhaar, [4, 4, 4], " ")]),
    CARD: pick(random, [card, fake.group(card, [4, 4, 4, 4], " ")]),
    EMAIL: fake.email(random),
    UPI: fake.upi(random),
    NAME: fake.name(random),
    ADDRESS: fake.address(random),
  };
}

const CLEAN = [
  "My PAN is {PAN}.",
  "Please update my phone number to {PHONE}.",
  "My Aadhaar number is {AADHAAR}, please verify it.",
  "I paid with card {CARD} yesterday.",
  "Send the statement to {EMAIL}.",
  "You can send the refund to {UPI}",
  "PAN {PAN}, phone {PHONE}. What is my loan status?",
  "Contact me at {EMAIL} or {PHONE}",
];

const HINGLISH = [
  "Mera PAN {PAN} hai, loan status batao",
  "mera number {PHONE} hai, call karna",
  "bhai aadhaar {AADHAAR} hai, KYC kar do",
  "is card se payment nahi hua {CARD}",
  "statement {EMAIL} par bhej do",
  "refund {UPI} par bhej dena",
  "मेरा पैन {PAN} है और नंबर {PHONE} है",
  "aadhaar {AADHAAR}, aur phone {PHONE} note kar lo",
];

const NAMES = [
  "My name is {NAME} and I live at {ADDRESS}.",
  "Main {NAME}, {ADDRESS} se bol raha hoon",
  "{NAME} ka loan status batao",
  "mera address {ADDRESS} hai",
];

/** Unusual spacing, joined words, dots and typing mistakes. */
function messy(random: Random): Message {
  const pan = fake.pan(random);
  const phone = fake.phone(random);
  const aadhaar = fake.aadhaar(random);
  const card = fake.card(random);
  const email = fake.email(random);
  const upi = fake.upi(random);
  const lastDigit = Number(aadhaar.at(-1));
  const mistyped = aadhaar.slice(0, -1) + ((lastDigit + 1) % 10);

  const [template, values] = pick<[string, Values]>(random, [
    ["mera pan {PAN} hai", { PAN: fake.group(pan, [5, 4, 1], " ").toLowerCase() }],
    ["check karo {PAN}", { PAN: fake.group(pan, [5, 4, 1], "-") }],
    ["pan {PAN}hai", { PAN: pan }],
    ["PAN {PAN}", { PAN: [...pan].join(" ") }],
    ["call {PHONE}", { PHONE: fake.group(phone, [3, 3, 4], "-") }],
    ["call {PHONE}", { PHONE: fake.group(phone, [5, 5], ".") }],
    ["mob{PHONE}", { PHONE: phone }],
    ["{PHONE}pe call karo", { PHONE: phone }],
    ["aadhar {AADHAAR}", { AADHAAR: fake.group(aadhaar, [4, 4, 4], "-") }],
    ["aadhar {AADHAAR}", { AADHAAR: fake.group(aadhaar, [4, 4, 4], ".") }],
    ["aadhar {AADHAAR}", { AADHAAR: fake.group(mistyped, [4, 4, 4], " ") }],
    ["ye lo {AADHAAR}", { AADHAAR: fake.group(mistyped, [4, 4, 4], " ") }],
    ["card {CARD}", { CARD: fake.group(card, [4, 4, 4, 4], "-") }],
    ["card {CARD}", { CARD: fake.group(card, [4, 4, 4, 4], ".") }],
    ["mail {EMAIL}", { EMAIL: email.toUpperCase() }],
    ["mail {EMAIL}", { EMAIL: email.replace("@", " @ ") }],
    ["upi {UPI}", { UPI: upi.toUpperCase() }],
    ["upi {UPI}", { UPI: upi.replace("@", " @ ") }],
  ]);
  return fill("messy", template, values);
}

const ENGLISH = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const HINDI = ["zero", "ek", "do", "teen", "char", "paanch", "chhe", "saat", "aath", "nau"];

/** "9855" becomes "nau aath double paanch". */
function speak(value: string, words: string[]): string {
  return value.replace(/(\d)\1?/g, (match, digit: string) => {
    const word = words[Number(digit)]!;
    return `${match.length === 2 ? `double ${word}` : word} `;
  }).trim();
}

/** Numbers written in words or in Hindi digits. */
function words(random: Random): Message {
  const [type, value, template] = pick<["PHONE" | "AADHAAR", string, string]>(random, [
    ["PHONE", fake.phone(random), "mera number {PHONE} hai"],
    ["AADHAAR", fake.aadhaar(random), "aadhaar number {AADHAAR} hai"],
  ]);
  const written = pick(random, [
    speak(value, HINDI),
    speak(value, ENGLISH),
    `${speak(value.slice(0, 5), HINDI)} ${value.slice(5)}`,
    value.replace(/\d/g, (digit) => "०१२३४५६७८९"[Number(digit)]!),
  ]);
  return fill("words", template, { [type]: written });
}

/** Harmless messages. Anything hidden here is a mistake. */
function lookalike(random: Random): Message {
  const twelve = pick(random, [..."23456789"]) + fake.digits(random, 11);
  const sixteen = pick(random, [..."456"]) + fake.digits(random, 15);
  const text = pick(random, [
    `Order ${twelve} kab aayega?`,
    `Order ID ${fake.phone(random)} cancel karo`,
    `Transaction ID ${sixteen} failed`,
    `Ref no ${fake.group(sixteen, [4, 4, 4, 4], " ")}`,
    `Invoice INV${fake.digits(random, 10)} bhejo`,
    `Loan of ${fake.digits(random, 1)}50000 for 24 months`,
    "My salary is 60000-80000 per month",
    "Coupon HELLO2024X is not working",
    "since 2020 I have a loan with you",
    `Pincode 28${fake.digits(random, 4)} me delivery hai?`,
    "EMI 05/01/2027 ko katega kya?",
    "loan status batao please",
    "What documents do I need for a home loan?",
    "interest rate kitna hai, 10.5 ya 11?",
  ]);
  return fill("lookalike", text, {});
}

/** Builds the whole exam, with the same number of messages in each category. */
export function generate(seed: number, perCategory: number): Message[] {
  const random = createRandom(seed);
  const makers: Record<Category, () => Message> = {
    clean: () => fill("clean", pick(random, CLEAN), usualValues(random)),
    hinglish: () => fill("hinglish", pick(random, HINGLISH), usualValues(random)),
    messy: () => messy(random),
    words: () => words(random),
    names: () => fill("names", pick(random, NAMES), usualValues(random)),
    lookalike: () => lookalike(random),
  };
  return CATEGORIES.flatMap((category) => Array.from({ length: perCategory }, makers[category]));
}
