import type { Finding } from "./types.ts";

// name@handle, such as "rahul@okaxis". If a dot and more letters follow, it is an email instead.
// Any handle is accepted, because a list of known handles would miss new ones.
const UPI =
  /(?<![A-Z0-9._-])[A-Z0-9._-]{2,} {0,3}@ {0,3}[A-Z][A-Z0-9]+(?![A-Z0-9]|\.[A-Z]{2})/gi;

const MENTIONS_UPI = /(?<![A-Z])upi(?![A-Z])/i;
const KNOWN_HANDLE = /@ *(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|apl)$/i;

/** With spaces, "meet me @ office" has the same shape, so we need another sign that it is UPI. */
function isLikelyUpi(value: string, text: string): boolean {
  return !value.includes(" ") || KNOWN_HANDLE.test(value) || MENTIONS_UPI.test(text);
}

// The score is higher than a phone number's, so "9876543210@paytm" is a UPI ID.
export function detectUpi(text: string): Finding[] {
  return [...text.matchAll(UPI)]
    .filter((match) => isLikelyUpi(match[0], text))
    .map((match) => ({
      type: "UPI",
      start: match.index,
      end: match.index + match[0].length,
      score: 0.95,
    }));
}
