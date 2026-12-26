import type { Finding } from "./types.ts";

// name@domain.ending, such as "rahul@example.com". The dot and ending make it an email.
const EMAIL = /(?<![A-Z0-9._%+-])[A-Z0-9._%+-]+@(?:[A-Z0-9-]+\.)+[A-Z]{2,}/gi;

export function detectEmail(text: string): Finding[] {
  return [...text.matchAll(EMAIL)].map((match) => ({
    type: "EMAIL",
    start: match.index,
    end: match.index + match[0].length,
    score: 0.98,
  }));
}
