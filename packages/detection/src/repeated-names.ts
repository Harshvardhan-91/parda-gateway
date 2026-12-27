import { mergeOverlaps } from "./detect.ts";
import { cleanText } from "./invisible.ts";
import { canStandAlone, readWords } from "./name-words.ts";
import type { Finding } from "./types.ts";

// Lower than the model's own score, because this is only a word that was seen in a name.
const SCORE = 0.5;

/** For each word, the names that contain it. */
type NameIndex = Map<string, Set<string>>;

function indexNames(texts: string[], findings: Finding[][]): NameIndex {
  const index: NameIndex = new Map();
  texts.forEach((text, i) => {
    for (const { type, start, end } of findings[i]!) {
      if (type !== "NAME") continue;
      const words = readWords(text.slice(start, end)).map(({ word }) => word);
      const name = words.join(" ");
      for (const word of words) {
        const names = index.get(word) ?? new Set();
        index.set(word, names.add(name));
      }
    }
  });
  return index;
}

/** Finds the known names in one text. Words of the same name that are side by side stay together. */
function findKnownNames(text: string, index: NameIndex): Finding[] {
  const words = readWords(text);
  const findings: Finding[] = [];

  for (let i = 0; i < words.length; i += 1) {
    const first = words[i]!;
    let names = [...(index.get(first.word) ?? [])];
    if (names.length === 0) continue;

    let last = i;
    while (last + 1 < words.length) {
      const next = words[last + 1]!;
      const nextNames = index.get(next.word);
      const isSameWord = next.word === words[last]!.word;
      if (!nextNames || isSameWord || text.slice(words[last]!.end, next.start).trim()) break;
      const shared = names.filter((name) => nextNames.has(name));
      if (shared.length === 0) break;
      names = shared;
      last += 1;
    }

    const found = words.slice(i, last + 1);
    if (found.some(({ word, start, end }) => canStandAlone(word, text.slice(start, end)))) {
      findings.push({ type: "NAME", start: first.start, end: words[last]!.end, score: SCORE });
      i = last;
    }
  }
  return findings;
}

/**
 * Once a name is found anywhere in a chat, this finds it everywhere else in that chat, even when
 * only a part of it is used: "Rahul Sharma" first, then "rahul".
 * `findings` has one list for each text, and so does the result.
 */
export function findRepeatedNames(texts: string[], findings: Finding[][]): Finding[][] {
  const clean = texts.map(cleanText);
  const known = clean.map(({ toClean }, i) => toClean(findings[i]!));
  const index = indexNames(clean.map(({ text }) => text), known);
  if (index.size === 0) return findings;
  return clean.map(({ text, toOriginal }, i) =>
    toOriginal(mergeOverlaps([...known[i]!, ...findKnownNames(text, index)])),
  );
}
