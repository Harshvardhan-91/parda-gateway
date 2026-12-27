import { setTimeout as sleep } from "node:timers/promises";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type ModelReply = { content: string; finishReason: string };

/** Sends messages to an AI model and returns its reply. Tests use a pretend one. */
export type AskModel = (messages: ChatMessage[]) => Promise<ModelReply>;

/** One small piece of a reply. The last one also says why the reply ended. */
export type ModelPiece = { content: string; finishReason?: string | undefined };

/** Like AskModel, but gives the reply piece by piece. Stops when `signal` is aborted. */
export type StreamModel = (messages: ChatMessage[], signal: AbortSignal) => AsyncIterable<ModelPiece>;

type ModelOptions = {
  apiKey: string;
  model: string;
  baseUrl?: string;
  /** How long to wait before each new try when the AI is busy. */
  retryAfterMs?: number[];
};

// Gemini also accepts the OpenAI request format at this address.
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const TIMEOUT_MS = 60_000;
const RETRY_AFTER_MS = [500, 1500];

/** Small and fast. Set GEMINI_MODEL in .env to use another one. */
export const DEFAULT_MODEL = "gemini-flash-lite-latest";

async function callModel(
  { apiKey, model, baseUrl = GEMINI_URL, retryAfterMs = RETRY_AFTER_MS }: ModelOptions,
  body: { messages: ChatMessage[]; stream?: true },
  signal: AbortSignal,
): Promise<Response> {
  const waits = [...retryAfterMs];
  while (true) {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, ...body }),
      signal,
    });
    if (response.ok) return response;

    await response.body?.cancel();
    // 503 means that the AI is busy, and that often ends in a second.
    const wait = response.status === 503 ? waits.shift() : undefined;
    // The provider's error text is left out, because it can repeat what the user wrote.
    if (wait === undefined) throw new Error(`Model returned status ${response.status}`);
    await sleep(wait, undefined, { signal });
  }
}

export function createModel(options: ModelOptions): AskModel {
  return async (messages) => {
    const response = await callModel(options, { messages }, AbortSignal.timeout(TIMEOUT_MS));
    const body = (await response.json()) as {
      choices?: { message?: { content?: unknown }; finish_reason?: string }[];
    };
    const choice = body.choices?.[0];
    const content = choice?.message?.content;
    if (typeof content !== "string") throw new Error("Model returned no text");
    return { content, finishReason: choice?.finish_reason ?? "stop" };
  };
}

/** Reads the lines of a response as they arrive. */
async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let rest = "";
  for await (const bytes of body) {
    const lines = (rest + decoder.decode(bytes, { stream: true })).split(/\r?\n/);
    rest = lines.pop()!;
    yield* lines;
  }
  yield rest + decoder.decode();
}

/** Reads one line of a streamed reply. Returns undefined if it has nothing for us. */
function readPiece(data: string): ModelPiece | undefined {
  let body: {
    error?: unknown;
    choices?: { delta?: { content?: unknown }; finish_reason?: string | null }[];
  };
  try {
    body = JSON.parse(data);
  } catch {
    // The original error is left out, because it can repeat a part of the reply.
    throw new Error("Model sent a broken reply");
  }
  if (body?.error) throw new Error("Model failed during the reply");

  const choice = body?.choices?.[0];
  if (!choice) return undefined;
  const content = choice.delta?.content;
  return {
    content: typeof content === "string" ? content : "",
    finishReason: choice.finish_reason ?? undefined,
  };
}

export function createStreamModel(options: ModelOptions): StreamModel {
  return async function* (messages, signal) {
    // A long reply is fine, so the time limit starts again with every line.
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
    let isFinished = false;
    try {
      const anySignal = AbortSignal.any([signal, timeout.signal]);
      const response = await callModel(options, { messages, stream: true }, anySignal);
      if (!response.body) throw new Error("Model returned no text");

      for await (const line of readLines(response.body)) {
        timer.refresh();
        if (!line.startsWith("data:")) continue;
        const data = line.slice("data:".length).trim();
        if (data === "[DONE]") return;

        const piece = readPiece(data);
        if (!piece) continue;
        if (piece.finishReason) isFinished = true;
        yield piece;
      }
      // Without this, half a reply would look like a complete one.
      if (!isFinished) throw new Error("Model stopped before the end");
    } finally {
      clearTimeout(timer);
    }
  };
}
