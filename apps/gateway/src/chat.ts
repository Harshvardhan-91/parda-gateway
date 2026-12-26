import { randomUUID } from "node:crypto";
import { redact, restore, Vault, type Finding } from "@parda/detection";
import type { RequestHandler } from "express";
import type { AskModel, ChatMessage, ModelReply } from "./model.ts";

const ROLES: unknown[] = ["system", "user", "assistant"];

const PLACEHOLDER_RULE: ChatMessage = {
  role: "system",
  content:
    "Some personal data was replaced with placeholders such as <PAN_1> or <PHONE_1>. " +
    "When you refer to one, copy it exactly, including the < and >. " +
    "Never guess the real value and never invent new placeholders.",
};

/** Keeps only the role and content, so no other field can carry personal data to the AI. */
function readMessages(value: unknown): ChatMessage[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;

  const messages: ChatMessage[] = [];
  for (const item of value) {
    if (!ROLES.includes(item?.role) || typeof item.content !== "string") return undefined;
    messages.push({ role: item.role, content: item.content });
  }
  return messages;
}

/** Hides personal data, asks the AI, then puts the real values back in its reply. */
export function chatHandler(
  detect: (text: string) => Finding[],
  askModel: AskModel | undefined,
): RequestHandler {
  return async (req, res) => {
    const messages = readMessages(req.body?.messages);
    if (!messages) {
      res.status(400).json({ error: "invalid_messages" });
      return;
    }
    if (req.body.stream) {
      res.status(400).json({ error: "streaming_not_supported" });
      return;
    }
    if (!askModel) {
      res.status(503).json({ error: "model_not_configured" });
      return;
    }

    // The app sends the whole conversation every time, so one vault per request is enough.
    const vault = new Vault();
    let hidden: ChatMessage[];
    try {
      hidden = messages.map(({ role, content }) => ({
        role,
        content: redact(content, detect(content), vault),
      }));
    } catch {
      // Fail closed: if we can't hide the data, the AI gets nothing.
      res.status(503).json({ error: "detection_failed" });
      return;
    }

    let reply: ModelReply;
    try {
      reply = await askModel([PLACEHOLDER_RULE, ...hidden]);
    } catch {
      res.status(502).json({ error: "model_failed" });
      return;
    }

    res.json({
      id: `chatcmpl-${randomUUID()}`,
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: restore(reply.content, vault) },
          finish_reason: reply.finishReason,
        },
      ],
    });
  };
}
