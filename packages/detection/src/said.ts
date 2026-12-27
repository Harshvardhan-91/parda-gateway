import type { Finding } from "./types.ts";

// People say an email or a UPI ID in words: "ritu dot chawla at gmail dot com".
// Those words are turned into the usual symbols, the usual detectors run on that, and each
// finding is moved back to the words it came from.

const WORD = /[A-Za-z0-9]+/g;
const JOINERS = new Set(["dot", "underscore", "dash", "hyphen"]);
const SYMBOLS = new Map([
  ["dot", "."],
  ["underscore", "_"],
  ["dash", "-"],
  ["hyphen", "-"],
]);
const DIGITS = new Map(
  ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"].map((word, digit) => [
    word,
    String(digit),
  ]),
);
const TENS = new Map(
  ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"].map((word, i) => [
    word,
    (i + 2) * 10,
  ]),
);
const HANDLES = new Set(["okaxis", "okhdfcbank", "okicici", "oksbi", "ybl", "ibl", "axl", "apl", "paytm", "ptsbi"]);
// Words that are never part of the name before "at".
const STOP = new Set(
  (
    "the a an my mera meri your is hai to for on in of and or please send mail email write " +
    "kar dijiye likh do this that it its id upi pay"
  ).split(" "),
);
const MAILBOX = new Set([
  "gmail",
  "yahoo",
  "outlook",
  "hotmail",
  "rediffmail",
  "icloud",
  "protonmail",
  "live",
  "ymail",
]);

type Token = { word: string; start: number; end: number };
/** One character of the rewritten text, and where it came from. */
type Part = { start: number; end: number };

const lower = (token: Token) => token.word.toLowerCase();

function tokens(text: string): Token[] {
  return [...text.matchAll(WORD)].map((match) => ({
    word: match[0],
    start: match.index,
    end: match.index + match[0].length,
  }));
}

const spaced = (text: string, a: Token, b: Token) => /^ +$/.test(text.slice(a.end, b.start));

/** The name before "at", as symbols and letters, with the place of each character. */
function readName(text: string, words: Token[], at: number): { rewritten: string; parts: Part[] } | undefined {
  let first = at;
  while (first > 0 && at - first < 8) {
    const word = words[first - 1]!;
    if (!spaced(text, word, words[first]!) || STOP.has(lower(word))) break;
    if (!JOINERS.has(lower(word)) && !DIGITS.has(lower(word)) && !TENS.has(lower(word)) && !/^[a-z0-9]+$/i.test(word.word)) {
      break;
    }
    first -= 1;
  }
  // A name does not start with "dot" or a digit word alone with nothing else.
  while (first < at && (JOINERS.has(lower(words[first]!)) || STOP.has(lower(words[first]!)))) first += 1;
  if (first >= at) return undefined;

  let rewritten = "";
  const parts: Part[] = [];
  const add = (piece: string, token: Token, last: Token = token) => {
    for (const _ of piece) parts.push({ start: token.start, end: last.end });
    rewritten += piece;
  };

  for (let i = first; i < at; i += 1) {
    const word = lower(words[i]!);
    const symbol = SYMBOLS.get(word);
    if (symbol) {
      add(symbol, words[i]!);
      continue;
    }
    const tens = TENS.get(word);
    const next = words[i + 1];
    const unit = next && i + 1 < at && spaced(text, words[i]!, next) ? DIGITS.get(lower(next)) : undefined;
    if (tens !== undefined && unit && unit !== "0") {
      add(String(tens + Number(unit)), words[i]!, next);
      i += 1;
      continue;
    }
    add(DIGITS.get(word) ?? words[i]!.word, words[i]!);
  }
  return { rewritten, parts };
}

/** The domain after "at": "gmail dot com", "yahoo dot co dot in", or a UPI handle. */
function readDomain(
  text: string,
  words: Token[],
  at: number,
  nameHasJoiner: boolean,
): { rewritten: string; parts: Part[]; next: number } | undefined {
  const handle = words[at + 1];
  if (!handle || !spaced(text, words[at]!, handle)) return undefined;

  if (HANDLES.has(lower(handle)) && (!words[at + 2] || lower(words[at + 2]!) !== "dot")) {
    return {
      rewritten: `@${handle.word}`,
      parts: Array.from({ length: handle.word.length + 1 }, () => ({ start: handle.start, end: handle.end })),
      next: at + 2,
    };
  }

  const labels: Token[] = [];
  let i = at + 1;
  while (i < words.length && labels.length < 4) {
    if (labels.length > 0 && !spaced(text, words[i - 1]!, words[i]!)) break;
    if (lower(words[i]!) === "dot") {
      if (labels.length === 0 || i + 1 >= words.length || lower(words[i + 1]!) === "dot") break;
      i += 1;
      continue;
    }
    if (!/^[a-z]{2,}$/i.test(words[i]!.word)) break;
    // A label must follow "dot", except the first one right after "at".
    if (labels.length > 0 && lower(words[i - 1]!) !== "dot") break;
    labels.push(words[i]!);
    i += 1;
  }
  if (labels.length < 2 || !/^[a-z]{2,}$/i.test(labels.at(-1)!.word)) return undefined;
  // "at home dot com" is a normal sentence. A said email needs a known mailbox, or "dot" in the name.
  if (!MAILBOX.has(lower(labels[0]!)) && !nameHasJoiner) return undefined;

  let rewritten = "@";
  const parts: Part[] = [{ start: handle.start, end: handle.end }];
  labels.forEach((label, n) => {
    if (n > 0) {
      rewritten += ".";
      parts.push({ start: label.start, end: label.end });
    }
    rewritten += label.word;
    for (const _ of label.word) parts.push({ start: label.start, end: label.end });
  });
  return { rewritten, parts, next: i };
}

/**
 * Finds emails and UPI IDs that were said in words.
 * `detectAll` is the usual set of detectors, and must not call this function again.
 */
export function detectSaid(text: string, detectAll: (text: string) => Finding[]): Finding[] {
  const words = tokens(text);
  const findings: Finding[] = [];

  for (let at = 1; at < words.length - 1; at += 1) {
    if (lower(words[at]!) !== "at") continue;
    const name = readName(text, words, at);
    const nameWords = words.slice(0, at).map(lower);
    const domain = readDomain(text, words, at, nameWords.some((word) => JOINERS.has(word)));
    if (!name || !domain) continue;

    const rewritten = name.rewritten + domain.rewritten;
    const parts = [
      ...name.parts,
      // "@" belongs to the word "at".
      { start: words[at]!.start, end: words[at]!.end },
      ...domain.parts.slice(1),
    ];
    // The "@" was counted in the name rewrite? No: the name has no @. domain.rewritten starts with @.
    for (const finding of detectAll(rewritten)) {
      const first = parts[finding.start];
      const last = parts[finding.end - 1];
      if (!first || !last) continue;
      // Hide the original words, from the first word of the name to the last word of the domain.
      findings.push({ ...finding, start: first.start, end: last.end });
    }
  }
  return findings;
}
