import { hasValidChecksum, passesLuhn } from "@parda/detection";
import { pick, randomText, type Random } from "./random.ts";

// Every value here is random and made up.

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";

const FIRST_NAMES = ["Rahul", "Priya", "Amit", "Sneha", "Imran", "Kavita", "Arjun", "Fatima", "Gurpreet", "Lakshmi"];
const LAST_NAMES = ["Sharma", "Verma", "Khan", "Patel", "Singh", "Iyer", "Das", "Reddy", "Joshi", "Nair"];
const AREAS = ["Sadar Bazar", "Civil Lines", "Gandhi Nagar", "Station Road", "Lajpat Nagar", "MG Road"];
const CITIES = ["Agra", "Lucknow", "Pune", "Jaipur", "Kochi", "Delhi"];

export const digits = (random: Random, length: number) => randomText(random, DIGITS, length);

/** Adds the last digit that makes the checksum correct. */
function addCheckDigit(start: string, isValid: (digits: string) => boolean): string {
  return start + [...DIGITS].find((digit) => isValid(start + digit))!;
}

export const pan = (random: Random) =>
  randomText(random, LETTERS, 5) + digits(random, 4) + randomText(random, LETTERS, 1);

export const phone = (random: Random) => pick(random, [..."6789"]) + digits(random, 9);

export const aadhaar = (random: Random) =>
  addCheckDigit(pick(random, [..."23456789"]) + digits(random, 10), hasValidChecksum);

export const card = (random: Random) =>
  addCheckDigit(pick(random, ["4", "51", "52", "60", "65", "81"]).padEnd(2, "5") + digits(random, 13), passesLuhn);

const username = (random: Random) =>
  pick(random, FIRST_NAMES).toLowerCase() +
  pick(random, ["", ".", "_"]) +
  pick(random, LAST_NAMES).toLowerCase() +
  pick(random, ["", digits(random, 2)]);

export const email = (random: Random) =>
  `${username(random)}@${pick(random, ["example.com", "example.co.in", "mail.example.org"])}`;

export const upi = (random: Random) =>
  `${pick(random, [username(random), phone(random)])}@${pick(random, ["okaxis", "ybl", "paytm", "okhdfcbank", "upi"])}`;

export const name = (random: Random) => `${pick(random, FIRST_NAMES)} ${pick(random, LAST_NAMES)}`;

export const address = (random: Random) =>
  `${pick(random, ["", `House ${digits(random, 2)}, `])}${pick(random, AREAS)}, ${pick(random, CITIES)}`;

/** Splits digits into groups: group("987654", [3, 3], " ") gives "987 654". */
export function group(value: string, sizes: number[], separator: string): string {
  let position = 0;
  return sizes.map((size) => value.slice(position, (position += size))).join(separator);
}
