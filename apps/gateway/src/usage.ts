import type { Usage } from "@parda/database";
import type { Finding } from "@parda/detection";
import type { RequestHandler, Response } from "express";

export type SaveUsage = (usage: Usage) => Promise<void>;

/** The app closed the connection before the reply was complete. */
const CLOSED_EARLY = 499;

/** Notes how many values of each type were hidden. Only the counts are kept. */
export function countHidden(res: Response, findings: Finding[]): void {
  const hidden: Record<string, number> = {};
  for (const { type } of findings) hidden[type] = (hidden[type] ?? 0) + 1;
  res.locals.hidden = hidden;
}

/** For a streamed reply that breaks in the middle, when the status 200 was already sent. */
export function markFailed(res: Response): void {
  res.locals.status = 502;
}

/** Saves one row for each request, after the reply is sent, so the user never waits for it. */
export function trackUsage(endpoint: Usage["endpoint"], saveUsage?: SaveUsage): RequestHandler {
  return (_req, res, next) => {
    const { projectId } = res.locals;
    if (saveUsage && projectId !== undefined) {
      const start = performance.now();
      res.on("close", async () => {
        const { hidden = {}, status = res.statusCode } = res.locals;
        try {
          await saveUsage({
            projectId,
            endpoint,
            status: res.writableFinished ? status : CLOSED_EARLY,
            durationMs: Math.round(performance.now() - start),
            hidden,
          });
        } catch {
          // The user already has the reply, so only this count is lost.
          console.error("Usage could not be saved. Is the database running?");
        }
      });
    }
    next();
  };
}
