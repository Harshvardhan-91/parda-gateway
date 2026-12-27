import type { Usage } from "@parda/database";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.ts";
import type { StreamModel } from "../src/model.ts";
import { withServer } from "./send.ts";

// All personal data here is fake.

afterEach(() => vi.restoreAllMocks());

/** Sends one request with a valid key and returns the reply and what was saved. */
async function track(options: Parameters<typeof createApp>[0], path: string, body: unknown) {
  const saved: Usage[] = [];
  const app = createApp({
    findProject: async () => ({ id: 7, hiddenTypes: null }),
    saveUsage: async (usage) => void saved.push(usage),
    ...options,
  });
  const response = await withServer(app, async (url) => {
    const reply = await fetch(url + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", authorization: "Bearer key" },
      body: JSON.stringify(body),
    });
    return { status: reply.status, body: await reply.text() };
  });
  // The count is saved just after the reply.
  await new Promise((resolve) => setTimeout(resolve, 20));
  return { response, saved };
}

const askModel = async () => ({ content: "PAN <PAN_1>", finishReason: "stop" });
const chat = "/v1/chat/completions";
const user = (content: string) => ({ role: "user", content });
const assistant = (content: string) => ({ role: "assistant", content });

describe("usage", () => {
  it("saves only counts for a request", async () => {
    const text = "PAN ABCDE1234F, call 98765 43210 or 98765 43211";
    const { saved } = await track({}, "/v1/redact", { text });

    expect(saved).toEqual([
      {
        projectId: 7,
        endpoint: "redact",
        status: 200,
        durationMs: expect.any(Number),
        hidden: { PAN: 1, PHONE: 2 },
      },
    ]);
    expect(JSON.stringify(saved)).not.toMatch(/ABCDE|98765/);
  });

  it("counts only the new messages of a chat", async () => {
    const first = [user("Mera PAN ABCDE1234F hai")];
    const second = [...first, assistant("PAN ABCDE1234F mil gaya"), user("call 98765 43210")];

    expect((await track({ askModel }, chat, { messages: first })).saved[0]?.hidden).toEqual({ PAN: 1 });
    expect((await track({ askModel }, chat, { messages: second })).saved[0]?.hidden).toEqual({ PHONE: 1 });
  });

  it("saves requests that failed", async () => {
    const broken = async () => {
      throw new Error("failed");
    };
    const statuses = [
      await track({}, "/v1/redact", { text: 5 }),
      await track({ askModel: broken }, chat, { messages: [user("hi")] }),
      await track({ askModel, detect: broken }, chat, { messages: [user("hi")] }),
    ].map(({ saved }) => saved.map(({ status }) => status));

    expect(statuses).toEqual([[400], [502], [503]]);
  });

  it("saves a stream that broke in the middle as failed", async () => {
    const streamModel: StreamModel = async function* () {
      yield { content: "PAN " };
      throw new Error("failed");
    };
    const body = { stream: true, messages: [user("PAN ABCDE1234F")] };
    const { response, saved } = await track({ streamModel }, chat, body);

    expect(response.status).toBe(200);
    expect(saved).toMatchObject([{ status: 502, hidden: { PAN: 1 } }]);
  });

  it("saves a stream that the app closed as 499", async () => {
    const saved: Usage[] = [];
    const streamModel: StreamModel = async function* (_messages, signal) {
      yield { content: "hi" };
      await new Promise((resolve) => signal.addEventListener("abort", resolve));
    };
    const app = createApp({
      streamModel,
      findProject: async () => ({ id: 7, hiddenTypes: null }),
      saveUsage: async (usage) => void saved.push(usage),
    });
    await withServer(app, async (url) => {
      const closing = new AbortController();
      const response = await fetch(url + chat, {
        method: "POST",
        headers: { "Content-Type": "application/json", authorization: "Bearer key" },
        body: JSON.stringify({ stream: true, messages: [user("hi")] }),
        signal: closing.signal,
      });
      await response.body!.getReader().read();
      closing.abort();
      await vi.waitFor(() => expect(saved).toMatchObject([{ status: 499 }]));
    });
  });

  it("still replies when the count can't be saved, and logs no details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const saveUsage = async () => {
      throw new Error("failed on ABCDE1234F");
    };
    const { response } = await track({ saveUsage }, "/v1/redact", { text: "PAN ABCDE1234F" });

    expect(response.status).toBe(200);
    expect(log.mock.calls).toEqual([["Usage could not be saved. Is the database running?"]]);
  });

  it("saves nothing for a request without a valid key", async () => {
    const { response, saved } = await track({ findProject: async () => undefined }, "/v1/redact", { text: "hi" });
    expect(response.status).toBe(401);
    expect(saved).toEqual([]);
  });
});
