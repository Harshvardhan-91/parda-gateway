import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import type { AskModel, ChatMessage } from "../src/model.ts";
import { send } from "./send.ts";

// All personal data here is fake, and no test talks to the real Gemini.

const ask = (askModel: AskModel | undefined, text: unknown) =>
  send(createApp({ demo: true, askModel }), "/demo/chat", JSON.stringify({ text }));

describe("POST /demo/chat", () => {
  it("returns all four steps, with personal data marked", async () => {
    let received: ChatMessage[] = [];
    const response = await ask(async (messages) => {
      received = messages;
      return { content: "PAN <PAN_1> mil gaya", finishReason: "stop" };
    }, "Mera PAN ABCDE1234F hai");

    expect(response.status).toBe(200);
    expect(JSON.parse(response.body)).toEqual({
      typed: [{ text: "Mera PAN " }, { text: "ABCDE1234F", type: "PAN" }, { text: " hai" }],
      received: [{ text: "Mera PAN " }, { text: "<PAN_1>", type: "PAN" }, { text: " hai" }],
      replied: [{ text: "PAN " }, { text: "<PAN_1>", type: "PAN" }, { text: " mil gaya" }],
      restored: [{ text: "PAN " }, { text: "ABCDE1234F", type: "PAN" }, { text: " mil gaya" }],
    });
    expect(received.at(-1)?.content).toBe("Mera PAN <PAN_1> hai");
    expect(JSON.stringify(received)).not.toContain("ABCDE1234F");
  });

  it("does not mark placeholders typed by the user or made up by the AI", async () => {
    const response = await ask(
      async () => ({ content: "<TEXT_1> aur <PAN_9>", finishReason: "stop" }),
      "I typed <PAN_1>",
    );
    const { replied, restored } = JSON.parse(response.body);

    expect(replied).toEqual([{ text: "<TEXT_1>" }, { text: " aur " }, { text: "<PAN_9>" }]);
    expect(restored).toEqual([{ text: "<PAN_1>" }, { text: " aur " }, { text: "<PAN_9>" }]);
  });

  it.each([[""], ["   "], [123], ["a".repeat(2001)]])("returns 400 for bad text", async (text) => {
    const response = await ask(async () => ({ content: "ok", finishReason: "stop" }), text);
    expect(response.status).toBe(400);
  });

  it("returns safe errors", async () => {
    const failing: AskModel = async () => {
      throw new Error("failed on ABCDE1234F");
    };

    expect(await ask(failing, "PAN ABCDE1234F")).toEqual({
      status: 502,
      body: '{"error":"model_failed"}',
    });
    expect(await ask(undefined, "hi")).toEqual({
      status: 503,
      body: '{"error":"model_not_configured"}',
    });
  });

  it("exists only when the demo is turned on", async () => {
    const response = await send(createApp(), "/demo/chat", JSON.stringify({ text: "hi" }));
    expect(response.status).toBe(404);
  });
});
