import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { withServer } from "./send.ts";

const KEY = "parda_fake-key";
const findProject = async (key: string) => (key === KEY ? { id: 1, hiddenTypes: null } : undefined);

function post(app: ReturnType<typeof createApp>, path: string, authorization?: string, body = '{"text":"hi"}') {
  return withServer(app, async (url) => {
    const response = await fetch(url + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(authorization && { authorization }) },
      body,
    });
    return { status: response.status, body: await response.text() };
  });
}

describe("API keys", () => {
  it.each([`Bearer ${KEY}`, `bearer ${KEY}`])("let %s in", async (authorization) => {
    expect((await post(createApp({ findProject }), "/v1/redact", authorization)).status).toBe(200);
  });

  it.each([undefined, "", "Bearer", "Bearer wrong", KEY, `Basic ${KEY}`, `Bearer ${KEY} x`])(
    "keep %s out",
    async (authorization) => {
      for (const path of ["/v1/redact", "/v1/chat/completions", "/V1/redact", "/v1//redact"]) {
        const response = await post(createApp({ findProject }), path, authorization);
        expect([401, 404]).toContain(response.status);
      }
      const response = await post(createApp({ findProject }), "/v1/redact", authorization);
      expect(response).toEqual({ status: 401, body: '{"error":"invalid_api_key"}' });
    },
  );

  it("are checked before the message is read", async () => {
    const response = await post(createApp({ findProject }), "/v1/redact", undefined, "{broken");
    expect(response.status).toBe(401);
  });

  it("block everyone when the database fails, without showing the reason", async () => {
    const app = createApp({
      findProject: async () => {
        throw new Error("password is parda");
      },
    });
    const response = await post(app, "/v1/redact", `Bearer ${KEY}`);
    expect(response).toEqual({ status: 503, body: '{"error":"key_check_failed"}' });
  });

  it("are not needed when there is no database", async () => {
    expect((await post(createApp(), "/v1/redact")).status).toBe(200);
  });
});
