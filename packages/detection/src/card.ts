import { removeGaps, WIDE_GAP } from "./gap.ts";
import { passesLuhn } from "./luhn.ts";
import type { Finding } from "./types.ts";

// The three ways a card number is usually written, with gaps allowed between groups.
const FOUR_GROUPS = `[2-68][0-9]{3}${WIDE_GAP}[0-9]{4}${WIDE_GAP}[0-9]{4}${WIDE_GAP}[0-9]{4}`;
const AMEX = `3[47][0-9]{2}${WIDE_GAP}[0-9]{6}${WIDE_GAP}[0-9]{5}`;
const NO_GAPS = "[2-68][0-9]{12,18}";

// These words may be joined to it: "card4312 7330 0484 4701", "no5221-...". Other words, such as
// "Order", stay in front, because a long number after them is often an ID.
const CARD_WORD = "(?:cardnumber|card|cc|no)";
const START = `(?:(?<![A-Za-z0-9])|(?<=(?<![A-Za-z0-9])${CARD_WORD}))`;

// (?=...) looks ahead without using up the text, so digits before a card can't hide it.
const CARD = new RegExp(`${START}(?=(${FOUR_GROUPS}|${AMEX}|${NO_GAPS})(?![0-9]))`, "giu");

const MENTIONS_CARD = /(?<![A-Z])cards?(?![A-Z])|कार्ड/i;

/**
 * A correct check digit counts as a card. A wrong one counts only if the message mentions a
 * card, because it is probably a real number with a typing mistake.
 * Findings can overlap each other. detect() merges them.
 */
export function detectCard(text: string): Finding[] {
  const mentioned = MENTIONS_CARD.test(text);
  const findings: Finding[] = [];

  for (const match of text.matchAll(CARD)) {
    const value = match[1]!;
    const valid = passesLuhn(removeGaps(value));
    if (!valid && !mentioned) continue;

    findings.push({
      type: "CARD",
      start: match.index,
      end: match.index + value.length,
      // Higher than Aadhaar, because the first 12 digits of a card can look like an Aadhaar.
      score: valid ? 0.97 : 0.6,
    });
  }
  return findings;
}
