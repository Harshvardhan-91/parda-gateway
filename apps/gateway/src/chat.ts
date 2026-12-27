import { randomUUID } from "node:crypto";
import { findRepeatedNames, findSplitNumbers, redact, restore, Vault, type Finding } from "@parda/detection";
import type { RequestHandler } from "express";
import type { AskModel, ChatMessage, ModelReply, StreamModel } from "./model.ts";
import { sendStream } from "./stream.ts";
import { countHidden } from "./usage.ts";

export type Detect = (text: string) => Finding[] | Promise<Finding[]>;

const ROLES: unknown[] = ["system", "user", "assistant"];

const PLACEHOLDER_RULE: ChatMessage = {
  role: "system",
  content:
    "Some personal data was replaced with placeholders such as <NAME_1> or <PAN_1>. " +
    "When you refer to one, copy it exactly, including the < and >. " +
    "Never guess the real value and never invent new placeholders.",
};

/** Keeps only the role and content, so no other field can carry personal data to the AI. */
export function readMessages(value: unknown): ChatMessage[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;

  const messages: ChatMessage[] = [];
  for (const item of value) {
    if (!ROLES.includes(item?.role) || typeof item.content !== "string") return undefined;
    messages.push({ role: item.role, content: item.content });
  }
  return messages;
}

/**
 * Hides personal data in every message. The vault can put it back in the reply.
 * `findings` has one list for each message that was passed in.
 */
export async function hideMessages(messages: ChatMessage[], detect: Detect, hiddenTypes?: string[] | null) {
  const found = await Promise.all(messages.map(async ({ content }) => detect(content)));
  // A name found in one message is hidden in all of them.
  const withNames = findRepeatedNames(
    messages.map(({ content }) => content),
    found,
  );
  const vault = new Vault();
  const findings = findSplitNumbers(
    messages.map(({ role, content }) => ({ text: content, isUser: role === "user" })),
    withNames,
    vault,
  );
  const kept = hiddenTypes
    ? findings.map((list) => list.filter((finding) => hiddenTypes.includes(finding.type)))
    : findings;
  const hidden = messages.map(({ role, content }, i) => ({
    role,
    content: redact(content, kept[i]!, vault),
  }));
  return { messages: [PLACEHOLDER_RULE, ...hidden], findings: kept, vault };
}

/** Hides personal data, asks the AI, then puts the real values back in its reply. */
export function chatHandler(
  detect: Detect,
  askModel: AskModel | undefined,
  streamModel: StreamModel | undefined,
): RequestHandler {
  return async (req, res) => {
    const messages = readMessages(req.body?.messages);
    if (!messages) {
      res.status(400).json({ error: "invalid_messages" });
      return;
    }
    const wantsStream = Boolean(req.body.stream);
    if (wantsStream ? !streamModel : !askModel) {
      res.status(503).json({ error: "model_not_configured" });
      return;
    }

    // The app sends the whole conversation every time, so one vault per request is enough.
    let hidden: Awaited<ReturnType<typeof hideMessages>>;
    try {
      hidden = await hideMessages(messages, detect, res.locals.hiddenTypes);
    } catch {
      // Fail closed: if we can't hide the data, the AI gets nothing.
      res.status(503).json({ error: "detection_failed" });
      return;
    }

    // Older messages come again with every request, and were already counted the first time.
    const firstNew = messages.findLastIndex(({ role }) => role === "assistant") + 1;
    countHidden(res, hidden.findings.slice(firstNew).flat());

    if (wantsStream) {
      await sendStream(res, (signal) => streamModel!(hidden.messages, signal), hidden.vault);
      return;
    }

    let reply: ModelReply;
    try {
      reply = await askModel!(hidden.messages);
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
          message: { role: "assistant", content: restore(reply.content, hidden.vault) },
          finish_reason: reply.finishReason,
        },
      ],
    });
  };
}
