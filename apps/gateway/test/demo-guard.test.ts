import express from "express";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { isDemoOn, limitPerMinute } from "../src/demo-guard.ts";
import type { AskModel } from "../src/model.ts";
import { send } from "./send.ts";

describe("the demo page", () => {
  it.each([
    [undefined, "127.0.0.1", true],
    ["", "localhost", true],
    // Other computers can connect, so it has to be turned on by hand.
    [undefined, "0.0.0.0", false],
    ["", "0.0.0.0", false],
    ["on", "0.0.0.0", true],
    ["off", "127.0.0.1", false],
    ["yes", "127.0.0.1", false],
  ])("DEMO=%s on %s: %s", (setting, host, expected) => {
    expect(isDemoOn(setting, host)).toBe(expected);
  });

  it.each(["/demo/chat", "/demo/check"])("%s does nothing when it is off", async (path) => {
    let asked = false;
    const askModel: AskModel = async () => {
      asked = true;
      return { content: "", finishReason: "stop" };
    };
    const body = JSON.stringify({ text: "hi", messages: [{ role: "user", content: "hi" }] });
    const response = await send(createApp({ askModel }), path, body);
    expect(response).toEqual({ status: 403, body: '{"error":"demo_off"}' });
    expect(asked).toBe(false);
  });

  it("has a limit for each minute", async () => {
    let time = 0;
    const app = express();
    app.post("/", limitPerMinute(2, () => time), (_req, res) => void res.json("ok"));
    const ask = async () => (await send(app, "/", "{}")).status;

    expect([await ask(), await ask(), await ask()]).toEqual([200, 200, 429]);
    time = 60_000;
    expect(await ask()).toBe(200);
  });
});
