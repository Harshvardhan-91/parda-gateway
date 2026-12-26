import { GAP } from "./gap.ts";
import type { Finding } from "./types.ts";

// It must not be part of a longer number or a code such as "ORD9876543210",
// but a word that means phone may be joined to it: "mob9876543210".
const PHONE_WORD = "(?:mobile|mob|phone|ph|number|no|call|contact|tel)";
const START = `(?:(?<![A-Z0-9])|(?<=(?<![A-Z0-9])${PHONE_WORD}))`;

// An Indian mobile number: an optional +91, 0091, 91 or 0, then 10 digits starting with 6 to 9.
const PREFIX = `(?:(?:\\+|00)?91${GAP}|0${GAP})?`;
const PHONE = new RegExp(`${START}${PREFIX}[6-9](?:${GAP}[0-9]){9}(?![0-9])`, "gi");

export function detectPhone(text: string): Finding[] {
  return [...text.matchAll(PHONE)].map((match) => ({
    type: "PHONE",
    start: match.index,
    end: match.index + match[0].length,
    score: 0.9,
  }));
}
