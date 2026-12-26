import type { Finding } from "./types.ts";
import { Vault } from "./vault.ts";

// Text that looks like one of our placeholders, such as <PAN_1>.
const PLACEHOLDER = /<[A-Z]+_[0-9]+>/gi;

/**
 * Finds placeholders the user typed. We hide these too. Otherwise restore() would think they
 * are ours and swap them for a real value.
 */
function findTypedPlaceholders(text: string, findings: Finding[]) {
  return [...text.matchAll(PLACEHOLDER)]
    .map((match) => ({
      type: "TEXT" as const,
      start: match.index,
      end: match.index + match[0].length,
    }))
    .filter((typed) => !findings.some((f) => f.start < typed.end && typed.start < f.end));
}

/**
 * Replaces each finding in the text with a placeholder such as <PAN_1> or <PHONE_1>.
 * Pass the same vault for every message in a conversation to restore the values later.
 */
export function redact(text: string, findings: Finding[], vault = new Vault()): string {
  const parts = [...findings, ...findTypedPlaceholders(text, findings)].sort(
    (a, b) => a.start - b.start,
  );
  let output = "";
  let position = 0;

  for (const { type, start, end } of parts) {
    // Stop instead of guessing, so a mistake here can't leak part of a value.
    if (start < position) throw new Error("Findings overlap");

    output += text.slice(position, start) + vault.hide(type, text.slice(start, end));
    position = end;
  }
  return output + text.slice(position);
}

/** Puts the real values back. Placeholders the vault doesn't know are left unchanged. */
export function restore(text: string, vault: Vault): string {
  return text.replace(PLACEHOLDER, (placeholder) => vault.reveal(placeholder) ?? placeholder);
}
