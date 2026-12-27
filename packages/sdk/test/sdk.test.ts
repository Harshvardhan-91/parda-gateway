import { createServer, type RequestListener } from "node:http";
import { inspect } from "node:util";
import { describe, expect, it } from "vitest";
import { createApp } from "../../../apps/gateway/src/app.ts";
import type { ChatMessage, StreamModel } from "../../../apps/gateway/src/model.ts";
import { withServer } from "../../../apps/gateway/test/send.ts";
import { Parda, PardaError } from "../src/index.ts";

// These tests use the real gateway with a pretend AI, so the SDK and the gateway can't drift apart.
// All personal data here is fake.

const KEY = "parda_fake-key";
const TEXT = "Mera PAN ABCDE1234F hai";
const findProject = async (key: string) => (key === KEY ? 1 : undefined);

/** Starts the gateway and gives the test an SDK that is connected to it. */
const withParda = <T>(app: RequestListener, use: (parda: Parda) => Promise<T>, apiKey = KEY) =>
  withServer(app, (url) => use(new Parda({ apiKey, url })));

const EVERY_CALL: ((parda: Parda) => Promise<unknown>)[] = [
  (parda) => parda.redact("hi"),
  (parda) => parda.chat("hi"),
  (parda) => readAll(parda.stream("hi")),
];

async function readAll(pieces: AsyncIterable<string>) {
  const all: string[] = [];
  for await (const piece of pieces) all.push(piece);
  return all;
}

const reply =
  (type: string, ...parts: (string | Buffer)[]): RequestListener =>
  async (_req, res) => {
    res.writeHead(200, { "Content-Type": type });
    for (const part of parts) {
      res.write(part);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    res.end();
  };

describe("redact", () => {
  it("returns the safe text and where the data was", async () => {
    const result = await withParda(createApp({ findProject }), (parda) => parda.redact(TEXT));
    expect(result.text).toBe("Mera PAN <PAN_1> hai");
    expect(result.findings).toEqual([{ type: "PAN", start: 9, end: 19, score: expect.any(Number) }]);
  });

  it("works with a / at the end of the address, and without a key", async () => {
    const result = await withServer(createApp(), (url) => new Parda({ url: `${url}/` }).redact(TEXT));
    expect(result.text).toBe("Mera PAN <PAN_1> hai");
  });
});

describe("chat", () => {
  it("hides the data from the AI and returns the reply with the real values", async () => {
    const received: ChatMessage[][] = [];
    const askModel = async (messages: ChatMessage[]) => {
      received.push(messages);
      return { content: "Done: <PAN_1>", finishReason: "length" };
    };
    const result = await withParda(createApp({ findProject, askModel }), (parda) => parda.chat(TEXT));

    expect(result).toEqual({ text: "Done: ABCDE1234F", finishReason: "length" });
    expect(received[0]?.at(-1)).toEqual({ role: "user", content: "Mera PAN <PAN_1> hai" });
  });

  it("sends a whole conversation", async () => {
    const received: ChatMessage[][] = [];
    const askModel = async (messages: ChatMessage[]) => {
      received.push(messages);
      return { content: "ok", finishReason: "stop" };
    };
    const messages: ChatMessage[] = [
      { role: "system", content: "Be short" },
      { role: "user", content: "hi" },
      { role: "assistant", content: "hello" },
      { role: "user", content: "bye" },
    ];
    await withParda(createApp({ askModel }), (parda) => parda.chat(messages));
    expect(received[0]?.slice(1)).toEqual(messages);
  });
});

describe("stream", () => {
  it("gives the reply piece by piece, with the real values", async () => {
    const streamModel: StreamModel = async function* () {
      yield { content: "PAN <P" };
      yield { content: "AN_1> mila" };
      yield { content: " 🙂", finishReason: "stop" };
    };
    const pieces = await withParda(createApp({ streamModel }), (parda) => readAll(parda.stream(TEXT)));
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.join("")).toBe("PAN ABCDE1234F mila 🙂");
  });

  it("reads pieces that the network cut in the middle", async () => {
    const event = Buffer.from('data: {"choices":[{"delta":{"content":"नमस्ते"}}]}\n\ndata: [DONE]\n\n');
    const bytes = Array.from(event, (byte) => Buffer.from([byte]));
    expect(await withParda(reply("text/event-stream", ...bytes), (parda) => readAll(parda.stream("hi")))).toEqual([
      "नमस्ते",
    ]);
  });

  it("stops the AI when the app stops reading", async () => {
    let onStop = () => {};
    const stopped = new Promise<void>((resolve) => (onStop = resolve));
    const streamModel: StreamModel = async function* (_messages, signal) {
      signal.addEventListener("abort", onStop);
      yield { content: "first" };
      await stopped;
    };
    await withParda(createApp({ streamModel }), async (parda) => {
      for await (const _piece of parda.stream("hi")) break;
      await stopped;
    });
  });

  it("fails when the AI breaks in the middle", async () => {
    const streamModel: StreamModel = async function* () {
      yield { content: "half" };
      throw new Error("secret reason");
    };
    const pieces: string[] = [];
    const read = withParda(createApp({ streamModel }), async (parda) => {
      for await (const piece of parda.stream("hi")) pieces.push(piece);
    });
    await expect(read).rejects.toMatchObject({ code: "model_failed" });
    expect(pieces).toEqual(["half"]);
  });

  it("fails when the reply ends too early", async () => {
    const half = reply("text/event-stream", 'data: {"choices":[{"delta":{"content":"half"}}]}\n\n');
    const read = withParda(half, (parda) => readAll(parda.stream("hi")));
    await expect(read).rejects.toMatchObject({ code: "reply_incomplete" });
  });
});

describe("errors", () => {
  it("have the gateway's code and status, and never the message", async () => {
    const app = createApp({
      detect: () => {
        throw new Error(TEXT);
      },
      askModel: async () => ({ content: "", finishReason: "stop" }),
    });
    const error = await withParda(app, (parda) => parda.chat(TEXT)).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PardaError);
    expect(error).toMatchObject({ code: "detection_failed", status: 503 });
    expect(inspect(error)).not.toContain("ABCDE1234F");
  });

  it("say when the key is wrong", async () => {
    for (const use of EVERY_CALL) {
      const call = withParda(createApp({ findProject }), use, "wrong");
      await expect(call).rejects.toMatchObject({ code: "invalid_api_key", status: 401 });
    }
  });

  it("say when the gateway is not running", async () => {
    const url = await withServer(createApp(), async (address) => address);
    await expect(new Parda({ url }).redact("hi")).rejects.toMatchObject({ code: "gateway_offline" });
  });

  it.each([
    ["text/html", "<h1>Welcome</h1>"],
    ["application/json", "{}"],
    ["application/json", "null"],
  ])("say when something else answers with %s %s", async (type, body) => {
    for (const use of EVERY_CALL) {
      await expect(withParda(reply(type, body), use)).rejects.toMatchObject({ code: "unexpected_reply" });
    }
  });

  it("don't hide that the app itself stopped the request", async () => {
    const app = createApp({ askModel: () => new Promise(() => {}) });
    const call = withParda(app, (parda) => parda.chat("hi", { signal: AbortSignal.timeout(50) }));
    await expect(call).rejects.toMatchObject({ name: "TimeoutError" });
  });
});

describe("safety", () => {
  it("never follows a redirect, so messages can't be sent to another place", async () => {
    let wasCalled = false;
    const other = createServer((_req, res) => {
      wasCalled = true;
      res.end("{}");
    });
    await withServer(other.listeners("request")[0] as RequestListener, async (otherUrl) => {
      const redirect: RequestListener = (_req, res) => void res.writeHead(307, { Location: otherUrl }).end();
      await expect(withParda(redirect, (parda) => parda.redact(TEXT))).rejects.toBeInstanceOf(PardaError);
    });
    expect(wasCalled).toBe(false);
  });

  it("doesn't show the key when the SDK is printed", () => {
    const parda = new Parda({ apiKey: KEY });
    expect(inspect(parda, { showHidden: true }) + JSON.stringify(parda)).not.toContain(KEY);
  });
});
