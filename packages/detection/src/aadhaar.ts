import { removeGaps, WIDE_GAP } from "./gap.ts";
import { AFTER_JOINED_WORD } from "./joined-word.ts";
import type { Finding } from "./types.ts";
import { hasValidChecksum } from "./verhoeff.ts";

// A word may be joined to it: "aadhaar234567890124".
const START = `(?:(?<![A-Za-z0-9+])|${AFTER_JOINED_WORD}|(?<=(?<![A-Za-z0-9])AA?DH?AA?R))`;

// 12 digits, not starting with 0 or 1, in groups of 4-4-4 or 4-6-2, with gaps allowed.
// (?=...) looks ahead without using up the text, so in "4521 2345 6789 0124" we also try
// starting from the second group and don't miss the real number.
const GROUPS = `[2-9][0-9]{3}(?:${WIDE_GAP}[0-9]{4}${WIDE_GAP}[0-9]{4}|${WIDE_GAP}[0-9]{6}${WIDE_GAP}[0-9]{2})`;
const AADHAAR = new RegExp(`${START}(?=(${GROUPS})(?![0-9]))`, "gu");

const MENTIONS_AADHAAR = /aa?dh?aa?r|आधार/i;

/**
 * A correct check digit counts as Aadhaar. A wrong one counts only if the message mentions
 * Aadhaar, because it is probably a real number with a typing mistake.
 * Findings can overlap each other. detect() merges them.
 */
export function detectAadhaar(text: string): Finding[] {
  const mentioned = MENTIONS_AADHAAR.test(text);
  const findings: Finding[] = [];

  for (const match of text.matchAll(AADHAAR)) {
    const value = match[1]!;
    const valid = hasValidChecksum(removeGaps(value));
    if (!valid && !mentioned) continue;

    findings.push({
      type: "AADHAAR",
      start: match.index,
      end: match.index + value.length,
      score: valid ? 0.95 : 0.6,
    });
  }
  return findings;
}
