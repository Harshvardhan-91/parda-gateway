import { removeGaps } from "./gap.ts";
import { removeInvisible } from "./invisible.ts";
import { readWords } from "./name-words.ts";
import type { EntityType } from "./types.ts";

/** TEXT is for text typed by the user that only looks like one of our placeholders. */
type PlaceholderType = EntityType | "TEXT";

/**
 * Makes different ways of writing the same value equal, so they get the same placeholder.
 * "abcde 1234 f" becomes "ABCDE1234F", and "+91 98765 43210" becomes "9876543210".
 */
function normalise(type: PlaceholderType, original: string): string {
  if (type === "TEXT") return original;
  const value = removeInvisible(original);
  // Hyphens and dots are a real part of an address: a-b@example.com is not ab@example.com.
  if (type === "EMAIL" || type === "UPI") return value.replace(/\s/g, "").toLowerCase();

  if (type === "NAME" || type === "ADDRESS") return value.replace(/\s+/g, " ").toLowerCase();

  const compact = removeGaps(value).toUpperCase();
  return type === "PHONE" ? compact.replace(/^(?:(?:00)?91|0)(?=[0-9]{10}$)/, "") : compact;
}

/**
 * Remembers which real value each placeholder stands for, for one conversation.
 * The fields are private (#), so logging a vault or turning it into JSON shows no real values.
 */
export class Vault {
  #placeholders = new Map<string, string>();
  #values = new Map<string, string>();
  #counts = new Map<PlaceholderType, number>();
  /** For each word of a name, the placeholders of the names that contain it. */
  #nameWords = new Map<string, Set<string>>();

  /** Returns the placeholder for a value, and creates one the first time the value is seen. */
  hide(type: PlaceholderType, value: string): string {
    const key = `${type}:${normalise(type, value)}`;
    const existing = this.#placeholders.get(key);
    if (existing) return existing;

    const words = type === "NAME" ? readWords(removeInvisible(value)).map(({ word }) => word) : [];
    const fullName = this.#findFullName(words);
    if (fullName) return fullName;

    const count = (this.#counts.get(type) ?? 0) + 1;
    const placeholder = `<${type}_${count}>`;
    this.#counts.set(type, count);
    this.#placeholders.set(key, placeholder);
    this.#values.set(placeholder, value);
    for (const word of words) {
      const placeholders = this.#nameWords.get(word) ?? new Set();
      this.#nameWords.set(word, placeholders.add(placeholder));
    }
    return placeholder;
  }

  /**
   * "rahul" is the same person as "Rahul Sharma", so the AI should see one placeholder.
   * If two people share the word, we don't guess.
   */
  #findFullName(words: string[]): string | undefined {
    const [first, ...rest] = words.map((word) => this.#nameWords.get(word));
    if (!first) return undefined;
    // Two people called "Sharma" are enough to stop, so a long list is never read to the end.
    let match: string | undefined;
    for (const placeholder of first) {
      if (!rest.every((placeholders) => placeholders?.has(placeholder))) continue;
      if (match) return undefined;
      match = placeholder;
    }
    return match;
  }

  /** Makes a piece of a value use the placeholder of the full value. */
  link(type: PlaceholderType, piece: string, value: string): void {
    const placeholder = this.hide(type, value);
    const key = `${type}:${normalise(type, piece)}`;
    if (!this.#placeholders.has(key)) this.#placeholders.set(key, placeholder);
  }

  /** Returns the real value, or undefined if this vault never created the placeholder. */
  reveal(placeholder: string): string | undefined {
    return this.#values.get(placeholder.toUpperCase());
  }
}
