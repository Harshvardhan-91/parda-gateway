import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { createDetectWithNames, redact } from "../src/index.ts";

// All names here are made up, and no test needs the real Python service.

/** Runs a pretend Python service that always gives the same answer. */
async function withService<T>(
  answer: { status?: number; body: string },
  use: (url: string, received: string[]) => Promise<T>,
): Promise<T> {
  const received: string[] = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    received.push(JSON.parse(body).text);
    res.statusCode = answer.status ?? 200;
    res.end(answer.body);
  }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    return await use(`http://127.0.0.1:${(server.address() as AddressInfo).port}`, received);
  } finally {
    server.close();
  }
}

/** Hides the text, with the pretend service saying that `names` are names. */
function mask(text: string, names: string[], score = 0.9): Promise<string> {
  const findings = names.map((name) => {
    const start = text.indexOf(name);
    return { type: "NAME", start, end: start + name.length, score };
  });
  return withService({ body: JSON.stringify({ findings }) }, async (url) =>
    redact(text, await createDetectWithNames(url)(text)),
  );
}

describe("createDetectWithNames", () => {
  it("hides names together with everything the rules find", async () => {
    expect(await mask("Main Asha Rao hoon, PAN ABCDE1234F", ["Asha Rao"])).toBe(
      "Main <NAME_1> hoon, PAN <PAN_1>",
    );
  });

  it("lets the rules choose the type, even if the model is more sure", async () => {
    expect(await mask("PAN ABCDE1234F", ["ABCDE1234F"], 0.99)).toBe("PAN <PAN_1>");
  });

  it("hides all of it when a name and another value overlap", async () => {
    expect(await mask("likho Asha asha@okaxis", ["Asha asha"])).toBe("likho <UPI_1>");
  });

  it("gives the same name the same placeholder", async () => {
    expect(await mask("Asha Rao, yaani ASHA  RAO", ["Asha Rao", "ASHA  RAO"])).toBe(
      "<NAME_1>, yaani <NAME_1>",
    );
  });

  it("sends half of an emoji as a normal character of the same length", async () => {
    await withService({ body: '{"findings":[]}' }, async (url, received) => {
      await createDetectWithNames(url)("hi \ud83d 😀");
      expect(received).toEqual(["hi \uFFFD 😀"]);
    });
  });
});

describe("fails instead of guessing", () => {
  it.each([
    ["an error status", { status: 500, body: '{"findings":[]}' }],
    ["text that is not JSON", { body: "ok" }],
    ["nothing", { body: "null" }],
    ["no findings", { body: "{}" }],
    ["an empty finding", { body: '{"findings":[null]}' }],
    ["a position outside the text", { body: '{"findings":[{"start":0,"end":99,"score":1}]}' }],
    ["a negative position", { body: '{"findings":[{"start":-1,"end":2,"score":1}]}' }],
    ["an end before the start", { body: '{"findings":[{"start":3,"end":2,"score":1}]}' }],
    ["a position that is text", { body: '{"findings":[{"start":"0","end":2,"score":1}]}' }],
  ])("when the service sends %s", async (_name, answer) => {
    await withService(answer, async (url) => {
      await expect(createDetectWithNames(url)("Asha Rao")).rejects.toThrow();
    });
  });

  it("when the service is not running", async () => {
    const url = await withService({ body: "" }, async (usedUrl) => usedUrl);
    await expect(createDetectWithNames(url)("Asha Rao")).rejects.toThrow();
  });
});
