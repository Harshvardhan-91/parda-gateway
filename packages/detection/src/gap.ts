/** A small gap between any two digits: up to 3 spaces or hyphens, or one dot. */
export const GAP = String.raw`(?:[\s-]{0,3}|\.)`;

/**
 * Anything between two groups of digits that is not a letter, a digit or a currency sign, such as
 * " / ", "*" or ") ". Use it only where the groups have a clear shape, such as 4-4-4, because
 * dates and prices are also digits with something in between. Needs the "u" flag.
 */
export const WIDE_GAP = String.raw`[^\p{L}\p{M}\p{N}\p{Sc}]{0,6}`;

/** "98765 43210", "98765-43210" and "98765 / 43210" all become "9876543210". */
export function removeGaps(value: string): string {
  return value.replace(/[^\p{L}\p{M}\p{N}]/gu, "");
}
