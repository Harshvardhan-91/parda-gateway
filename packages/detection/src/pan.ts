import type { Finding } from "./types.ts";

// Five letters, four digits, one letter, and not part of a longer code.
// We don't use \b because it treats "_" as a letter and would miss "PAN_ABCDE1234F".
const PAN = /(?<![A-Z0-9])[A-Z]{5}[0-9]{4}[A-Z](?![A-Z0-9])/gi;

export function detectPan(text: string): Finding[] {
  return [...text.matchAll(PAN)].map((match) => ({
    type: "PAN",
    start: match.index,
    end: match.index + match[0].length,
    score: 0.9,
  }));
}
