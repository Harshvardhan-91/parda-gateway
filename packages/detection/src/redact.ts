import { removeGaps } from "./gap.ts";
import type { EntityType, Finding } from "./types.ts";

/**
 * Makes different ways of writing the same value equal, so they get the same placeholder.
 * "abcde 1234 f" becomes "ABCDE1234F", and "+91 98765 43210" becomes "9876543210".
 */
function normalise(type: EntityType, value: string): string {
  // Hyphens and dots are a real part of an address: a-b@example.com is not ab@example.com.
  if (type === "EMAIL" || type === "UPI") return value.replace(/\s/g, "").toLowerCase();

  const compact = removeGaps(value).toUpperCase();
  return type === "PHONE" ? compact.slice(-10) : compact;
}

/** Replaces each finding in the text with a placeholder such as <PAN_1> or <PHONE_1>. */
export function redact(text: string, findings: Finding[]): string {
  const sorted = [...findings].sort((a, b) => a.start - b.start);
  const placeholders = new Map<string, string>();
  const counts = new Map<EntityType, number>();
  let output = "";
  let position = 0;

  for (const { type, start, end } of sorted) {
    // Stop instead of guessing, so a mistake here can't leak part of a value.
    if (start < position) throw new Error("Findings overlap");

    const key = `${type}:${normalise(type, text.slice(start, end))}`;
    let placeholder = placeholders.get(key);
    if (!placeholder) {
      const count = (counts.get(type) ?? 0) + 1;
      counts.set(type, count);
      placeholder = `<${type}_${count}>`;
      placeholders.set(key, placeholder);
    }

    output += text.slice(position, start) + placeholder;
    position = end;
  }

  return output + text.slice(position);
}
