import type { Metadata } from "next";
import { Code } from "@/components/code";
import { Callout } from "@/components/shell";

export const metadata: Metadata = { title: "SDK" };

const INSTALL = `npm install @parda/sdk`;

const QUICK = `import { Parda } from "@parda/sdk";

const parda = new Parda({ apiKey: process.env.PARDA_API_KEY });

const { text } = await parda.chat("Mera PAN ABCDE1234F hai. Confirm karo.");
console.log(text);`;

const REDACT = `const { text, findings } = await parda.redact("Call me on 98765 43210");
// text: "Call me on <PHONE_1>"
// findings: [{ type: "PHONE", start: 11, end: 22, score: 0.9 }]`;

const CHAT = `const reply = await parda.chat([
  { role: "user", content: "Mera naam Rahul hai" },
  { role: "assistant", content: "Namaste Rahul" },
  { role: "user", content: "Mera PAN ABCDE1234F hai" },
]);
console.log(reply.text);`;

const STREAM = `for await (const piece of parda.stream("Ek line me confirm karo")) {
  process.stdout.write(piece);
}`;

const OPTIONS = `const parda = new Parda({
  apiKey: process.env.PARDA_API_KEY,
  url: "http://localhost:8080",
});

const { text } = await parda.chat("Namaste", {
  signal: AbortSignal.timeout(30_000),
});`;

const CATCH = `import { Parda, PardaError } from "@parda/sdk";

const parda = new Parda({ apiKey: process.env.PARDA_API_KEY });

try {
  const { text } = await parda.chat("Namaste");
  console.log(text);
} catch (error) {
  if (error instanceof PardaError) console.log(error.code);
  else throw error;
}`;

const ERRORS = [
  ["gateway_offline", "The gateway is not running, or the url is wrong."],
  ["invalid_api_key", "The key is missing, wrong, or turned off."],
  ["key_check_failed", "The key could not be checked, so the request was stopped."],
  ["detection_failed", "The message could not be checked, so nothing was sent to the AI."],
  ["model_not_configured", "The gateway has no Gemini key."],
  ["model_failed", "The AI did not answer. Try again in a minute."],
  ["reply_incomplete", "The connection was cut before the reply ended."],
  ["unexpected_reply", "The gateway answered in a form the SDK did not expect."],
] as const;

export default function Sdk() {
  return (
    <>
      <p className="kicker">SDK</p>
      <h1>Call Parda from your Node.js app</h1>
      <p className="lead">
        <code>@parda/sdk</code> is the client for your server. It sends the message to your gateway,
        waits for the safe reply, and gives your app the text with the real values put back.
      </p>

      <h2>Install</h2>
      <p>The package is on npm. It needs Node.js 22 or newer, and it has no other dependencies.</p>
      <Code label="Terminal" text={INSTALL} />

      <h2>Quick start</h2>
      <p>
        Create one client with your API key. Then call <code>chat</code>. In this example the user
        typed a PAN. Gemini receives <code>&lt;PAN_1&gt;</code>. Your app receives the reply with the
        real PAN.
      </p>
      <Code label="app.js" text={QUICK} />
      <Callout title="Run this on the server">
        The SDK belongs in a server route, a backend job, or another Node.js process. It does not
        belong in a React page that runs in the browser.
      </Callout>

      <h2>Methods</h2>
      <h3>redact</h3>
      <p>
        Use <code>redact</code> when you only want the safe text. The AI is not called. The reply
        has the hidden text, and a list of findings. Each finding has a type and a position. It
        never includes the personal value itself, so the findings are safe to log.
      </p>
      <Code label="redact" text={REDACT} />

      <h3>chat</h3>
      <p>
        Use <code>chat</code> for a full answer. You can pass one string, or the whole conversation.
        The gateway does not remember old messages. If the chat has history, send that history again
        each time.
      </p>
      <Code label="chat" text={CHAT} />

      <h3>stream</h3>
      <p>
        Use <code>stream</code> when the reply should appear piece by piece. Each piece already has
        the real values in place. Read it with <code>for await</code>.
      </p>
      <Code label="stream" text={STREAM} />

      <h2>Options</h2>
      <p>
        The default gateway address is <code>http://localhost:8080</code>. Pass <code>url</code> if
        your gateway runs somewhere else. Pass a <code>signal</code> if a slow request should stop.
      </p>
      <Code label="options" text={OPTIONS} />

      <h2>Errors</h2>
      <p>
        Every problem is a <code>PardaError</code> with a <code>code</code>. The error never contains
        the user message, so it is safe to log.
      </p>
      <Code label="errors" text={CATCH} />
      <table>
        <thead>
          <tr>
            <th scope="col">Code</th>
            <th scope="col">What it means</th>
          </tr>
        </thead>
        <tbody>
          {ERRORS.map(([code, meaning]) => (
            <tr key={code}>
              <th scope="row">
                <code>{code}</code>
              </th>
              <td>{meaning}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
