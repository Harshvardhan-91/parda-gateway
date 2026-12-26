import type { RequestListener } from "node:http";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.ts";
import { createStreamModel, type ChatMessage, type ModelPiece, type StreamModel } from "../src/model.ts";
import { send, withServer } from "./send.ts";

// All personal data here is fake, and no test talks to the real Gemini.

const user = (content: string) => ({ role: "user" as const, content });
const body = JSON.stringify({ stream: true, messages: [user("Mera PAN ABCDE1234F hai")] });
const path = "/v1/chat/completions";

/** A pretend AI that sends these pieces. It fails at an Error. */
function pretendStream(...pieces: (string | Error)[]) {
  const received: ChatMessage[][] = [];
  const streamModel: StreamModel = async function* (messages) {
    received.push(messages);
    for (const piece of pieces) {
      if (piece instanceof Error) throw piece;
      yield { content: piece };
    }
    yield { content: "", finishReason: "length" };
  };
  return { streamModel, received };
}

const readEvents = (text: string) =>
  text
    .split("\n\n")
    .filter(Boolean)
    .map((event) => event.replace(/^data: /, ""));

const readText = (events: string[]) =>
  events
    .filter((event) => event.includes('"delta"'))
    .map((event) => JSON.parse(event).choices[0].delta.content ?? "")
    .join("");

describe("POST /v1/chat/completions with stream", () => {
  it("hides the PAN from the AI and puts it back, even when the placeholder is cut", async () => {
    const { streamModel, received } = pretendStream("PAN <P", "AN_", "1> mil", " gaya");
    const response = await send(createApp({ streamModel }), path, body);
    const events = readEvents(response.body);

    expect(received[0]?.at(-1)).toEqual(user("Mera PAN <PAN_1> hai"));
    expect(readText(events)).toBe("PAN ABCDE1234F mil gaya");
    expect(response.body).not.toContain("<P");
  });

  it("uses the same format as OpenAI", async () => {
    const { streamModel } = pretendStream("hi");
    const events = readEvents((await send(createApp({ streamModel }), path, body)).body);
    const chunks = events.slice(0, -1).map((event) => JSON.parse(event));

    expect(events.at(-1)).toBe("[DONE]");
    expect(chunks.map((chunk) => chunk.choices)).toEqual([
      [{ index: 0, delta: { role: "assistant", content: "" }, finish_reason: null }],
      [{ index: 0, delta: { content: "hi" }, finish_reason: null }],
      [{ index: 0, delta: {}, finish_reason: "length" }],
    ]);
    expect(new Set(chunks.map((chunk) => chunk.id)).size).toBe(1);
    expect(chunks[0]).toMatchObject({ object: "chat.completion.chunk", created: expect.any(Number) });
  });

  it("sends each piece at once, without waiting for the end", async () => {
    let finish = () => {};
    const waiting = new Promise<void>((resolve) => (finish = resolve));
    const streamModel: StreamModel = async function* () {
      yield { content: "first" };
      await waiting;
      yield { content: "second", finishReason: "stop" };
    };

    await withServer(createApp({ streamModel }), async (url) => {
      const response = await post(url, body);
      const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
      let text = "";
      while (!text.includes("first")) text += (await reader.read()).value;
      expect(text).not.toContain("second");

      finish();
      for (let part = await reader.read(); !part.done; part = await reader.read()) text += part.value;
      expect(text).toContain("second");
    });
  });

  it("stops the AI when the user closes the connection", async () => {
    let stopped = false;
    const streamModel: StreamModel = async function* (_messages, signal) {
      yield { content: "first" };
      await new Promise((resolve) => signal.addEventListener("abort", resolve));
      stopped = true;
    };

    await withServer(createApp({ streamModel }), async (url) => {
      const user = new AbortController();
      const response = await post(url, body, user.signal);
      await response.body!.getReader().read();
      user.abort();
      await vi.waitFor(() => expect(stopped).toBe(true));
    });
  });

  it("does not ask the AI when detection crashes", async () => {
    const { streamModel, received } = pretendStream("ok");
    const detect = () => {
      throw new Error("crashed");
    };
    const response = await send(createApp({ streamModel, detect }), path, body);

    expect(response).toEqual({ status: 503, body: '{"error":"detection_failed"}' });
    expect(received).toEqual([]);
  });

  it.each([
    ["fails at once", [new Error("failed on ABCDE1234F")]],
    ["sends no text", []],
  ])("returns 502 when the AI %s", async (_name, pieces) => {
    const { streamModel } = pretendStream(...pieces);
    const response = await send(createApp({ streamModel }), path, body);
    expect(response).toEqual({ status: 502, body: '{"error":"model_failed"}' });
  });

  it("ends without [DONE] when the AI fails in the middle, and logs nothing", async () => {
    const logs = (["log", "warn", "error"] as const).map((name) =>
      vi.spyOn(console, name).mockImplementation(() => {}),
    );
    const { streamModel } = pretendStream("PAN ", new Error("failed on ABCDE1234F"));
    const response = await send(createApp({ streamModel }), path, body);
    const events = readEvents(response.body);

    expect(readText(events)).toBe("PAN ");
    expect(events.at(-1)).toBe('{"error":{"message":"model_failed"}}');
    expect(response.body).not.toContain("ABCDE1234F");
    for (const log of logs) expect(log).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("returns 503 when no AI is set up", async () => {
    expect((await send(createApp(), path, body)).status).toBe(503);
  });
});

function post(url: string, content: string, signal?: AbortSignal) {
  return fetch(url + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: content,
    ...(signal && { signal }),
  });
}

describe("createStreamModel", () => {
  /** Reads a whole reply from a pretend Gemini. */
  async function read(gemini: RequestListener): Promise<ModelPiece[]> {
    return withServer(gemini, async (baseUrl) => {
      const stream = createStreamModel({ apiKey: "fake-key", model: "test-model", baseUrl });
      const pieces: ModelPiece[] = [];
      for await (const piece of stream([user("hello")], new AbortController().signal)) pieces.push(piece);
      return pieces;
    });
  }

  const reply = (...chunks: (string | Buffer)[]): RequestListener => async (_req, res) => {
    for (const chunk of chunks) {
      res.write(chunk);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    res.end();
  };
  const event = (content: string, finish_reason: string | null = null) =>
    `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason }] })}\n\n`;

  it("asks for a stream", async () => {
    let request = {};
    await read(async (req, res) => {
      let text = "";
      for await (const chunk of req) text += chunk;
      request = { key: req.headers.authorization, body: JSON.parse(text) };
      res.end(event("hi", "stop"));
    });
    expect(request).toEqual({
      key: "Bearer fake-key",
      body: { model: "test-model", messages: [user("hello")], stream: true },
    });
  });

  it("reads lines and Hindi letters that are cut in two", async () => {
    const bytes = Buffer.from(event("नमस्ते") + event("ji", "stop") + "data: [DONE]\n\n");
    const cut = bytes.indexOf(Buffer.from("म")) + 1;
    expect(await read(reply(bytes.subarray(0, cut), bytes.subarray(cut)))).toEqual([
      { content: "नमस्ते", finishReason: undefined },
      { content: "ji", finishReason: "stop" },
    ]);
  });

  it("skips comments and events without a reply", async () => {
    const pieces = await read(reply(": ping\n\n", 'data: {"choices":[]}\r\n\r\n', event("hi", "stop")));
    expect(pieces).toEqual([{ content: "hi", finishReason: "stop" }]);
  });

  it.each([
    ["the reply stops in the middle", event("hel"), "Model stopped before the end"],
    ["the reply is broken", "data: ABCDE1234F\n\n", "Model sent a broken reply"],
    ["Gemini sends an error", 'data: {"error":"ABCDE1234F"}\n\n', "Model failed during the reply"],
  ])("fails when %s, without repeating it", async (_name, text, message) => {
    const error = await read(reply(text)).catch((reason: unknown) => reason);
    expect((error as Error).message).toBe(message);
  });
});
