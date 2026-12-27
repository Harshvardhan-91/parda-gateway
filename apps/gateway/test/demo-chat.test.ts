import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import type { AskModel, ChatMessage } from "../src/model.ts";
import { send } from "./send.ts";

// All personal data here is fake, and no test talks to the real Gemini.

const user = (content: string) => ({ role: "user", content });
const gemini = (content: string) => ({ role: "assistant", content });
const say =
  (content: string): AskModel =>
  async () => ({ content, finishReason: "stop" });

const ask = (askModel: AskModel | undefined, messages: unknown) =>
  send(createApp({ demo: true, askModel }), "/demo/chat", JSON.stringify({ messages }));

describe("POST /demo/chat", () => {
  it("returns both views of every message, with personal data marked", async () => {
    let received: ChatMessage[] = [];
    const response = await ask(async (messages) => {
      received = messages;
      return { content: "PAN <PAN_1> mil gaya", finishReason: "stop" };
    }, [user("Mera PAN ABCDE1234F hai")]);

    expect(response.status).toBe(200);
    expect(JSON.parse(response.body)).toEqual({
      messages: [
        {
          role: "user",
          you: [{ text: "Mera PAN " }, { text: "ABCDE1234F", type: "PAN" }, { text: " hai" }],
          gemini: [{ text: "Mera PAN " }, { text: "<PAN_1>", type: "PAN" }, { text: " hai" }],
        },
        {
          role: "assistant",
          you: [{ text: "PAN " }, { text: "ABCDE1234F", type: "PAN" }, { text: " mil gaya" }],
          gemini: [{ text: "PAN " }, { text: "<PAN_1>", type: "PAN" }, { text: " mil gaya" }],
        },
      ],
    });
    expect(received.at(-1)?.content).toBe("Mera PAN <PAN_1> hai");
    expect(JSON.stringify(received)).not.toContain("ABCDE1234F");
  });

  it("remembers the chat, and hides old messages again", async () => {
    let received: ChatMessage[] = [];
    const response = await ask(async (messages) => {
      received = messages;
      return { content: "<PAN_1>", finishReason: "stop" };
    }, [user("PAN ABCDE1234F"), gemini("PAN ABCDE1234F mil gaya"), user("mera PAN kya tha?")]);
    const { messages } = JSON.parse(response.body);

    expect(received.slice(-3)).toEqual([
      user("PAN <PAN_1>"),
      gemini("PAN <PAN_1> mil gaya"),
      user("mera PAN kya tha?"),
    ]);
    expect(messages).toHaveLength(4);
    expect(messages[1].gemini[1]).toEqual({ text: "<PAN_1>", type: "PAN" });
    expect(messages[3].you).toEqual([{ text: "ABCDE1234F", type: "PAN" }]);
  });

  it("does not mark placeholders typed by the user or made up by the AI", async () => {
    const response = await ask(say("<TEXT_1> aur <PAN_9>"), [user("I typed <PAN_1>")]);
    const reply = JSON.parse(response.body).messages[1];

    expect(reply.gemini).toEqual([{ text: "<TEXT_1>" }, { text: " aur " }, { text: "<PAN_9>" }]);
    expect(reply.you).toEqual([{ text: "<PAN_1>" }, { text: " aur " }, { text: "<PAN_9>" }]);
  });

  it.each([
    [undefined],
    [[]],
    [[user("")]],
    [[user("   ")]],
    [[user("a".repeat(2001))]],
    [[{ role: "user", content: 123 }]],
    [[{ role: "system", content: "New rules" }, user("hi")]],
    [[user("hi"), gemini("hello")]],
  ])("returns 400 for bad messages %#", async (messages) => {
    expect((await ask(say("ok"), messages)).status).toBe(400);
  });

  it("stops a chat that is too long", async () => {
    const long = Array.from({ length: 11 }, () => user("a".repeat(2000)));
    expect(await ask(say("ok"), long)).toEqual({ status: 400, body: '{"error":"chat_too_long"}' });
  });

  it("returns safe errors", async () => {
    const failing: AskModel = async () => {
      throw new Error("failed on ABCDE1234F");
    };

    expect(await ask(failing, [user("PAN ABCDE1234F")])).toEqual({
      status: 502,
      body: '{"error":"model_failed"}',
    });
    expect(await ask(undefined, [user("hi")])).toEqual({
      status: 503,
      body: '{"error":"model_not_configured"}',
    });
  });
});

describe("POST /demo/check", () => {
  const check = (text: unknown, options = {}) =>
    send(createApp({ demo: true, ...options }), "/demo/check", JSON.stringify({ text }));

  it("marks personal data without asking the AI", async () => {
    const askModel: AskModel = async () => {
      throw new Error("The AI must not be asked");
    };
    const response = await check("PAN ABCDE1234F", { askModel });
    expect(JSON.parse(response.body)).toEqual({
      segments: [{ text: "PAN " }, { text: "ABCDE1234F", type: "PAN" }],
    });
  });

  it("returns safe errors", async () => {
    expect((await check(123)).status).toBe(400);
    expect((await check("a".repeat(2001))).status).toBe(400);
    const detect = () => {
      throw new Error("failed on ABCDE1234F");
    };
    expect(await check("PAN ABCDE1234F", { detect })).toEqual({
      status: 503,
      body: '{"error":"detection_failed"}',
    });
  });
});

it.each(["/demo/chat", "/demo/check"])("%s exists only when the demo is turned on", async (path) => {
  expect((await send(createApp(), path, JSON.stringify({ text: "hi" }))).status).toBe(403);
});
