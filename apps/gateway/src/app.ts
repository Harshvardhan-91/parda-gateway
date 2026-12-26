import { detect as detectAll, redact, type Finding } from "@parda/detection";
import express, { type ErrorRequestHandler, type Express } from "express";
import { chatHandler } from "./chat.ts";
import type { AskModel } from "./model.ts";

type Options = {
  /** Tests can pass their own to see what happens when detection crashes. */
  detect?: (text: string) => Finding[];
  /** Without it, only /v1/redact works. */
  askModel?: AskModel | undefined;
};

/** Builds the API. */
export function createApp({ detect = detectAll, askModel }: Options = {}): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));

  app.post("/v1/redact", (req, res) => {
    const text: unknown = req.body?.text;
    if (typeof text !== "string") {
      res.status(400).json({ error: "text_must_be_a_string" });
      return;
    }

    try {
      const findings = detect(text);
      res.json({ text: redact(text, findings), findings });
    } catch {
      // Fail closed: never send the original text back.
      res.status(503).json({ error: "detection_failed" });
    }
  });

  app.post("/v1/chat/completions", chatHandler(detect, askModel));

  app.use(handleError);
  return app;
}

/**
 * Express's own error handler prints the error, and a JSON error can contain the user's text.
 * This one returns only a safe status and never prints or returns the error itself.
 */
const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  const status: unknown = error?.status;
  if (typeof status === "number" && status >= 400 && status < 500) {
    res.status(status).json({ error: status === 413 ? "message_too_large" : "invalid_request" });
    return;
  }
  res.status(500).json({ error: "internal_error" });
};
