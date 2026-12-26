import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";

export const SESSION_SECONDS = 7 * 24 * 60 * 60;
export const MIN_PASSWORD_LENGTH = 12;

let saved: { password: string; key: Buffer } | undefined;

/** Turns the password into a signing key. It is slow on purpose, so it is done only once. */
function getKey(password: string): Buffer {
  if (saved?.password !== password) {
    saved = { password, key: scryptSync(password, "parda-gateway-session", 32) };
  }
  return saved.key;
}

const sign = (text: string, key: Buffer) => createHmac("sha256", key).update(text).digest();

/** Compares two passwords without showing, through the time it takes, how much of it was right. */
export function isSamePassword(typed: string, password: string): boolean {
  const key = getKey(password);
  return timingSafeEqual(sign(typed, key), sign(password, key));
}

/** A pass for the browser: when it ends, and a signature that only this server can make. */
export function createSession(password: string, now = Date.now()): string {
  const end = String(now + SESSION_SECONDS * 1000);
  return `${end}.${sign(end, getKey(password)).toString("base64url")}`;
}

/** Changing the password also ends every session, because the signatures no longer match. */
export function isValidSession(session: string, password: string, now = Date.now()): boolean {
  const [end = "", signature = ""] = session.split(".");
  if (!/^[0-9]{13}$/.test(end) || Number(end) <= now) return false;

  const expected = sign(end, getKey(password));
  const given = Buffer.from(signature, "base64url");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Allows a few wrong passwords, then makes everyone wait. */
export function createLimiter(maxWrong = 5, waitMs = 60_000) {
  let wrong = 0;
  let blockedUntil = 0;
  return {
    isBlocked: (now = Date.now()) => now < blockedUntil,
    addWrong(now = Date.now()) {
      wrong += 1;
      if (wrong < maxWrong) return;
      wrong = 0;
      blockedUntil = now + waitMs;
    },
    reset() {
      wrong = 0;
    },
  };
}
