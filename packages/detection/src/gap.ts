/** A small gap between parts of a number: up to 3 spaces or hyphens, or one dot. */
export const GAP = String.raw`(?:[\s-]{0,3}|\.)`;

/** "98765 43210", "98765-43210" and "98765.43210" all become "9876543210". */
export function removeGaps(value: string): string {
  return value.replace(/[\s.-]/g, "");
}
