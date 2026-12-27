import { WIDE_GAP } from "./gap.ts";
import { passesLuhn } from "./luhn.ts";
import type { Finding } from "./types.ts";
import { hasValidChecksum } from "./verhoeff.ts";

/** Each row is one digit, in the spellings people use in English, Hinglish and Hindi. */
const SPELLINGS = [
  "zero oh jero ziro shunya shoonya sunya sifar शून्य जीरो ज़ीरो",
  "one ek एक वन",
  "two do doh दो टू",
  "three teen tin तीन थ्री",
  "four char chaar चार फोर",
  "five paanch panch पांच पाँच फाइव",
  "six chhe che chheh cheh chhah chah chhay chey छह छः छ छे सिक्स",
  "seven saat sat सात सेवन",
  "eight aath ath aat आठ एट",
  "nine nau nou naw नौ नाइन",
];
const TEENS =
  "ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

const DIGIT_WORDS = new Map<string, string>([
  ...SPELLINGS.flatMap((row, digit) =>
    row.split(" ").map((word) => [word.normalize("NFC"), String(digit)] as const),
  ),
  ...TEENS.map((word, i) => [word, String(10 + i)] as const),
  ...TENS.map((word, i) => [word, String(20 + i * 10)] as const),
  // Hindi says a phone number in pairs: "atthanve" is 98, not 90 and then 8.
  ...Object.entries({
    das: "10", gyarah: "11", barah: "12", terah: "13", chaudah: "14", pandrah: "15",
    solah: "16", satrah: "17", atharah: "18", unnees: "19", unnis: "19",
    bees: "20", ikkis: "21", bais: "22", teis: "23", chaubis: "24", pachchis: "25",
    chhabbis: "26", sattais: "27", atthais: "28", untees: "29",
    tees: "30", ikattis: "31", battis: "32", taintees: "33", chauntees: "34", paintees: "35",
    chhattis: "36", saintees: "37", adtees: "38", untalis: "39",
    chalis: "40", iktalis: "41", bayalis: "42", taintalis: "43", chavalis: "44", paintalis: "45",
    chhiyalis: "46", saintalis: "47", adtalis: "48", unchas: "49",
    pachas: "50", ikyavan: "51", bavan: "52", tirpan: "53", chauvan: "54", pachpan: "55",
    chhappan: "56", sattavan: "57", atthavan: "58", unsath: "59",
    saath: "60", iksath: "61", basath: "62", tirsath: "63", chausath: "64", painsath: "65",
    chhiyasath: "66", sarsath: "67", adsath: "68", unhattar: "69",
    sattar: "70", ikhattar: "71", bahattar: "72", tihattar: "73", chauhattar: "74", pachhattar: "75",
    chhihattar: "76", satattar: "77", athhattar: "78", unasi: "79",
    assi: "80", ikyasi: "81", bayasi: "82", tirasi: "83", chaurasi: "84", pachasi: "85",
    chhiyasi: "86", sattasi: "87", atthasi: "88", navasi: "89",
    nabbe: "90", ikyanve: "91", banve: "92", tiranve: "93", chauraanve: "94", pachanve: "95",
    chhiyanve: "96", sattaanve: "97", atthanve: "98", ninyanve: "99",
    दस: "10", ग्यारह: "11", बारह: "12", तेरह: "13", चौदह: "14", पंद्रह: "15",
    सोलह: "16", सत्रह: "17", अठारह: "18", उन्नीस: "19",
    बीस: "20", इक्कीस: "21", बाईस: "22", तेईस: "23", चौबीस: "24", पच्चीस: "25",
    छब्बीस: "26", सत्ताईस: "27", अट्ठाईस: "28", उनतीस: "29",
    तीस: "30", इकतीस: "31", बत्तीस: "32", तैंतीस: "33", चौंतीस: "34", पैंतीस: "35",
    छत्तीस: "36", सैंतीस: "37", अड़तीस: "38", उनतालीस: "39",
    चालीस: "40", इकतालीस: "41", बयालीस: "42", तैंतालीस: "43", चवालीस: "44", पैंतालीस: "45",
    छियालीस: "46", सैंतालीस: "47", अड़तालीस: "48", उनचास: "49",
    पचास: "50", इक्यावन: "51", बावन: "52", तिरपन: "53", चौवन: "54", पचपन: "55",
    छप्पन: "56", सत्तावन: "57", अट्ठावन: "58", उनसठ: "59",
    साठ: "60", इकसठ: "61", बासठ: "62", तिरसठ: "63", चौंसठ: "64", पैंसठ: "65",
    छियासठ: "66", सरसठ: "67", अड़सठ: "68", उनहत्तर: "69",
    सत्तर: "70", इकहत्तर: "71", बहत्तर: "72", तिहत्तर: "73", चौहत्तर: "74", पचहत्तर: "75",
    छिहत्तर: "76", सतहत्तर: "77", अठहत्तर: "78", उनासी: "79",
    अस्सी: "80", इक्यासी: "81", बयासी: "82", तिरासी: "83", चौरासी: "84", पचासी: "85",
    छियासी: "86", सत्तासी: "87", अट्ठासी: "88", नवासी: "89",
    नब्बे: "90", इक्यानवे: "91", बानवे: "92", तिरानवे: "93", चौरानवे: "94", पचानवे: "95",
    छियानवे: "96", सत्तानवे: "97", अट्ठानवे: "98", निन्यानवे: "99",
  }).map(([word, digits]) => [word.normalize("NFC"), digits] as const),
]);
const PAUSES = new Set(["um", "umm", "uh", "hmm"]);
const REPEAT_WORDS = new Map([
  ["double", 2],
  ["dabal", 2],
  ["डबल", 2],
  ["triple", 3],
  ["tripal", 3],
  ["ट्रिपल", 3],
]);

// These also mean "give", "a" and "oh!", so at the edge of a number they may not belong to it.
const COMMON_WORDS = new Set(["do", "ek", "oh", "दो", "एक"]);
const MAX_TRIM = 3;

// The zero of each script: Arabic, Urdu, Hindi, Bengali, Punjabi, Gujarati, Odia, Tamil, Telugu,
// Kannada, Malayalam and full-width. The other nine digits always follow it.
const ZEROS = [..."٠۰०০੦૦୦௦౦೦൦０"].map((zero) => zero.charCodeAt(0));
const OTHER_DIGIT = /[٠-٩۰-۹०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯０-９]/g;

const TOKEN = /[0-9]+|[\p{L}\p{M}]+/gu;
const SMALL_GAP = /^[\s,.…–-]{0,4}$/;
/** Between two words, as in "nau / aath". Between digits it could be maths: "8000 * 9000". */
const WORD_GAP = new RegExp(`^${WIDE_GAP}$`, "u");

export const PHONE_SHAPE = /^(?:(?:00)?91|0)?[6-9][0-9]{9}$/;

/** One word or group of digits, such as "nau", "double five" or "98765". */
type Part = {
  digits: string;
  start: number;
  end: number;
  spoken: boolean;
  /** "do" or "ek", which may be a normal word. */
  common: boolean;
  /** "twenty" to "ninety", which can join with the next word. */
  tens: boolean;
};

/** "९८७" becomes "987". The length stays the same, so positions do too. */
function toPlainDigits(text: string): string {
  return text.replace(OTHER_DIGIT, (char) => {
    const code = char.charCodeAt(0);
    return String(code - ZEROS.find((zero) => code >= zero && code <= zero + 9)!);
  });
}

/** Finds groups of digits and digit words that are next to each other. */
function findRuns(text: string): Part[][] {
  const runs: Part[][] = [];
  let run: Part[] = [];
  let runEnd = 0;
  let repeat: { times: number; start: number } | undefined;

  const endRun = () => {
    if (run.length > 0) runs.push(run);
    run = [];
    repeat = undefined;
  };

  for (const match of text.matchAll(TOKEN)) {
    const word = match[0].normalize("NFC").toLowerCase();
    const end = match.index + match[0].length;
    const gap = text.slice(runEnd, match.index);
    const betweenWords = run.at(-1)?.spoken && !/^[0-9]/.test(word);
    if (!SMALL_GAP.test(gap) && !(betweenWords && WORD_GAP.test(gap))) endRun();
    runEnd = end;
    if (PAUSES.has(word)) continue;

    const times = REPEAT_WORDS.get(word);
    if (times) {
      repeat = { times, start: match.index };
      continue;
    }

    const isNumber = /^[0-9]/.test(word);
    const digits = isNumber ? word : DIGIT_WORDS.get(word);
    if (!digits) {
      endRun();
      continue;
    }

    // "ninety eight" is 98, not 90 and then 8.
    const last = run.at(-1);
    if (last?.tens && !repeat && !isNumber && /^[1-9]$/.test(digits)) {
      run[run.length - 1] = { ...last, digits: last.digits[0] + digits, end, tens: false };
      continue;
    }

    // "double 5" repeats the 5, and "double 543" repeats only its first digit.
    const repeated = repeat ? digits[0]!.repeat(repeat.times - 1) : "";
    run.push({
      digits: repeated + digits,
      start: repeat?.start ?? match.index,
      end,
      spoken: !isNumber || repeat !== undefined,
      common: !repeat && COMMON_WORDS.has(word),
      tens: TENS.includes(word),
    });
    repeat = undefined;
  }
  endRun();
  return runs;
}

const join = (run: Part[]) => run.map((part) => part.digits).join("");

/** "43210 do" means "give 43210", so this "do" is not a digit. */
function trimAfterDigits(run: Part[]): Part[] {
  const parts = [...run];
  while (parts.length > 1 && parts.at(-1)!.common && !parts.at(-2)!.spoken) parts.pop();
  while (parts.length > 1 && parts[0]!.common && !parts[1]!.spoken) parts.shift();
  return parts;
}

/** Reads every group of digits in a text, also when they are written in words. */
export function readNumbers(text: string): { value: string; start: number; end: number }[] {
  return findRuns(toPlainDigits(text)).map((run) => {
    const parts = trimAfterDigits(run);
    return { value: join(parts), start: parts[0]!.start, end: parts.at(-1)!.end };
  });
}

function looksComplete(digits: string): boolean {
  return (
    PHONE_SHAPE.test(digits) ||
    (digits.length === 12 && hasValidChecksum(digits)) ||
    (digits.length >= 13 && digits.length <= 19 && passesLuhn(digits))
  );
}

/** Leaves out a "do" or "ek" at the edges if the rest is then a complete number. */
function trimCommonWords(run: Part[]): Part[] {
  const isCommon = (part: Part | undefined) => part?.common === true;
  let before = 0;
  let after = 0;
  while (before < MAX_TRIM && isCommon(run[before])) before += 1;
  while (after < MAX_TRIM && isCommon(run[run.length - 1 - after])) after += 1;

  for (let trimmed = 0; trimmed <= before + after; trimmed += 1) {
    for (let left = Math.max(0, trimmed - after); left <= Math.min(before, trimmed); left += 1) {
      const rest = run.slice(left, run.length - (trimmed - left));
      if (looksComplete(join(rest))) return rest;
    }
  }
  return run;
}

/**
 * A long number said in words that fits no exact shape, for example because "saat baje" comes
 * right after it. We hide all of it, and guess the type from its length.
 */
function findLongRun(run: Part[]): Finding[] {
  const digits = join(run);
  const spokenWords = run.filter((part) => part.spoken).length;
  if (spokenWords < 3 || !(digits.length >= 12 || /[6-9][0-9]{9}/.test(digits))) return [];

  const type = digits.length < 12 ? "PHONE" : digits.length < 16 ? "AADHAAR" : "CARD";
  return [{ type, start: run[0]!.start, end: run.at(-1)!.end, score: 0.6 }];
}

/**
 * Finds numbers written in words or in the digits of another script.
 * It rewrites them as normal digits, runs the usual detectors on that text, then moves each
 * finding back to its place in the original text.
 */
export function detectSpoken(text: string, detectAll: (text: string) => Finding[]): Finding[] {
  const plain = toPlainDigits(text);
  const runs = findRuns(plain)
    .filter((run) => run.some((part) => part.spoken))
    .map(trimCommonWords);
  if (plain === text && runs.length === 0) return [];

  // For every character of the rewritten text, where it came from in the original.
  let rewritten = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let position = 0;

  const copyUntil = (end: number) => {
    rewritten += plain.slice(position, end);
    for (; position < end; position += 1) {
      starts.push(position);
      ends.push(position + 1);
    }
  };

  for (const run of runs) {
    copyUntil(run[0]!.start);
    for (const part of run) {
      rewritten += part.digits;
      for (let i = 0; i < part.digits.length; i += 1) {
        starts.push(part.start);
        ends.push(part.end);
      }
      position = part.end;
    }
  }
  copyUntil(plain.length);

  const findings = detectAll(rewritten).map((finding) => ({
    ...finding,
    start: starts[finding.start]!,
    end: ends[finding.end - 1]!,
  }));
  return [...findings, ...runs.flatMap(findLongRun)];
}
