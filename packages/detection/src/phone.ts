import type { Finding } from "./types.ts";

// An Indian mobile number: an optional +91, 0091, 91 or 0, then 10 digits starting with 6 to 9.
// [\s-]{0,3} allows a small gap between digits: "98765 43210" or "98765-43210".
// It must not be part of a longer number or a code such as "ORD9876543210".
const PHONE =
  /(?<![A-Z0-9])(?:(?:\+|00)?91[\s-]{0,3}|0[\s-]{0,3})?[6-9](?:[\s-]{0,3}[0-9]){9}(?![0-9])/gi;

export function detectPhone(text: string): Finding[] {
  return [...text.matchAll(PHONE)].map((match) => ({
    type: "PHONE",
    start: match.index,
    end: match.index + match[0].length,
    score: 0.9,
  }));
}
