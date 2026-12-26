import { removeGaps } from "./gap.ts";
import type { EntityType } from "./types.ts";

/** TEXT is for text typed by the user that only looks like one of our placeholders. */
type PlaceholderType = EntityType | "TEXT";

/**
 * Makes different ways of writing the same value equal, so they get the same placeholder.
 * "abcde 1234 f" becomes "ABCDE1234F", and "+91 98765 43210" becomes "9876543210".
 */
function normalise(type: PlaceholderType, value: string): string {
  if (type === "TEXT") return value;
  // Hyphens and dots are a real part of an address: a-b@example.com is not ab@example.com.
  if (type === "EMAIL" || type === "UPI") return value.replace(/\s/g, "").toLowerCase();

  if (type === "NAME" || type === "ADDRESS") return value.replace(/\s+/g, " ").toLowerCase();

  const compact = removeGaps(value).toUpperCase();
  return type === "PHONE" ? compact.replace(/^(?:(?:\+|00)?91|0)(?=[0-9]{10}$)/, "") : compact;
}

/**
 * Remembers which real value each placeholder stands for, for one conversation.
 * The fields are private (#), so logging a vault or turning it into JSON shows no real values.
 */
export class Vault {
  #placeholders = new Map<string, string>();
  #values = new Map<string, string>();
  #counts = new Map<PlaceholderType, number>();

  /** Returns the placeholder for a value, and creates one the first time the value is seen. */
  hide(type: PlaceholderType, value: string): string {
    const key = `${type}:${normalise(type, value)}`;
    const existing = this.#placeholders.get(key);
    if (existing) return existing;

    const count = (this.#counts.get(type) ?? 0) + 1;
    const placeholder = `<${type}_${count}>`;
    this.#counts.set(type, count);
    this.#placeholders.set(key, placeholder);
    this.#values.set(placeholder, value);
    return placeholder;
  }

  /** Returns the real value, or undefined if this vault never created the placeholder. */
  reveal(placeholder: string): string | undefined {
    return this.#values.get(placeholder.toUpperCase());
  }
}
