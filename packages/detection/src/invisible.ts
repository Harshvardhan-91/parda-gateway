import type { Finding } from "./types.ts";

// Characters that take no space on the screen, such as a zero-width space. "98765" and "43210"
// with one of them in between look like one number to a person, but not to a pattern.
const INVISIBLE = /[\p{Cf}\p{Default_Ignorable_Code_Point}]|(?!\s)\p{Cc}/gu;

export const removeInvisible = (text: string) => text.replace(INVISIBLE, "");

/**
 * Removes the invisible characters before a text is checked. The positions of the findings then
 * have to be changed, because the original text is the one we hide values in.
 */
export function cleanText(original: string) {
  const text = removeInvisible(original);
  if (text === original) {
    const same = (findings: Finding[]) => findings;
    return { text, toOriginal: same, toClean: same };
  }

  // For every character that is left, where it was. And for every old position, where it is now.
  const oldPositions: number[] = [];
  const newPositions: number[] = [];
  const keep = (end: number) => {
    for (let i = newPositions.length; i < end; i += 1) {
      newPositions.push(oldPositions.length);
      oldPositions.push(i);
    }
  };
  for (const match of original.matchAll(INVISIBLE)) {
    keep(match.index);
    for (let i = 0; i < match[0].length; i += 1) newPositions.push(oldPositions.length);
  }
  keep(original.length);
  newPositions.push(oldPositions.length);

  return {
    text,
    toOriginal: (findings: Finding[]): Finding[] =>
      findings.map((f) => ({ ...f, start: oldPositions[f.start]!, end: oldPositions[f.end - 1]! + 1 })),
    toClean: (findings: Finding[]): Finding[] =>
      findings.map((f) => ({ ...f, start: newPositions[f.start]!, end: newPositions[f.end]! })),
  };
}
