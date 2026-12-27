import { cleanText } from "./invisible.ts";
import { passesLuhn } from "./luhn.ts";
import {
  ASKS_OTHER,
  CONTINUES,
  COUNTED_THINGS,
  FILLERS,
  MENTIONS_PHONE,
  OTHER_NUMBERS,
} from "./split-words.ts";
import { PHONE_SHAPE, readNumbers } from "./spoken.ts";
import type { EntityType, Finding } from "./types.ts";
import type { Vault } from "./vault.ts";
import { hasValidChecksum } from "./verhoeff.ts";

export type Message = { text: string; isUser: boolean };

/** Some digits, or a part of a PAN, that may belong to a longer number. */
type Piece = {
  value: string;
  start: number;
  end: number;
  message: number;
  /** Position among the user's messages only. */
  turn: number;
  /** The message has nothing else in it. */
  alone: boolean;
  /** The message is about a number, so this can be a part of one. */
  fits: boolean;
};

type SplitNumber = { type: EntityType; value: string; pieces: Piece[] };

const SCORE = 0.8;
// A phone number and a PAN are the shortest, with 10 characters.
const MIN_LENGTH = 10;
const MAX_PIECES = 12;
const MAX_SKIPPED = 2;
const MAX_TURNS_APART = 3;
const MIN_REPEATED = 4;

const MENTIONS_AADHAAR = /aa?dh?aa?r|आधार/i;
const MENTIONS_CARD = /(?<!\p{L})cards?(?!\p{L})|कार्ड/iu;
const MENTIONS_PAN = /(?<!\p{L})pan(?!\p{L})|पैन/iu;
const MENTIONS = [MENTIONS_PHONE, MENTIONS_AADHAAR, MENTIONS_CARD, MENTIONS_PAN];

const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const PAN_PIECE = /^(?:[A-Z]{1,5}[0-9]{0,4}|[A-Z]{0,5}[0-9]{1,4}|[0-9]{1,4}[A-Z])$/;
const WORD = /[\p{L}\p{M}]+/gu;

const readWords = (text: string) =>
  [...text.matchAll(WORD)].map(([word]) => word.normalize("NFC").toLowerCase());

/** "loan 90000" and "90000 rupaye" are not parts of a phone number. */
function isOtherNumber(text: string, start: number, end: number): boolean {
  const before = text.slice(Math.max(0, start - 60), start);
  const after = text.slice(end, end + 30);
  // "90,000", "8.5", "10:30", "12/08", "#98765", "₹500", "id=98765" and "50%"
  if (/[0-9][.,:/]$|[#₹$/=_@]\s?$/.test(before) || /^(?:[.,:/][0-9]|\s?%|\/-|[_@])/.test(after)) return true;
  if (/[0-9][,.:][0-9]/.test(text.slice(start, end))) return true;
  // "8000 + 9000" is maths, but "+91" starts a phone number.
  if (/(?:[*×÷]|[+-]\s)\s*$/.test(before) || /^\s*[+*×÷/=]/.test(after)) return true;

  // "ORD98765" is a code, but "mob98765" is a phone number.
  const joined = /[\p{L}\p{M}]+$/u.exec(before)?.[0];
  if (joined && !MENTIONS_PHONE.test(joined)) return true;

  const previous = readWords(before)
    .filter((word) => !FILLERS.has(word) && word !== "number" && word !== "no")
    .at(-1);
  const [next = "", afterNext = ""] = readWords(after);
  return (
    (previous !== undefined && OTHER_NUMBERS.has(previous)) ||
    COUNTED_THINGS.has(next) ||
    (/^(?:ka|ki|ke)$/.test(next) && OTHER_NUMBERS.has(afterNext))
  );
}

/** "Loan amount?" was asked, so an answer with only digits is not a phone number. */
function asksForOther(question: string): boolean {
  if (MENTIONS.some((mention) => mention.test(question))) return false;
  return ASKS_OTHER.test(question) || readWords(question).some((word) => OTHER_NUMBERS.has(word));
}

function overlapsAny(findings: Finding[], start: number, end: number): boolean {
  return findings.some((finding) => finding.start < end && start < finding.end);
}

function isAlone(text: string, spans: { start: number; end: number }[]): boolean {
  let rest = "";
  let position = 0;
  for (const { start, end } of spans) {
    rest += `${text.slice(position, start)} `;
    position = end;
  }
  rest += text.slice(position);
  return readWords(rest).every((word) => FILLERS.has(word) || CONTINUES.has(word));
}

type Span = { value: string; start: number; end: number };

function readDigits(text: string): Span[] {
  return readNumbers(text).filter(({ start, end }) => !isOtherNumber(text, start, end));
}

/** Parts of a PAN, such as "ABCDE" and "1234F". */
function readPanPieces(text: string): Span[] {
  const spans = [...text.matchAll(/(?<![\p{L}\p{N}])[A-Z0-9]+(?![\p{L}\p{N}])/giu)].map((match) => ({
    value: match[0].toUpperCase(),
    start: match.index,
    end: match.index + match[0].length,
  }));
  return spans.filter(({ value, start, end }) => {
    if (!PAN_PIECE.test(value)) return false;
    if (/[0-9]/.test(value)) return !isOtherNumber(text, start, end);
    if (spans.length === 1) return true;
    if (value.length !== 5) return false;
    // Many normal words have five letters, so the word must be in capitals or follow "pan".
    const before = text.slice(Math.max(0, start - 10), start);
    return text.slice(start, end) === value || /(?<!\p{L})pan\W+$/iu.test(before);
  });
}

function findPieces(messages: Message[], findings: Finding[][], read: (text: string) => Span[]): Piece[] {
  let turn = 0;
  return messages.flatMap(({ text, isUser }, message) => {
    if (isUser) turn += 1;
    const spans = read(text).filter(({ start, end }) => !overlapsAny(findings[message]!, start, end));
    if (spans.length === 0) return [];

    const alone = isAlone(text, spans);
    const previous = messages[message - 1];
    if (isUser && alone && previous && !previous.isUser && asksForOther(previous.text)) return [];

    const fits =
      alone ||
      MENTIONS.some((mention) => mention.test(text)) ||
      readWords(text).some((word) => CONTINUES.has(word));
    return spans.map((span) => ({ ...span, message, turn, alone, fits }));
  });
}

/** Decides if joined digits are a real number. `isMentioned` checks the messages around them. */
function getNumberType(
  value: string,
  pieces: Piece[],
  isMentioned: (mention: RegExp) => boolean,
): EntityType | undefined {
  const alone = pieces.every((piece) => piece.alone);
  const inGroups = pieces.every((piece) => piece.value.length % 4 === 0);

  if (PHONE_SHAPE.test(value)) {
    return alone || isMentioned(MENTIONS_PHONE) ? "PHONE" : undefined;
  }
  if (/^[2-9][0-9]{11}$/.test(value)) {
    const mentioned = isMentioned(MENTIONS_AADHAAR);
    return (hasValidChecksum(value) && (alone || mentioned)) || (inGroups && mentioned)
      ? "AADHAAR"
      : undefined;
  }
  if (/^[2-68][0-9]{12,18}$/.test(value)) {
    const mentioned = isMentioned(MENTIONS_CARD);
    return (passesLuhn(value) && (alone || mentioned)) ||
      (value.length === 16 && inGroups && mentioned)
      ? "CARD"
      : undefined;
  }
  return undefined;
}

function getPanType(
  value: string,
  pieces: Piece[],
  isMentioned: (mention: RegExp) => boolean,
): EntityType | undefined {
  const isPan = PAN.test(value) && (isMentioned(MENTIONS_PAN) || pieces.every((piece) => piece.alone));
  return isPan ? "PAN" : undefined;
}

/** Tries to join pieces that are close together, and keeps the ones that make a real number. */
function joinPieces(
  messages: Message[],
  pieces: Piece[],
  maxLength: number,
  getType: typeof getNumberType,
): SplitNumber[] {
  const usable = pieces.filter(
    ({ message, value, alone, fits }) =>
      messages[message]!.isUser && fits && (alone || value.length > 1 || maxLength === 10),
  );
  const used = new Set<Piece>();
  const numbers: SplitNumber[] = [];

  const search = (path: Piece[], value: string, index: number, skipped: number): SplitNumber | undefined => {
    const first = path[0]!;
    const last = path.at(-1)!;
    if (value.length >= MIN_LENGTH && first.message !== last.message) {
      const isMentioned = (mention: RegExp) =>
        messages
          .slice(Math.max(0, first.message - 1), last.message + 1)
          .some(({ text }) => mention.test(text));
      const type = getType(value, path, isMentioned);
      if (type) return { type, value, pieces: path };
    }
    if (path.length === MAX_PIECES) return undefined;

    for (let skip = 0; skip <= MAX_SKIPPED - skipped; skip += 1) {
      const next = usable[index + 1 + skip];
      if (!next || next.turn - last.turn > MAX_TURNS_APART) break;
      if (used.has(next) || value.length + next.value.length > maxLength) continue;
      const found = search([...path, next], value + next.value, index + 1 + skip, skipped + skip);
      if (found) return found;
    }
    return undefined;
  };

  usable.forEach((piece, i) => {
    if (used.has(piece)) return;
    // All the pieces we could reach are in the same message, so nothing is split here.
    if (usable[i + MAX_PIECES + MAX_SKIPPED]?.message === piece.message) return;
    const found = search([piece], piece.value, i, 0);
    if (!found) return;
    numbers.push(found);
    for (const part of found.pieces) used.add(part);
  });
  return numbers;
}

/**
 * Finds numbers that the user sent in pieces, such as "mera number 98765" and then "43210".
 * It hides every piece, also where the AI repeated one. All pieces get the placeholder of the
 * full number, so the AI sees one number and the reply shows it in full.
 * `findings` has one list for each message, and so does the result.
 */
export function findSplitNumbers(messages: Message[], findings: Finding[][], vault: Vault): Finding[][] {
  const clean = messages.map(({ text }) => cleanText(text));
  const found = findInCleanText(
    messages.map(({ isUser }, i) => ({ text: clean[i]!.text, isUser })),
    clean.map(({ toClean }, i) => toClean(findings[i]!)),
    vault,
  );
  return clean.map(({ toOriginal }, i) => toOriginal(found[i]!));
}

function findInCleanText(messages: Message[], findings: Finding[][], vault: Vault): Finding[][] {
  const digits = findPieces(messages, findings, readDigits);
  const panPieces = findPieces(messages, findings, readPanPieces);
  const numbers = [
    ...joinPieces(messages, panPieces, 10, getPanType),
    ...joinPieces(messages, digits, 19, getNumberType),
  ];
  if (numbers.length === 0) return findings;

  const result = findings.map((list) => [...list]);
  const hide = ({ message, start, end }: Piece, { type, value }: SplitNumber) => {
    if (overlapsAny(result[message]!, start, end)) return;
    vault.link(type, messages[message]!.text.slice(start, end), value);
    result[message]!.push({ type, start, end, score: SCORE });
  };

  for (const number of numbers) for (const piece of number.pieces) hide(piece, number);

  const different = [...new Map(numbers.map((number) => [number.value, number])).values()];
  for (const piece of [...panPieces, ...digits]) {
    if (piece.value.length < 3) continue;
    const number = different.find(
      ({ value, pieces }) =>
        (piece.value.length >= MIN_REPEATED && value.includes(piece.value)) ||
        (piece.value.length === 3 && pieces.some((part) => part.value === piece.value)),
    );
    if (number) hide(piece, number);
  }
  return result.map((list) => list.sort((a, b) => a.start - b.start));
}
