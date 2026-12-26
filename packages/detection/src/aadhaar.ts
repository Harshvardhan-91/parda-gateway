import { GAP, removeGaps } from "./gap.ts";
import type { Finding } from "./types.ts";
import { hasValidChecksum } from "./verhoeff.ts";

// 12 digits in groups of 4, not starting with 0 or 1, with small gaps allowed between groups.
// (?=...) looks ahead without using up the text, so in "4521 2345 6789 0124" we also try
// starting from the second group and don't miss the real number.
const AADHAAR = new RegExp(
  `(?<![A-Z0-9+])(?=([2-9][0-9]{3}${GAP}[0-9]{4}${GAP}[0-9]{4})(?![0-9]))`,
  "gi",
);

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
