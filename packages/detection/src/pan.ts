import type { Finding } from "./types.ts";

// Five letters, four digits, one letter, and not part of a longer code.
// [\s-]{0,3} allows a small gap between the parts: "ABCDE 1234 F" or "ABCDE-1234-F".
// We don't use \b because it treats "_" as a letter and would miss "PAN_ABCDE1234F".
const PAN = /(?<![A-Z0-9])[A-Z]{5}[\s-]{0,3}[0-9]{4}[\s-]{0,3}[A-Z](?![A-Z0-9])/gi;

const MENTIONS_PAN = /(?<![A-Z])pan(?![A-Z])|पैन/i;

/**
 * With spaces allowed, normal text like "since 2020 I" also has the shape of a PAN.
 * So a match with spaces counts only if it is in capitals or the message mentions PAN.
 */
function isLikelyPan(value: string, text: string): boolean {
  const hasSpace = /\s/.test(value);
  const isCapitals = value === value.toUpperCase();
  return !hasSpace || isCapitals || MENTIONS_PAN.test(text);
}

export function detectPan(text: string): Finding[] {
  return [...text.matchAll(PAN)]
    .filter((match) => isLikelyPan(match[0], text))
    .map((match) => ({
      type: "PAN",
      start: match.index,
      end: match.index + match[0].length,
      score: 0.9,
    }));
}
