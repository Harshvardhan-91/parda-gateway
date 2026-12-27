import { readFileSync } from "node:fs";
import type { Label, LabelType, Message } from "./generate.ts";

/** Turns "mera naam {NAME:Asha} hai" into the plain text and the position of the name. */
export function readLine(line: string): Message {
  const labels: Label[] = [];
  let text = "";
  let position = 0;

  for (const match of line.matchAll(/\{([A-Z]+):([^}]*)\}/g)) {
    const value = match[2]!;
    text += line.slice(position, match.index);
    labels.push({ type: match[1] as LabelType, start: text.length, end: text.length + value.length });
    text += value;
    position = match.index + match[0].length;
  }
  return { category: "handwritten", text: text + line.slice(position), labels };
}

/** The harder exam for names and addresses. Empty lines and lines with # are skipped. */
export function readHandwritten(): Message[] {
  return readFileSync(new URL("../names-exam.txt", import.meta.url), "utf8")
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("#"))
    .map(readLine);
}

/** Reads an exam with parts such as "# Hinglish". Longer lines with # are skipped. */
export function readSections(exam: string): Record<string, Message[]> {
  const sections: Record<string, Message[]> = {};
  let current: Message[] | undefined;
  for (const line of exam.split("\n")) {
    const heading = /^# (\S+)$/.exec(line);
    if (heading) current = sections[heading[1]!] = [];
    else if (line.trim() && !line.startsWith("#")) current?.push(readLine(line));
  }
  return sections;
}
