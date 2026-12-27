import type { RequestHandler } from "express";

const LOCAL_HOSTS = ["127.0.0.1", "localhost", "::1"];
const MINUTE_MS = 60_000;

/**
 * The demo page uses the Gemini key without asking for an API key. So it is on only while nobody
 * else can connect, unless DEMO=on says that this is really wanted.
 */
export function isDemoOn(setting: string | undefined, host: string): boolean {
  return setting ? setting === "on" : LOCAL_HOSTS.includes(host);
}

/** One limit for all visitors together, because they all use the same Gemini key. */
export function limitPerMinute(max: number, now: () => number = Date.now): RequestHandler {
  let start = now();
  let count = 0;
  return (_req, res, next) => {
    if (now() - start >= MINUTE_MS) {
      start = now();
      count = 0;
    }
    count += 1;
    if (count > max) {
      res.status(429).json({ error: "demo_busy" });
      return;
    }
    next();
  };
}
