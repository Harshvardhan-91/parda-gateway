import { detectPan } from "./pan.ts";
import { detectPhone } from "./phone.ts";
import type { Finding } from "./types.ts";

/** Runs every detector and returns all findings in the order they appear in the text. */
export function detect(text: string): Finding[] {
  return [...detectPan(text), ...detectPhone(text)].sort((a, b) => a.start - b.start);
}
