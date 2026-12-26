import type { Finding } from "./types.ts";

// name@handle, such as "rahul@okaxis". If a dot and more letters follow, it is an email instead.
// Any handle is accepted, because a list of known handles would miss new ones.
const UPI = /(?<![A-Z0-9._-])[A-Z0-9._-]{2,}@[A-Z][A-Z0-9]+(?![A-Z0-9]|\.[A-Z]{2})/gi;

// The score is higher than a phone number's, so "9876543210@paytm" is a UPI ID.
export function detectUpi(text: string): Finding[] {
  return [...text.matchAll(UPI)].map((match) => ({
    type: "UPI",
    start: match.index,
    end: match.index + match[0].length,
    score: 0.95,
  }));
}
