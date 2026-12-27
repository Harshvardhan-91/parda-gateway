import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { withServer } from "./send.ts";

describe("GET /health", () => {
  it("answers without a key, so Docker can check that the gateway is running", async () => {
    const app = createApp({ findProject: async () => undefined });
    await withServer(app, async (url) => {
      const response = await fetch(`${url}/health`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ status: "ok" });
    });
  });
});
