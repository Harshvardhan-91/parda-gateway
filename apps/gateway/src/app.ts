import { detect as detectWithRules, findRepeatedNames, redact } from "@parda/detection";
import express, { type ErrorRequestHandler, type Express } from "express";
import { requireKey, type FindProject } from "./auth.ts";
import { chatHandler, type Detect } from "./chat.ts";
import { demoChatHandler, demoCheckHandler } from "./demo-chat.ts";
import { limitPerMinute } from "./demo-guard.ts";
import type { AskModel, StreamModel } from "./model.ts";
import { countHidden, trackUsage, type SaveUsage } from "./usage.ts";

const DEMO_CHATS_PER_MINUTE = 20;

type Options = {
  /** Finds personal data. Without it, only the rules run and names are not found. */
  detect?: Detect;
  /** Without it, only /v1/redact works. */
  askModel?: AskModel | undefined;
  /** Used when an app asks for the reply piece by piece. */
  streamModel?: StreamModel | undefined;
  /** Checks API keys. Without it, everyone who can connect can use the gateway. */
  findProject?: FindProject | undefined;
  /** Saves how much each project uses the gateway. Works only together with findProject. */
  saveUsage?: SaveUsage | undefined;
  /** Adds the endpoints used by the demo page. */
  demo?: boolean;
};

/** Builds the API. */
export function createApp({
  detect = detectWithRules,
  askModel,
  streamModel,
  findProject,
  saveUsage,
  demo = false,
}: Options = {}): Express {
  const app = express();
  app.disable("x-powered-by");
  app.get("/health", (_req, res) => void res.json({ status: "ok" }));
  // Before the message is read, so strangers can't make the gateway do any work.
  if (findProject) app.use("/v1", requireKey(findProject));
  app.use(express.json({ limit: "100kb" }));

  app.post("/v1/redact", trackUsage("redact", saveUsage), async (req, res) => {
    const text: unknown = req.body?.text;
    if (typeof text !== "string") {
      res.status(400).json({ error: "text_must_be_a_string" });
      return;
    }

    try {
      const found = findRepeatedNames([text], [await detect(text)])[0]!;
      const hiddenTypes = res.locals.hiddenTypes as string[] | null | undefined;
      const findings = hiddenTypes ? found.filter((finding) => hiddenTypes.includes(finding.type)) : found;
      const hidden = redact(text, findings);
      countHidden(res, findings);
      res.json({ text: hidden, findings });
    } catch {
      // Fail closed: never send the original text back.
      res.status(503).json({ error: "detection_failed" });
    }
  });

  app.post(
    "/v1/chat/completions",
    trackUsage("chat", saveUsage),
    chatHandler(detect, askModel, streamModel),
  );

  if (demo) {
    app.post("/demo/chat", limitPerMinute(DEMO_CHATS_PER_MINUTE), demoChatHandler(detect, askModel));
    app.post("/demo/check", demoCheckHandler(detect));
  } else {
    app.use("/demo", (_req, res) => void res.status(403).json({ error: "demo_off" }));
  }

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
