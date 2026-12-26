import type { Finding } from "./types.ts";

/** Makes "abcde 1234 f" and "ABCDE-1234-F" equal, so the same PAN gets the same placeholder. */
function normalise(value: string): string {
  return value.replace(/[\s-]/g, "").toUpperCase();
}

/** Replaces each finding in the text with a placeholder such as <PAN_1>. */
export function redact(text: string, findings: Finding[]): string {
  const sorted = [...findings].sort((a, b) => a.start - b.start);
  const placeholders = new Map<string, string>();
  let output = "";
  let position = 0;

  for (const { type, start, end } of sorted) {
    // Stop instead of guessing, so a mistake here can't leak part of a value.
    if (start < position) throw new Error("Findings overlap");

    const value = normalise(text.slice(start, end));
    let placeholder = placeholders.get(value);
    if (!placeholder) {
      placeholder = `<${type}_${placeholders.size + 1}>`;
      placeholders.set(value, placeholder);
    }

    output += text.slice(position, start) + placeholder;
    position = end;
  }

  return output + text.slice(position);
}
