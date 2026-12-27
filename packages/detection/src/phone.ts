import { GAP, WIDE_GAP } from "./gap.ts";
import { AFTER_JOINED_WORD } from "./joined-word.ts";
import type { Finding } from "./types.ts";

// It must not be part of a longer number or a code such as "ORD9876543210",
// but a word may be joined to it: "karo9876543210". In capital letters only these words may.
const PHONE_WORD = "(?:MOBILE|MOB|PHONE|PH|NUMBER|NO|CALL|CONTACT|TEL)";
const START = `(?:(?<![A-Za-z0-9])|${AFTER_JOINED_WORD}|(?<=(?<![A-Za-z0-9])${PHONE_WORD}))`;

// An Indian mobile number: an optional +91, 0091, 91 or 0, then 10 digits starting with 6 to 9.
const PREFIX = `(?:(?:\\+|00)?91${GAP}|0${GAP})?`;
const PHONE = `${PREFIX}[6-9](?:${GAP}[0-9]){9}`;

// With other things in between, such as "98765 / 43210", only the usual groups count.
const WIDE_PREFIX = `(?:(?:\\+|00)?91${WIDE_GAP}|0${WIDE_GAP})?`;
const group = (length: number) => `[0-9]{${length}}`;
const HALVES = `${group(4)}${WIDE_GAP}${group(5)}`;
// "799, 899, 1099" is more likely a list of prices, so a comma does not count here.
const NO_COMMA = `(?!\\s?,)${WIDE_GAP}`;
const UNEVEN = [
  [2, 3, 4],
  [2, 4, 3],
  [3, 3, 3],
  [1, 4, 4],
  [3, 6],
  [5, 4],
].map((lengths) => lengths.map(group).join(NO_COMMA));
// "98*76*54*32*10" and "9*8*7*6*5*4*3*2*1*0". The separator must stay the same, because
// "98.76.54.32:80" is the address of a server.
const SOME_GAP = WIDE_GAP.replace("{0,6}", "{1,6}");
const PAIRS = `${group(1)}(?<pair>${SOME_GAP})${group(2)}(?:\\k<pair>${group(2)}){3}`;
const SINGLES = `(?<single>${SOME_GAP})${group(1)}(?:\\k<single>${group(1)}){8}`;
const WIDE_PHONE = `${WIDE_PREFIX}[6-9](?:${[HALVES, ...UNEVEN, PAIRS, SINGLES].join("|")})`;

const ANY_PHONE = new RegExp(`${START}(?:${PHONE}|${WIDE_PHONE})(?![0-9])`, "gu");

/** "60000-80000" has the shape of a phone number, but it is a range such as a salary. */
const ROUND_RANGE = /^[0-9]{2}000[^0-9]+[0-9]{2}000$/;

export function detectPhone(text: string): Finding[] {
  return [...text.matchAll(ANY_PHONE)]
    .filter((match) => !ROUND_RANGE.test(match[0]))
    .map((match) => ({
      type: "PHONE",
      start: match.index,
      end: match.index + match[0].length,
      score: 0.9,
    }));
}
