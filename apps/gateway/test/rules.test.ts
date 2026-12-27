import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { withServer } from "./send.ts";

const KEY = "parda_fake-key";

function redact(app: ReturnType<typeof createApp>, text: string) {
  return withServer(app, async (url) => {
    const response = await fetch(`${url}/v1/redact`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ text }),
    });
    return { status: response.status, body: await response.text() };
  });
}

describe("rules for each app", () => {
  it("hides only the types that the app asked for", async () => {
    const app = createApp({
      findProject: async (key) => (key === KEY ? { id: 1, hiddenTypes: ["PAN"] } : undefined),
    });
    const response = await redact(app, "PAN ABCDE1234F call 9876543210");
    expect(response.status).toBe(200);
    expect(JSON.parse(response.body).text).toBe("PAN <PAN_1> call 9876543210");
  });

  it("hides every type when the app has no rules of its own", async () => {
    const app = createApp({
      findProject: async (key) => (key === KEY ? { id: 1, hiddenTypes: null } : undefined),
    });
    const response = await redact(app, "PAN ABCDE1234F");
    expect(JSON.parse(response.body).text).toBe("PAN <PAN_1>");
  });
});
