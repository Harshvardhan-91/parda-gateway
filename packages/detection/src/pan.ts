import { WIDE_GAP } from "./gap.ts";
import type { Finding } from "./types.ts";

// Five letters, four digits, one letter: "ABCDE1234F", "ABCDE 1234 F" or "ABCDE-1234-F".
const NORMAL = `[A-Z]{5}${WIDE_GAP}[0-9]{4}${WIDE_GAP}[A-Z]`;
// The same with a gap between every character: "A B C D E 1 2 3 4 F".
const SPACED_OUT = "[A-Z](?:[ .-][A-Z]){4}(?:[ .-][0-9]){4}[ .-][A-Z]";
// Letters said one by one, then the digits: "D S A P N 6180 E".
const SPACED_LETTERS = `[A-Z](?:[ .-][A-Z]){4}${WIDE_GAP}[0-9]{4}${WIDE_GAP}[A-Z]`;

// It must not start inside a longer code, but the word "pan" may be joined to it.
// We don't use \b because it treats "_" as a letter and would miss "PAN_ABCDE1234F".
const START = "(?:(?<![A-Z0-9])|(?<=(?<![A-Z0-9])pan))";
const PAN = new RegExp(`${START}(?:${NORMAL}|${SPACED_OUT}|${SPACED_LETTERS})(?![0-9])`, "giu");

const MENTIONS_PAN = /(?<![A-Z])pan(?![A-Z])|पैन/i;

/** Decides if text with the shape of a PAN really is one. `next` is the character after it. */
function isLikelyPan(value: string, next: string, text: string): boolean {
  const isCapitals = value === value.toUpperCase();
  const mentioned = MENTIONS_PAN.test(text);

  // A word is joined after it. "ABCDE1234Fhai" is a PAN, but "HELLO2024XYZ" is a product code.
  if (/[A-Z]/i.test(next)) {
    const hasGap = /[^A-Z0-9]/i.test(value);
    return !hasGap && (mentioned || (isCapitals && /[a-z]/.test(next)));
  }

  // Normal text like "since 2020 I" also has the shape of a PAN once gaps are allowed.
  return !/[^A-Z0-9.-]/i.test(value) || isCapitals || mentioned;
}

export function detectPan(text: string): Finding[] {
  return [...text.matchAll(PAN)]
    .filter((match) => isLikelyPan(match[0], text[match.index + match[0].length] ?? "", text))
    .map((match) => ({
      type: "PAN",
      start: match.index,
      end: match.index + match[0].length,
      score: 0.9,
    }));
}
