import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { Code } from "./code";
import { DocsNav } from "./nav";

export const metadata: Metadata = {
  title: "Docs: Parda Gateway",
  description: "Use Parda Gateway from your app with the SDK.",
};

const START = `docker compose up`;

const KEY = `PARDA_API_KEY=parda_your_key`;

const INSTALL = `pnpm --filter @parda/sdk pack --pack-destination .
npm install /path/to/parda-sdk-0.1.0.tgz`;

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
]);`;

const STREAM = `for await (const piece of parda.stream("Ek line me confirm karo")) {
  process.stdout.write(piece);
}`;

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

const SECTIONS = [
  ["start", "Start"],
  ["install", "Install"],
  ["quick", "Quick start"],
  ["methods", "Methods"],
  ["errors", "Errors"],
] as const;

export default function Docs() {
  return (
    <>
      <TopBar>
        <a href="/">Demo</a>
        <a href="/dashboard">Dashboard</a>
      </TopBar>
      <main className="docs">
        <aside>
          <p>On this page</p>
          <DocsNav sections={SECTIONS} />
        </aside>

        <article>
          <p className="docs-kicker">SDK</p>
          <h1>Use Parda from your app</h1>
          <p className="docs-lead">
            Your app sends the message to Parda. Parda hides the personal data, asks the AI, and
            gives you the reply with the real values put back.
          </p>

          <ol className="docs-path">
            <li>
              <strong>Your app</strong>
              <span>Sends the message</span>
            </li>
            <li>
              <strong>Parda</strong>
              <span>Hides personal data</span>
            </li>
            <li>
              <strong>Gemini</strong>
              <span>Sees only placeholders</span>
            </li>
            <li>
              <strong>Your app</strong>
              <span>Gets the real reply</span>
            </li>
          </ol>

          <ol className="docs-steps">
            <li>
              <strong>Start the gateway</strong>
              <span>One command starts every part.</span>
            </li>
            <li>
              <strong>Make a key</strong>
              <span>On the dashboard, open Keys.</span>
            </li>
            <li>
              <strong>Call the SDK</strong>
              <span>From your server, never from the browser.</span>
            </li>
          </ol>

          <section id="start">
            <h2>Start</h2>
            <p>From the project folder:</p>
            <Code label="Terminal" text={START} />
            <p>
              Then open the dashboard, make a key, and put it in your app&apos;s environment. The key
              is shown only once.
            </p>
            <Code label=".env" text={KEY} />
          </section>

          <section id="install">
            <h2>Install</h2>
            <p>
              The SDK is not on npm yet. Pack it from this project, then install that file in your
              app. It needs Node.js 22 or newer, and it has no other dependencies.
            </p>
            <Code label="Terminal" text={INSTALL} />
          </section>

          <section id="quick">
            <h2>Quick start</h2>
            <p>
              Gemini receives <code>&lt;PAN_1&gt;</code>. Your app receives the reply with the real
              PAN.
            </p>
            <Code label="app.js" text={QUICK} />
          </section>

          <section id="methods">
            <h2>Methods</h2>
            <div className="docs-methods">
              <div>
                <h3>redact</h3>
                <p>Hides personal data. The AI is not called. Findings hold positions only, never the values.</p>
                <Code label="redact" text={REDACT} />
              </div>
              <div>
                <h3>chat</h3>
                <p>
                  Sends one message, or the whole conversation. The gateway does not remember old
                  messages, so send them again each time.
                </p>
                <Code label="chat" text={CHAT} />
              </div>
              <div>
                <h3>stream</h3>
                <p>The same as chat, but the reply arrives piece by piece, with the real values already in place.</p>
                <Code label="stream" text={STREAM} />
              </div>
            </div>
            <p className="docs-note">
              The default address is <code>http://localhost:8080</code>. Pass <code>url</code> to use
              another one. To stop a slow request, pass{" "}
              <code>{"{ signal: AbortSignal.timeout(30_000) }"}</code>.
            </p>
          </section>

          <section id="errors">
            <h2>Errors</h2>
            <p>
              Every problem is a <code>PardaError</code> with a <code>code</code>. It never contains
              the message, so it is safe to log.
            </p>
            <Code label="errors" text={CATCH} />
            <table className="docs-errors">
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
          </section>
        </article>
      </main>
      <footer>The API key stays on your server. A browser would show it to everyone.</footer>
    </>
  );
}
