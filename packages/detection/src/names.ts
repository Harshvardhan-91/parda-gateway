import { detect, mergeOverlaps } from "./detect.ts";
import { cleanText } from "./invisible.ts";
import type { Finding } from "./types.ts";

const TIMEOUT_MS = 30_000;

/** Checks the answer, because a wrong position would hide the wrong letters. */
function readFindings(body: unknown, length: number): Finding[] {
  const findings = (body as { findings?: unknown } | null)?.findings;
  if (!Array.isArray(findings)) throw new Error("The detector service sent a wrong answer");

  return findings.map((finding) => {
    const { start, end, score } = finding ?? {};
    const isValid =
      Number.isInteger(start) &&
      Number.isInteger(end) &&
      typeof score === "number" &&
      0 <= start &&
      start < end &&
      end <= length;
    if (!isValid) throw new Error("The detector service sent a wrong position");
    return { type: "NAME", start, end, score };
  });
}

/** Asks the Python service where the names are. It runs locally, next to the gateway. */
async function findNames(text: string, serviceUrl: string): Promise<Finding[]> {
  const response = await fetch(`${serviceUrl}/detect`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // Half of an emoji is not valid text in Python. "\uFFFD" has the same length.
    body: JSON.stringify({ text: text.replace(/\p{Surrogate}/gu, "\uFFFD") }),
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`The detector service returned status ${response.status}`);
  return readFindings(await response.json(), text.length);
}

/**
 * Runs the rules and also asks the Python service for names.
 * It throws if the service doesn't answer, so a message is never treated as checked by mistake.
 */
export function createDetectWithNames(serviceUrl: string) {
  return async (original: string): Promise<Finding[]> => {
    const { text, toOriginal } = cleanText(original);
    return toOriginal(mergeOverlaps([...detect(text), ...(await findNames(text, serviceUrl))]));
  };
}
