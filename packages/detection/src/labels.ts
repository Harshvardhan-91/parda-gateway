import { MENTIONS_PHONE } from "./split-words.ts";
import type { Finding } from "./types.ts";

// Things that have a number of their own. "customer" and "account" are left out, because their
// number is often the phone number.
const THINGS =
  "order|booking|ticket|complaint|transaction|txn|tracking|reference|ref|invoice|bill|receipt|" +
  "application|policy|consumer|docket|shipment|request|claim|challan|sr|" +
  "ऑर्डर|बुकिंग|टिकट|शिकायत";
/** These count only with "id", because "delivery number" can be a phone number. */
const THINGS_WITH_ID = "refund|return|delivery|subscription|exchange";
const ID = "id|ref|आईडी|संख्या";
const NUMBER = "(?:number|num|no|नंबर)[.]?";
/** These never mean anything else, so they need no "id" or "number" after them. */
const SURE_THINGS = "awb|pnr|utr|rrn";
const CODES = `(?:coupon|promo|voucher)(?:[ ]code)?|code|(?:model|serial|product)[ ](?:id|code|${NUMBER})`;

const START = String.raw`(?<![\p{L}\p{M}\p{N}_])`;
// What may stand between a label and its value. A comma or a new line starts something else.
const BETWEEN = "[ ]*(?:is|hai|है|[:=#-])?[ ]*";

const endsWith = (words: string) => new RegExp(`${START}(?:${words})${BETWEEN}$`, "iu");

const ID_LABEL = endsWith(
  `(?:${THINGS})(?:[ _]?(?:${ID})|[ ]*#)|(?:${THINGS_WITH_ID})[ _]?id|` +
    `(?:${SURE_THINGS})(?:[ ](?:id|${NUMBER}))?`,
);
/**
 * Weaker, because "order number 98..." can also mean a phone number. "order 98..." is no label at
 * all: in "order 98... ke naam se hai" it is a phone number.
 */
const WEAK_LABEL = `(?:${THINGS})[ ]${NUMBER}`;
const NUMBER_LABEL = endsWith(WEAK_LABEL);
const EVERY_WEAK_LABEL = new RegExp(`${START}${WEAK_LABEL}(?=${BETWEEN}[0-9])`, "giu");
const CODE_LABEL = endsWith(CODES);

const MENTIONS_AADHAAR = /aa?dh?aa?r|आधार/i;
const MENTIONS_PAN = /(?<!\p{L})pan(?!\p{L})|पैन/iu;

const PHONE_USE = "call|phone|whatsapp|sms|msg|message|contact|कॉल|फोन";
const TO = "pe|par|pr|per|ko|se|on|from|to|wala|wale|wali|पर|को|से";
/** "9876543210 pe call karo" is a phone number, whatever is written before it. */
const IS_CALLED = new RegExp(`^[ ]*(?:(?:${TO})[ ]+(?:\\p{L}+[ ]+)?)?(?:${PHONE_USE})`, "iu");
/** "order number 9876543210 se kiya tha" can mean "ordered from this phone number". */
const IS_USED = new RegExp(`^[ ]*(?:${TO})(?!\\p{L})`, "iu");

const LONGEST_LABEL = 40;

/**
 * Removes the findings that are an order ID, a coupon code or something like that, because a
 * clear label right before the value says so. A leak is worse than a false alarm, so a value
 * stays hidden whenever there is a doubt.
 */
export function dropLabelledIds(text: string, findings: Finding[]): Finding[] {
  // Each of these reads the whole text, so it is done only once, and only if it is needed.
  const mentions = {
    phone: once(() => MENTIONS_PHONE.test(text.replace(EVERY_WEAK_LABEL, " "))),
    aadhaar: once(() => MENTIONS_AADHAAR.test(text)),
    pan: once(() => MENTIONS_PAN.test(text)),
  };

  const isLabelledId = ({ type, start, end }: Finding): boolean => {
    const value = text.slice(start, end);
    const before = text.slice(Math.max(0, start - LONGEST_LABEL), start);
    const after = text.slice(end, end + LONGEST_LABEL);

    if (type === "PAN") {
      if (!/^[A-Z0-9]+$/i.test(value) || mentions.pan()) return false;
      return CODE_LABEL.test(before);
    }

    // A card number is never let through, because a mistake there costs money.
    if (type !== "PHONE" && type !== "AADHAAR") return false;
    // IDs are copied in one piece. "98765 43210" and "+91..." are how people write a phone number.
    if (!/^[1-9][0-9]+$/.test(value) || IS_CALLED.test(after)) return false;
    if (type === "AADHAAR" && mentions.aadhaar()) return false;
    if (ID_LABEL.test(before)) return true;
    return NUMBER_LABEL.test(before) && !IS_USED.test(after) && !mentions.phone();
  };

  return findings.filter((finding) => !isLabelledId(finding));
}

function once<T>(make: () => T): () => T {
  let made: { value: T } | undefined;
  return () => (made ??= { value: make() }).value;
}
