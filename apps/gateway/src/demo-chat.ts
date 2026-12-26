import type { Finding, Vault } from "@parda/detection";
import type { RequestHandler } from "express";
import { hideMessages, type Detect } from "./chat.ts";
import type { AskModel, ChatMessage, ModelReply } from "./model.ts";

/** A piece of text. It has a type only if it is personal data or stands for it. */
type Segment = { text: string; type?: string };

const MAX_LENGTH = 2000;

const STYLE: ChatMessage = {
  role: "system",
  content:
    "Reply in plain text without markdown, in at most three short sentences. " +
    "Use the same language and script as the user.",
};

/** Cuts the text into pieces at each finding. */
function markFindings(text: string, findings: Finding[]): Segment[] {
  const segments: Segment[] = [];
  let position = 0;
  for (const { type, start, end } of findings) {
    segments.push({ text: text.slice(position, start) }, { text: text.slice(start, end), type });
    position = end;
  }
  segments.push({ text: text.slice(position) });
  return segments.filter((segment) => segment.text);
}

/** Cuts the text into pieces at each placeholder, and can swap them for the real values. */
function markPlaceholders(text: string, vault: Vault, showValues: boolean): Segment[] {
  return text
    .split(/(<[A-Z]+_[0-9]+>)/i)
    .filter(Boolean)
    .map((part) => {
      const value = vault.reveal(part);
      if (value === undefined) return { text: part };

      const type = part.slice(1, part.lastIndexOf("_")).toUpperCase();
      const shown = showValues ? value : part;
      // TEXT is something the user typed that only looks like a placeholder.
      return type === "TEXT" ? { text: shown } : { text: shown, type };
    });
}

/** Used by the demo page. Returns every step of one chat, so the page can show what was hidden. */
export function demoChatHandler(detect: Detect, askModel: AskModel | undefined): RequestHandler {
  return async (req, res) => {
    const text: unknown = req.body?.text;
    if (typeof text !== "string" || !text.trim() || text.length > MAX_LENGTH) {
      res.status(400).json({ error: "invalid_text" });
      return;
    }
    if (!askModel) {
      res.status(503).json({ error: "model_not_configured" });
      return;
    }

    let typed: Segment[];
    let hidden: Awaited<ReturnType<typeof hideMessages>>;
    try {
      hidden = await hideMessages([STYLE, { role: "user", content: text }], detect);
      typed = markFindings(text, hidden.findings.at(-1)!);
    } catch {
      res.status(503).json({ error: "detection_failed" });
      return;
    }

    let reply: ModelReply;
    try {
      reply = await askModel(hidden.messages);
    } catch {
      res.status(502).json({ error: "model_failed" });
      return;
    }

    const received = hidden.messages.at(-1)?.content ?? "";
    res.json({
      typed,
      received: markPlaceholders(received, hidden.vault, false),
      replied: markPlaceholders(reply.content, hidden.vault, false),
      restored: markPlaceholders(reply.content, hidden.vault, true),
    });
  };
}
