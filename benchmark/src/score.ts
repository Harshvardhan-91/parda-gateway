import type { Finding } from "@parda/detection";
import type { Label, Message } from "./generate.ts";

export type Detect = (text: string) => Finding[];

export type Score = {
  /** Secrets in the answer key. */
  secrets: number;
  /** Secrets that were completely hidden. */
  caught: number;
  /** Everything the detector hid. */
  findings: number;
  /** Things it hid that contain no part of a secret. */
  falseAlarms: number;
};

/** A secret is caught only if every character is hidden. The type may be wrong. */
export function isCaught(label: Label, findings: Finding[]): boolean {
  let position = label.start;
  for (const { start, end } of [...findings].sort((a, b) => a.start - b.start)) {
    if (start <= position && end > position) position = end;
  }
  return position >= label.end;
}

export function score(messages: Message[], detect: Detect): Score {
  const total: Score = { secrets: 0, caught: 0, findings: 0, falseAlarms: 0 };
  for (const { text, labels } of messages) {
    const findings = detect(text);
    total.secrets += labels.length;
    total.caught += labels.filter((label) => isCaught(label, findings)).length;
    total.findings += findings.length;
    total.falseAlarms += findings.filter(
      (finding) => !labels.some((label) => finding.start < label.end && label.start < finding.end),
    ).length;
  }
  return total;
}

/** Joins findings that overlap, so that the same words are not counted twice. */
export function mergeOverlaps(findings: Finding[]): Finding[] {
  const merged: Finding[] = [];
  for (const finding of [...findings].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && finding.start < last.end) last.end = Math.max(last.end, finding.end);
    else merged.push({ ...finding });
  }
  return merged;
}
