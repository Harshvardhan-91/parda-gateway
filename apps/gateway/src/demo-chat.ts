import type { Finding, Vault } from "@parda/detection";
import type { RequestHandler } from "express";
import { hideMessages, readMessages, type Detect } from "./chat.ts";
import type { AskModel, ChatMessage, ModelReply } from "./model.ts";

/** A piece of text. It has a type only if it is personal data or stands for it. */
type Segment = { text: string; type?: string };

/** For one new message, and for the whole chat. */
const MAX_LENGTH = 2000;
const MAX_CHAT_LENGTH = 20_000;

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

/** The page may only send a chat between a person and the AI, and the person speaks last. */
function isDemoChat(messages: ChatMessage[]): boolean {
  const last = messages.at(-1)!;
  return (
    messages.every(({ role }) => role !== "system") &&
    last.role === "user" &&
    last.content.trim() !== "" &&
    last.content.length <= MAX_LENGTH
  );
}

/**
 * Used by the demo page. Returns every message in two ways: as the user sees it, and as the AI
 * sees it. Old messages are included, because a new one can change what is hidden in them.
 */
export function demoChatHandler(detect: Detect, askModel: AskModel | undefined): RequestHandler {
  return async (req, res) => {
    const messages = readMessages(req.body?.messages);
    if (!messages || !isDemoChat(messages)) {
      res.status(400).json({ error: "invalid_messages" });
      return;
    }
    if (messages.reduce((sum, { content }) => sum + content.length, 0) > MAX_CHAT_LENGTH) {
      res.status(400).json({ error: "chat_too_long" });
      return;
    }
    if (!askModel) {
      res.status(503).json({ error: "model_not_configured" });
      return;
    }

    let hidden: Awaited<ReturnType<typeof hideMessages>>;
    try {
      hidden = await hideMessages([STYLE, ...messages], detect);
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

    const { vault } = hidden;
    const findings = hidden.findings.slice(-messages.length);
    const sent = hidden.messages.slice(-messages.length);
    res.json({
      messages: [
        ...messages.map(({ role, content }, i) => ({
          role,
          you: markFindings(content, findings[i]!),
          gemini: markPlaceholders(sent[i]!.content, vault, false),
        })),
        {
          role: "assistant",
          you: markPlaceholders(reply.content, vault, true),
          gemini: markPlaceholders(reply.content, vault, false),
        },
      ],
    });
  };
}

/** Finds personal data while the user is still typing. The AI is not asked. */
export function demoCheckHandler(detect: Detect): RequestHandler {
  return async (req, res) => {
    const text: unknown = req.body?.text;
    if (typeof text !== "string" || text.length > MAX_LENGTH) {
      res.status(400).json({ error: "invalid_text" });
      return;
    }
    try {
      res.json({ segments: markFindings(text, await detect(text)) });
    } catch {
      res.status(503).json({ error: "detection_failed" });
    }
  };
}
