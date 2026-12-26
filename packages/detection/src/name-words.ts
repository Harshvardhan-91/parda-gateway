import { NUMBER_WORDS, OUTSIDE_WORDS } from "./places.ts";

const WORD = /[\p{L}\p{M}\p{N}]+/gu;
const MIN_LETTERS = 3;

/** Titles, and words the model sometimes adds to a name by mistake, as in "arjun ka number". */
const NOT_NAMES = new Set(
  (
    "mrs shri shree smt kumari doctor prof manager customer agent uncle aunty didi " +
    "form file report ticket request details document documents"
  ).split(" "),
);

/** These are names, but also normal words: "asha hai" means "there is hope". */
const ALSO_WORDS = new Set(
  (
    "asha kiran suraj chand jyoti prem lal das bala devi dev deep shakti shanti sona khushi roshni " +
    "sapna pooja puja jeevan vijay jai anand sagar sunny " +
    "bill mark grant rich art may june april joy hope grace faith rose summer king major young long " +
    "आशा किरण सूरज चांद ज्योति प्रेम लाल दास देवी शक्ति शांति सोना खुशी सपना पूजा जीवन विजय जय आनंद सागर"
  )
    .normalize("NFC")
    .split(" "),
);

export type NameWord = { word: string; start: number; end: number };

/** Splits text into words, in small letters, so "Rahul" and "rahul" are equal. */
export function readWords(text: string): NameWord[] {
  return [...text.matchAll(WORD)].map((match) => ({
    word: match[0].normalize("NFC").toLowerCase(),
    start: match.index,
    end: match.index + match[0].length,
  }));
}

/** Is this word enough to hide without the rest of the name? */
export function canStandAlone(word: string, original: string): boolean {
  if ([...word].length < MIN_LETTERS) return false;
  if (OUTSIDE_WORDS.has(word) || NUMBER_WORDS.has(word) || NOT_NAMES.has(word)) return false;
  return !ALSO_WORDS.has(word) || /^\p{Lu}/u.test(original);
}
