import { detectAadhaar } from "./aadhaar.ts";
import { detectCard } from "./card.ts";
import { detectEmail } from "./email.ts";
import { detectPan } from "./pan.ts";
import { detectPhone } from "./phone.ts";
import type { Finding } from "./types.ts";
import { detectUpi } from "./upi.ts";

/**
 * Joins findings that overlap. The higher score decides the type, and the joined finding
 * covers both, so no part of either value stays visible.
 */
function mergeOverlaps(findings: Finding[]): Finding[] {
  const merged: Finding[] = [];
  for (const finding of [...findings].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (!last || finding.start >= last.end) {
      merged.push(finding);
      continue;
    }
    const winner = finding.score > last.score ? finding : last;
    merged[merged.length - 1] = {
      ...winner,
      start: last.start,
      end: Math.max(last.end, finding.end),
    };
  }
  return merged;
}

/** Runs every detector and returns the findings in text order, with no overlaps. */
export function detect(text: string): Finding[] {
  const detectors = [detectEmail, detectCard, detectUpi, detectAadhaar, detectPan, detectPhone];
  return mergeOverlaps(detectors.flatMap((detector) => detector(text)));
}
