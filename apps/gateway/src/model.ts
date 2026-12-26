export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type ModelReply = { content: string; finishReason: string };

/** Sends messages to an AI model and returns its reply. Tests use a pretend one. */
export type AskModel = (messages: ChatMessage[]) => Promise<ModelReply>;

type ModelOptions = { apiKey: string; model: string; baseUrl?: string };

// Gemini also accepts the OpenAI request format at this address.
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const TIMEOUT_MS = 60_000;

/** Small and fast. Set GEMINI_MODEL in .env to use another one. */
export const DEFAULT_MODEL = "gemini-flash-lite-latest";

export function createModel({ apiKey, model, baseUrl = GEMINI_URL }: ModelOptions): AskModel {
  return async (messages) => {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // The provider's error text is left out, because it can repeat what the user wrote.
    if (!response.ok) throw new Error(`Model returned status ${response.status}`);

    const body = (await response.json()) as {
      choices?: { message?: { content?: unknown }; finish_reason?: string }[];
    };
    const choice = body.choices?.[0];
    const content = choice?.message?.content;
    if (typeof content !== "string") throw new Error("Model returned no text");
    return { content, finishReason: choice?.finish_reason ?? "stop" };
  };
}
