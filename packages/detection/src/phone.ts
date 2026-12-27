import { GAP } from "./gap.ts";
import { AFTER_JOINED_WORD } from "./joined-word.ts";
import type { Finding } from "./types.ts";

// It must not be part of a longer number or a code such as "ORD9876543210",
// but a word may be joined to it: "karo9876543210". In capital letters only these words may.
const PHONE_WORD = "(?:MOBILE|MOB|PHONE|PH|NUMBER|NO|CALL|CONTACT|TEL)";
const START = `(?:(?<![A-Za-z0-9])|${AFTER_JOINED_WORD}|(?<=(?<![A-Za-z0-9])${PHONE_WORD}))`;

// An Indian mobile number: an optional +91, 0091, 91 or 0, then 10 digits starting with 6 to 9.
const PREFIX = `(?:(?:\\+|00)?91${GAP}|0${GAP})?`;
const PHONE = new RegExp(`${START}${PREFIX}[6-9](?:${GAP}[0-9]){9}(?![0-9])`, "g");

/** "60000-80000" has the shape of a phone number, but it is a range such as a salary. */
const ROUND_RANGE = /^[0-9]{2}000[\s-]{1,3}[0-9]{2}000$/;

export function detectPhone(text: string): Finding[] {
  return [...text.matchAll(PHONE)]
    .filter((match) => !ROUND_RANGE.test(match[0]))
    .map((match) => ({
      type: "PHONE",
      start: match.index,
      end: match.index + match[0].length,
      score: 0.9,
    }));
}
