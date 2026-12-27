export type Message = { role: "system" | "user" | "assistant"; content: string };

/** Where personal data was found. Never holds the value itself, so it is safe to log. */
export type Finding = {
  /** Such as "PAN", "PHONE" or "NAME". */
  type: string;
  /** Position of the first character. */
  start: number;
  /** Position just after the last character. */
  end: number;
  /** Confidence from 0 to 1. */
  score: number;
};

export type PardaOptions = {
  /** Starts with "parda_". Not needed when the gateway runs without API keys. */
  apiKey?: string | undefined;
  /** Where the gateway runs. The default is http://localhost:8080. */
  url?: string;
};

export type RequestOptions = {
  /** Stops the request early, for example AbortSignal.timeout(30_000). */
  signal?: AbortSignal;
};

/** Holds only a code and a status, never the message, so it is safe to log. */
export class PardaError extends Error {
  override name = "PardaError";
  /** Such as "invalid_api_key" or "detection_failed". */
  readonly code: string;
  /** The HTTP status, if the gateway answered. */
  readonly status: number | undefined;

  constructor(code: string, status?: number) {
    super(`Parda Gateway: ${code}`);
    this.code = code;
    this.status = status;
  }
}

/** Use it only on a server. In a browser, everyone could read the API key. */
export class Parda {
  // Private, so the key doesn't show up when someone prints this object.
  readonly #url: string;
  readonly #headers: Record<string, string>;

  constructor({ apiKey, url = "http://localhost:8080" }: PardaOptions = {}) {
    this.#url = url.replace(/\/+$/, "");
    this.#headers = {
      "Content-Type": "application/json",
      ...(apiKey && { Authorization: `Bearer ${apiKey}` }),
    };
  }

  /** Hides personal data in a text. Nothing is sent to an AI. */
  async redact(text: string, options?: RequestOptions): Promise<{ text: string; findings: Finding[] }> {
    const response = await this.#post("/v1/redact", { text }, options);
    const body = await readJson(response, options);
    if (typeof body?.text !== "string" || !Array.isArray(body.findings)) throw unexpected(response);
    return { text: body.text, findings: body.findings };
  }

  /** Asks the AI. It sees only placeholders, and the reply has the real values. */
  async chat(
    messages: string | Message[],
    options?: RequestOptions,
  ): Promise<{ text: string; finishReason: string }> {
    const response = await this.#post("/v1/chat/completions", { messages: toMessages(messages) }, options);
    const choice = (await readJson(response, options))?.choices?.[0];
    if (typeof choice?.message?.content !== "string") throw unexpected(response);
    return { text: choice.message.content, finishReason: choice.finish_reason };
  }

  /** Like chat, but gives the reply piece by piece. Fails if the reply is not complete. */
  async *stream(messages: string | Message[], options?: RequestOptions): AsyncGenerator<string, void> {
    const body = { messages: toMessages(messages), stream: true };
    const response = await this.#post("/v1/chat/completions", body, options);
    if (!response.body || !response.headers.get("content-type")?.startsWith("text/event-stream")) {
      await response.body?.cancel();
      throw unexpected(response);
    }

    for await (const data of readEvents(response.body, options)) {
      if (data === "[DONE]") return;
      const event = parseJson(data);
      if (event?.error) throw new PardaError(String(event.error.message), response.status);
      const text: unknown = event?.choices?.[0]?.delta?.content;
      if (typeof text === "string" && text) yield text;
    }
    throw new PardaError("reply_incomplete", response.status);
  }

  async #post(path: string, body: unknown, options?: RequestOptions): Promise<Response> {
    let response: Response;
    try {
      response = await fetch(this.#url + path, {
        method: "POST",
        headers: this.#headers,
        body: JSON.stringify(body),
        // A redirect could send the raw message to another place.
        redirect: "error",
        signal: options?.signal ?? null,
      });
    } catch {
      throw connectionError("gateway_offline", options);
    }
    if (response.ok) return response;

    const code: unknown = (await readJson(response, options))?.error;
    throw typeof code === "string" ? new PardaError(code, response.status) : unexpected(response);
  }
}

const toMessages = (messages: string | Message[]): Message[] =>
  typeof messages === "string" ? [{ role: "user", content: messages }] : messages;

const unexpected = (response: Response) => new PardaError("unexpected_reply", response.status);

/** If the app itself stopped the request, it gets its own reason back. */
const connectionError = (code: string, options?: RequestOptions): unknown =>
  options?.signal?.aborted ? options.signal.reason : new PardaError(code);

// The reply can be anything, so every field is checked where it is used.
function parseJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

async function readJson(response: Response, options?: RequestOptions): Promise<any> {
  try {
    return parseJson(await response.text());
  } catch {
    throw connectionError("reply_incomplete", options);
  }
}

/** Reads "data: ..." events. The network can cut the text anywhere, even inside a letter. */
async function* readEvents(body: ReadableStream<Uint8Array>, options?: RequestOptions): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let waiting = "";
  try {
    while (true) {
      const part = await reader.read().catch(() => {
        throw connectionError("reply_incomplete", options);
      });
      if (part.done) return;
      const events = (waiting + decoder.decode(part.value, { stream: true })).split("\n\n");
      waiting = events.pop()!;
      for (const event of events) if (event.startsWith("data: ")) yield event.slice("data: ".length);
    }
  } finally {
    // Closes the connection when the app stops reading, and then the gateway stops the AI too.
    await reader.cancel().catch(() => {});
  }
}
