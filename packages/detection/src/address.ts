import {
  AREA_WORDS,
  CITIES,
  COUNTED,
  MENTIONS_ADDRESS,
  NUMBER_WORDS,
  OUTSIDE_WORDS,
  PLACE_ENDINGS,
  PLACE_WORD,
  SHORT_UNITS,
  UNITS,
} from "./places.ts";
import type { Finding } from "./types.ts";

type Word = {
  text: string;
  start: number;
  end: number;
  /** Goes up by one after every comma or new line. */
  part: number;
};

/** A clue covers some words, from `first` to `last`. */
type Clue = { kind: "unit" | "slash" | "place" | "area" | "city" | "pin"; first: number; last: number };

const POINTS = { unit: 2, slash: 1, place: 2, area: 2, city: 1, pin: 1 };
const ENOUGH = 3;
const ENOUGH_WHEN_MENTIONED = 2;

const WORD = /[\p{L}\p{M}\p{N}]+(?:[/-][\p{L}\p{M}\p{N}]+)*/gu;
// "302", "12A", "14/2", "B-7", "H-12/3" or one letter, as in "Block C".
const HOUSE_NUMBER = /^(?:(?:[a-z]{1,2}-?)?[0-9]{1,4}[a-z]?(?:[/-][0-9a-z]{1,4}){0,2}|[a-z])$/;
// These look like a house number even without "flat" or "house" before them.
const CLEAR_HOUSE_NUMBER =
  /^(?:[a-z]{1,2}-[0-9]{1,4}[a-z]?(?:\/[0-9a-z]{1,4})?|[0-9]{1,2}-[0-9]{1,3}-[0-9]{3}(?:\/[0-9a-z]{1,4})?)$/;
// "14/2" can be a house number or a date, so it is a weaker clue.
const SLASH_NUMBER = /^[0-9]{1,4}\/[0-9a-z]{1,4}$/;
const ORDINAL = /^(?:[0-9]{1,3}(?:st|nd|rd|th)|first|second|third|fourth|fifth)$/;
const PIN = /^[1-9][0-9]{5}$/;
const LONG_NUMBER = /^[0-9]{7,}$/;
/** A dot after these is not the end of a sentence: "H.No. 45", "M.G. Road". */
const SHORT_FORM = /^(?:[\p{L}]{1,2}|no|nos|opp|apt|bldg|hno|dist|vill|extn|sec|नं)$/iu;

const MAX_WORDS_BEFORE = 4;
const MAX_WORDS_AFTER = 2;
const MAX_WORDS_IN_PART = 3;

/** Splits the text into groups of words that could be one address. */
function findGroups(text: string): Word[][] {
  const groups: Word[][] = [];
  let group: Word[] = [];
  let part = 0;

  const endGroup = () => {
    if (group.length > 0) groups.push(group);
    group = [];
    part = 0;
  };

  const matches = [...text.matchAll(WORD)];
  matches.forEach((match, i) => {
    // "Kolkata17" is a city with digits stuck to it.
    const stuck = /^(\p{L}+)([0-9]{1,6})$/u.exec(match[0]);
    const pieces =
      stuck && CITIES.has(stuck[1]!.normalize("NFC").toLowerCase())
        ? [
            { text: stuck[1]!, start: match.index, end: match.index + stuck[1]!.length },
            { text: stuck[2]!, start: match.index + stuck[1]!.length, end: match.index + match[0].length },
          ]
        : [{ text: match[0], start: match.index, end: match.index + match[0].length }];

    for (const piece of pieces) {
      const word = piece.text.normalize("NFC").toLowerCase();
      const previous = group.at(-1);
      if (previous) {
        const gap = text.slice(previous.end, piece.start);
        const isShortForm = SHORT_FORM.test(previous.text);
        if (/[^\s,.:#()–-]/.test(gap) || (/[.:]/.test(gap) && !isShortForm)) endGroup();
        else if (/[,\n]/.test(gap)) part += 1;
      }

      // "main" is also "I am", and "a" is a normal word, but not in "Main Road" and "A Block".
      const next = matches[i + 1]?.[0].toLowerCase() ?? "";
      const isPlaceName = (word === "main" || word === "a") && PLACE_ENDINGS.has(next);
      if ((OUTSIDE_WORDS.has(word) && !isPlaceName) || LONG_NUMBER.test(word)) {
        endGroup();
        continue;
      }
      group.push({ text: word, start: piece.start, end: piece.end, part });
    }
  });
  endGroup();
  return groups;
}

function findClues(group: Word[]): Clue[] {
  const clues: Clue[] = [];
  const inPart = (i: number, part: number) => (group[i]?.part === part ? group[i]!.text : "");

  for (let i = 0; i < group.length; i += 1) {
    const { text, part } = group[i]!;
    const next = inPart(i + 1, part);

    if (UNITS.has(text) || SHORT_UNITS.has(text)) {
      const hasNumberWord = NUMBER_WORDS.has(next);
      const last = i + (hasNumberWord ? 2 : 1);
      if ((hasNumberWord || UNITS.has(text)) && HOUSE_NUMBER.test(inPart(last, part))) {
        clues.push({ kind: "unit", first: i, last });
        i = last;
        continue;
      }
    }
    if (AREA_WORDS.has(text) && next && !/^[0-9]/.test(next)) {
      clues.push({ kind: "area", first: i, last: i + 1 });
      i += 1;
    } else if (ORDINAL.test(text) && COUNTED.has(next)) {
      clues.push({ kind: "unit", first: i, last: i + 1 });
      i += 1;
    } else if (PLACE_ENDINGS.has(text) && inPart(i - 1, part)) {
      clues.push({ kind: "place", first: i, last: i });
    } else if (PLACE_WORD.test(text)) {
      clues.push({ kind: "place", first: i, last: i });
    } else if (CLEAR_HOUSE_NUMBER.test(text)) {
      clues.push({ kind: "unit", first: i, last: i });
    } else if (SLASH_NUMBER.test(text)) {
      clues.push({ kind: "slash", first: i, last: i });
    } else if (CITIES.has(text)) {
      clues.push({ kind: "city", first: i, last: i });
    } else if (PIN.test(text)) {
      clues.push({ kind: "pin", first: i, last: i });
    }
  }
  return clues;
}

/** Each city or PIN after the first adds nothing, so "Delhi, Mumbai, Pune" is not an address. */
function countPoints(clues: Clue[]): number {
  const once = new Set<string>();
  return clues.reduce((points, { kind }) => {
    if ((kind === "city" || kind === "pin") && once.has(kind)) return points;
    once.add(kind);
    return points + POINTS[kind];
  }, 0);
}

/** From the first clue to the last one, with the words around them that belong to the address. */
function findEdges(group: Word[], clues: Clue[]): [first: number, last: number] {
  let { first } = clues[0]!;
  let { last } = clues.at(-1)!;

  // "Laxmi Nagar": the name comes before the clue.
  const start = first;
  while (first > 0 && start - first < MAX_WORDS_BEFORE && group[first - 1]!.part === group[start]!.part) {
    first -= 1;
  }

  // "Anna Salai, Chennai": a city is the first clue, so the street must come before it.
  // "12, MG Road" and "No 4, MG Road": the house number is a part of its own.
  const { kind } = clues[0]!;
  let partsBefore = kind === "city" || kind === "pin" ? 1 : 0;
  while (first > 0) {
    const before = group.filter((word) => word.part === group[first - 1]!.part);
    const isHouseNumber = before.every(
      ({ text }) => NUMBER_WORDS.has(text) || /^(?:old|new)$|^[a-z]?-?[0-9]{1,4}[a-z]?$/.test(text),
    );
    if (!isHouseNumber && (partsBefore === 0 || before.length > MAX_WORDS_IN_PART)) break;
    if (!isHouseNumber) partsBefore -= 1;
    first -= before.length;
  }

  // "MG Road, Bahraich": a town that is not in our list can come at the end.
  if (!clues.some((clue) => clue.kind === "city")) {
    const rest = group.slice(last + 1);
    const sameOrNext = rest.filter((word) => word.part <= group[last]!.part + 1);
    if (sameOrNext.length <= MAX_WORDS_AFTER) last += sameOrNext.length;
  }
  // "Kolkata17": only digits that were stuck to the city, with nothing between them.
  const after = group[last + 1];
  if (after && /^[0-9]{1,6}$/.test(after.text) && after.start === group[last]!.end) last += 1;
  return [first, last];
}

/**
 * Finds addresses by counting clues, such as "flat 302", "Laxmi Nagar", a city and a PIN code.
 * One clue is not enough, so "Is there a branch in Delhi?" is not an address.
 */
export function detectAddress(text: string): Finding[] {
  const enough = MENTIONS_ADDRESS.test(text) ? ENOUGH_WHEN_MENTIONED : ENOUGH;
  const findings: Finding[] = [];

  for (const group of findGroups(text)) {
    const clues = findClues(group);
    if (countPoints(clues) < enough) continue;

    const [first, last] = findEdges(group, clues);
    findings.push({
      type: "ADDRESS",
      start: group[first]!.start,
      end: group[last]!.end,
      // Lower than the other rules, so a phone number inside keeps its own type.
      score: 0.7,
    });
  }
  return findings;
}
