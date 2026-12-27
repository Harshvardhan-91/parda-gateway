import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.ts";
import { createModel, type AskModel, type ChatMessage } from "../src/model.ts";
import { send, withServer } from "./send.ts";

// All personal data here is fake, and no test talks to the real Gemini.

/** A pretend AI that always gives the same reply and remembers what it was sent. */
function pretendModel(reply: string) {
  const received: ChatMessage[][] = [];
  const askModel: AskModel = async (messages) => {
    received.push(messages);
    return { content: reply, finishReason: "stop" };
  };
  return { askModel, received };
}

const chat = (options: Parameters<typeof createApp>[0], body: unknown) =>
  send(createApp(options), "/v1/chat/completions", JSON.stringify(body));

const user = (content: string) => ({ role: "user", content });

describe("POST /v1/chat/completions", () => {
  it("hides the PAN from the AI and puts it back in the reply", async () => {
    const { askModel, received } = pretendModel("PAN <PAN_1> mil gaya");
    const response = await chat({ askModel }, { messages: [user("Mera PAN ABCDE1234F hai")] });

    expect(response.status).toBe(200);
    expect(JSON.parse(response.body).choices).toEqual([
      {
        index: 0,
        message: { role: "assistant", content: "PAN ABCDE1234F mil gaya" },
        finish_reason: "stop",
      },
    ]);
    expect(received[0]?.at(-1)).toEqual(user("Mera PAN <PAN_1> hai"));
  });

  it("hides personal data in every message and uses the same placeholder", async () => {
    const { askModel, received } = pretendModel("ok");
    await chat(
      { askModel },
      {
        messages: [
          { role: "system", content: "Customer phone: 98765 43210" },
          user("Mera PAN ABCDE1234F hai"),
          { role: "assistant", content: "PAN ABCDE1234F mil gaya" },
          user("call 9876543210"),
        ],
      },
    );

    expect(received[0]?.slice(1)).toEqual([
      { role: "system", content: "Customer phone: <PHONE_1>" },
      user("Mera PAN <PAN_1> hai"),
      { role: "assistant", content: "PAN <PAN_1> mil gaya" },
      user("call <PHONE_1>"),
    ]);
  });

  it("does not send extra fields to the AI", async () => {
    const { askModel, received } = pretendModel("ok");
    await chat(
      { askModel },
      { user: "ABCDE1234F", messages: [{ ...user("hello"), name: "ABCDE1234F" }] },
    );

    expect(JSON.stringify(received)).not.toContain("ABCDE1234F");
  });

  it.each([
    ["messages are missing", {}],
    ["messages are empty", { messages: [] }],
    ["the role is unknown", { messages: [{ role: "tool", content: "hi" }] }],
    ["the content is not text", { messages: [{ role: "user", content: [{ type: "text", text: "hi" }] }] }],
  ])("returns 400 when %s, without asking the AI", async (_name, body) => {
    const { askModel, received } = pretendModel("ok");

    expect((await chat({ askModel }, body)).status).toBe(400);
    expect(received).toEqual([]);
  });

  it("does not ask the AI when detection crashes", async () => {
    const { askModel, received } = pretendModel("ok");
    const detect = () => {
      throw new Error("crashed");
    };
    const response = await chat({ askModel, detect }, { messages: [user("PAN ABCDE1234F")] });

    expect(response.status).toBe(503);
    expect(received).toEqual([]);
  });

  it("hides what a slow detector finds, and keeps each finding with its own message", async () => {
    const { askModel, received } = pretendModel("<NAME_2> aur <NAME_1>");
    // The first message takes longer to check than the second.
    const detect = async (text: string) => {
      await new Promise((resolve) => setTimeout(resolve, text.startsWith("first") ? 20 : 0));
      return [{ type: "NAME" as const, start: 6, end: text.length, score: 0.9 }];
    };
    const response = await chat({ askModel, detect }, { messages: [user("first Asha"), user("other Ravi")] });

    expect(received[0]?.slice(1)).toEqual([user("first <NAME_1>"), user("other <NAME_2>")]);
    expect(JSON.parse(response.body).choices[0].message.content).toBe("Ravi aur Asha");
  });

  it("remembers a name from an earlier message when the detector misses it later", async () => {
    const { askModel, received } = pretendModel("<NAME_1> ka loan pass ho gaya");
    const detect = (text: string) => {
      const start = text.indexOf("Rahul Sharma");
      return start < 0 ? [] : [{ type: "NAME" as const, start, end: start + 12, score: 0.9 }];
    };
    const response = await chat(
      { askModel, detect },
      { messages: [user("Main Rahul Sharma hoon"), user("rahul ka loan pass hua?")] },
    );

    expect(received[0]?.slice(1)).toEqual([
      user("Main <NAME_1> hoon"),
      user("<NAME_1> ka loan pass hua?"),
    ]);
    expect(JSON.parse(response.body).choices[0].message.content).toBe(
      "Rahul Sharma ka loan pass ho gaya",
    );
  });

  it("hides a phone number sent in two messages, and shows the full number in the reply", async () => {
    const { askModel, received } = pretendModel("<PHONE_1> save ho gaya");
    const messages = [
      user("mera number 98765"),
      { role: "assistant", content: "98765 ke aage?" },
      user("43210"),
    ];
    const response = await chat({ askModel }, { messages });

    expect(received[0]?.slice(1).map(({ content }) => content)).toEqual([
      "mera number <PHONE_1>",
      "<PHONE_1> ke aage?",
      "<PHONE_1>",
    ]);
    expect(JSON.parse(response.body).choices[0].message.content).toBe("9876543210 save ho gaya");
  });

  it.each(["/v1/chat/completions", "/v1/redact", "/demo/chat"])(
    "blocks the message on %s when the detector service fails",
    async (path) => {
      const { askModel, received } = pretendModel("ok");
      const detect = async () => {
        throw new Error("failed on Asha");
      };
      const body = JSON.stringify({ text: "Asha", messages: [user("Asha")] });
      const response = await send(createApp({ askModel, detect, demo: true }), path, body);

      expect(response).toEqual({ status: 503, body: '{"error":"detection_failed"}' });
      expect(received).toEqual([]);
    },
  );

  it("returns a safe error and logs nothing when the AI fails", async () => {
    const logs = (["log", "warn", "error"] as const).map((name) =>
      vi.spyOn(console, name).mockImplementation(() => {}),
    );
    const askModel = async () => {
      throw new Error("failed on ABCDE1234F");
    };
    const response = await chat({ askModel }, { messages: [user("PAN ABCDE1234F")] });

    expect(response.status).toBe(502);
    expect(JSON.parse(response.body)).toEqual({ error: "model_failed" });
    for (const log of logs) expect(log).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("returns 503 when no AI is set up", async () => {
    const response = await chat({}, { messages: [user("hi")] });

    expect(response.status).toBe(503);
    expect(JSON.parse(response.body)).toEqual({ error: "model_not_configured" });
  });
});

describe("createModel", () => {
  const messages = [{ role: "user" as const, content: "hello" }];

  it("sends the key, model and messages, and reads the reply", async () => {
    let request = {};
    const reply = await withServer(
      async (req, res) => {
        let body = "";
        for await (const chunk of req) body += chunk;
        request = { url: req.url, key: req.headers.authorization, body: JSON.parse(body) };
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ choices: [{ message: { content: "hi" }, finish_reason: "stop" }] }));
      },
      (baseUrl) => createModel({ apiKey: "fake-key", model: "test-model", baseUrl })(messages),
    );

    expect(reply).toEqual({ content: "hi", finishReason: "stop" });
    expect(request).toEqual({
      url: "/chat/completions",
      key: "Bearer fake-key",
      body: { model: "test-model", messages },
    });
  });

  it("does not put the provider's error text in our error", async () => {
    const ask = withServer(
      (_req, res) => {
        res.statusCode = 429;
        res.end("you sent ABCDE1234F");
      },
      (baseUrl) => createModel({ apiKey: "fake-key", model: "test-model", baseUrl })(messages),
    );

    await expect(ask).rejects.toThrow(/^Model returned status 429$/);
  });

  /** Asks a pretend Gemini that answers with these statuses, one after the other. */
  async function askWithStatuses(...statuses: number[]) {
    let calls = 0;
    const reply = await withServer(
      (_req, res) => {
        res.statusCode = statuses[calls++] ?? 200;
        res.end(JSON.stringify({ choices: [{ message: { content: "hi" } }] }));
      },
      (baseUrl) =>
        createModel({ apiKey: "fake-key", model: "test-model", baseUrl, retryAfterMs: [1, 1] })(messages).catch(
          (error: Error) => error.message,
        ),
    );
    return { reply, calls };
  }

  it("tries again when the AI is busy", async () => {
    expect(await askWithStatuses(503, 503)).toEqual({ reply: { content: "hi", finishReason: "stop" }, calls: 3 });
  });

  it("stops trying after a few times", async () => {
    expect(await askWithStatuses(503, 503, 503)).toEqual({ reply: "Model returned status 503", calls: 3 });
  });

  it.each([400, 401, 429, 500])("does not try again after status %i", async (status) => {
    expect(await askWithStatuses(status)).toEqual({ reply: `Model returned status ${status}`, calls: 1 });
  });

  it("fails when the reply has no text", async () => {
    const ask = withServer(
      (_req, res) => {
        res.end(JSON.stringify({ choices: [] }));
      },
      (baseUrl) => createModel({ apiKey: "fake-key", model: "test-model", baseUrl })(messages),
    );

    await expect(ask).rejects.toThrow("Model returned no text");
  });
});
