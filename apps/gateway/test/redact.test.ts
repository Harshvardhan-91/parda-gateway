import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.ts";

// All PANs here are fake.

let server: Server | undefined;

afterEach(() => {
  server?.close();
  server = undefined;
  vi.restoreAllMocks();
});

/** Starts the app on a free port and sends one request to /v1/redact. */
async function post(body: string, app = createApp()) {
  const running = app.listen(0, "127.0.0.1");
  server = running;
  await new Promise((resolve) => running.once("listening", resolve));

  const { port } = running.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}/v1/redact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  return { status: response.status, body: await response.text() };
}

describe("POST /v1/redact", () => {
  it("returns the masked text and the positions", async () => {
    const response = await post(JSON.stringify({ text: "Mera PAN ABCDE1234F hai" }));

    expect(response.status).toBe(200);
    expect(JSON.parse(response.body)).toEqual({
      text: "Mera PAN <PAN_1> hai",
      findings: [{ type: "PAN", start: 9, end: 19, score: 0.9 }],
    });
  });

  it("hides a PAN and a phone number in the same message", async () => {
    const response = await post(
      JSON.stringify({ text: "Mera PAN ABCDE1234F hai, call me on 98765 43210" }),
    );

    expect(JSON.parse(response.body).text).toBe("Mera PAN <PAN_1> hai, call me on <PHONE_1>");
  });

  it("returns normal text unchanged", async () => {
    const response = await post(JSON.stringify({ text: "loan status batao" }));

    expect(response.status).toBe(200);
    expect(JSON.parse(response.body)).toEqual({ text: "loan status batao", findings: [] });
  });

  it.each([
    ["text is missing", "{}"],
    ["text is not a string", '{"text": 123}'],
    ["the body is a list", "[]"],
  ])("returns 400 when %s", async (_name, body) => {
    expect((await post(body)).status).toBe(400);
  });
});

describe("privacy", () => {
  it("blocks the request when detection crashes", async () => {
    const app = createApp(() => {
      throw new Error("crashed on ABCDE1234F");
    });
    const response = await post(JSON.stringify({ text: "Mera PAN ABCDE1234F hai" }), app);

    expect(response.status).toBe(503);
    expect(JSON.parse(response.body)).toEqual({ error: "detection_failed" });
  });

  it("does not leak the PAN when the JSON is broken", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    // Express prints errors only outside test mode, so check it the way it really runs.
    const app = createApp();
    app.set("env", "production");

    const response = await post("ABCDE1234F", app);

    expect(response.status).toBe(400);
    expect(response.body).not.toContain("ABCDE");
    expect(log).not.toHaveBeenCalled();
  });
});
