import type { Metadata } from "next";
import { Code } from "@/components/code";

export const metadata: Metadata = { title: "HTTP API" };

const REDACT = `curl -X POST http://localhost:8080/v1/redact \\
  -H "Authorization: Bearer parda_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{"text": "Mera PAN ABCDE1234F hai, call me on 98765 43210"}'`;

const REDACT_REPLY = `{
  "text": "Mera PAN <PAN_1> hai, call me on <PHONE_1>",
  "findings": [
    { "type": "PAN", "start": 9, "end": 19, "score": 0.9 },
    { "type": "PHONE", "start": 36, "end": 47, "score": 0.9 }
  ]
}`;

const CHAT = `curl -X POST http://localhost:8080/v1/chat/completions \\
  -H "Authorization: Bearer parda_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{"messages": [{"role": "user", "content": "Mera PAN ABCDE1234F hai. Confirm karo."}]}'`;

const OPENAI = `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "http://localhost:8080/v1",
  apiKey: "parda_your_key",
});

const reply = await client.chat.completions.create({
  model: "not-used",
  messages: [{ role: "user", content: "Mera PAN ABCDE1234F hai. Confirm karo." }],
});`;

export default function Api() {
  return (
    <>
      <p className="kicker">HTTP API</p>
      <h1>Call the gateway without the SDK</h1>
      <p className="lead">
        The gateway speaks a small HTTP API. Chat uses the same shape as OpenAI, so many existing
        clients can point at Parda by changing the base URL and the key.
      </p>

      <h2>Hide text</h2>
      <p>
        <code>POST /v1/redact</code> hides personal data and returns the safe text. The AI is not
        called. Findings hold positions only, never the values.
      </p>
      <Code label="Terminal" text={REDACT} />
      <Code label="Reply" text={REDACT_REPLY} />

      <h2>Ask the model</h2>
      <p>
        <code>POST /v1/chat/completions</code> hides the message, asks Gemini, and returns the reply
        with the real values put back. Send the whole conversation each time. The gateway does not
        store old messages.
      </p>
      <Code label="Terminal" text={CHAT} />
      <p>
        Add <code>&quot;stream&quot;: true</code> to receive the reply piece by piece. The stream
        format matches OpenAI, and each piece already has the real values in place.
      </p>

      <h2>Use the OpenAI library</h2>
      <p>
        Point the library at Parda. The model name is ignored, because the gateway uses{" "}
        <code>GEMINI_MODEL</code> from its own environment.
      </p>
      <Code label="openai.js" text={OPENAI} />

      <h2>The key</h2>
      <p>
        With Docker, every request to <code>/v1</code> needs the API key in the{" "}
        <code>Authorization</code> header, as <code>Bearer parda_your_key</code>. A missing or
        turned-off key is refused. If the key cannot be checked, the request is stopped.
      </p>
    </>
  );
}
