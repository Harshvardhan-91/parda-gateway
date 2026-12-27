import { detectAadhaar } from "./aadhaar.ts";
import { detectAddress } from "./address.ts";
import { detectCard } from "./card.ts";
import { detectEmail } from "./email.ts";
import { cleanText } from "./invisible.ts";
import { dropLabelledIds } from "./labels.ts";
import { detectPan } from "./pan.ts";
import { detectPhone } from "./phone.ts";
import { detectSaid } from "./said.ts";
import { detectSpoken } from "./spoken.ts";
import type { Finding } from "./types.ts";
import { detectUpi } from "./upi.ts";

/** Rules know the exact shape of a value, so they always win over the model that finds names. */
function wins(a: Finding, b: Finding): boolean {
  if ((a.type === "NAME") !== (b.type === "NAME")) return b.type === "NAME";
  return a.score > b.score;
}

/**
 * Joins findings that overlap. The stronger one decides the type, and the joined finding
 * covers both, so no part of either value stays visible.
 */
export function mergeOverlaps(findings: Finding[]): Finding[] {
  const merged: Finding[] = [];
  for (const finding of [...findings].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (!last || finding.start >= last.end) {
      merged.push(finding);
      continue;
    }
    const winner = wins(finding, last) ? finding : last;
    merged[merged.length - 1] = {
      ...winner,
      start: last.start,
      end: Math.max(last.end, finding.end),
    };
  }
  return merged;
}

const DETECTORS = [
  detectEmail,
  detectCard,
  detectUpi,
  detectAadhaar,
  detectPan,
  detectPhone,
  detectAddress,
];

function runDetectors(text: string): Finding[] {
  return dropLabelledIds(
    text,
    DETECTORS.flatMap((detector) => detector(text)),
  );
}

/** Runs every detector and returns the findings in text order, with no overlaps. */
export function detect(original: string): Finding[] {
  const { text, toOriginal } = cleanText(original);
  // The digits are always checked too, so reading words can only add findings.
  return toOriginal(
    mergeOverlaps([
      ...runDetectors(text),
      ...detectSpoken(text, runDetectors),
      ...detectSaid(text, runDetectors),
    ]),
  );
}
