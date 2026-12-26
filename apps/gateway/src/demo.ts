// Sends one message through the real API and shows each step.
// It prints the message, so use it only with fake data.
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";
import { detectFromSettings } from "./detection.ts";
import { createModel, DEFAULT_MODEL } from "./model.ts";

const text =
  process.argv.slice(2).join(" ") ||
  "Mera PAN ABCDE1234F hai aur phone 98765 43210. Dono repeat karke ek line me confirm karo.";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error("Add GEMINI_API_KEY to .env first");
const gemini = createModel({ apiKey, model: process.env.GEMINI_MODEL || DEFAULT_MODEL });

let received = "";
let replied = "";
const app = createApp({
  detect: detectFromSettings,
  askModel: async (messages) => {
    received = messages.at(-1)?.content ?? "";
    const reply = await gemini(messages);
    replied = reply.content;
    return reply;
  },
});

const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const { port } = server.address() as AddressInfo;
const response = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ messages: [{ role: "user", content: text }] }),
});
server.close();

const body = (await response.json()) as {
  error?: string;
  choices?: { message: { content: string } }[];
};
if (body.error === "detection_failed") {
  throw new Error("Names could not be checked. Start the Python service with pnpm dev first.");
}
if (!response.ok) throw new Error(`The gateway returned ${response.status}: ${body.error}`);

console.log(`
1. You typed:       ${text}
2. Gemini received: ${received}
3. Gemini replied:  ${replied}
4. You see:         ${body.choices?.[0]?.message.content}
`);
