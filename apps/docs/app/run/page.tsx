import type { Metadata } from "next";
import { Code } from "@/components/code";
import { Callout } from "@/components/shell";

export const metadata: Metadata = { title: "Run the gateway" };

const CLONE = `git clone https://github.com/Harshvardhan-91/parda-gateway.git
cd parda-gateway
cp .env.example .env`;

const ENV = `GEMINI_API_KEY=your_gemini_key
ADMIN_PASSWORD=choose_a_long_password`;

const START = `docker compose up`;

const CHECK = `curl http://localhost:8080/health`;

export default function Run() {
  return (
    <>
      <p className="kicker">Setup</p>
      <h1>Run the gateway on your machine</h1>
      <p className="lead">
        The SDK does not hide data by itself. Your app talks to a Parda gateway that you start.
        While you are building, that gateway runs on your own computer.
      </p>

      <h2>What you need</h2>
      <p>
        Install Docker, and keep about 5 GB of free disk space. You also need a Gemini API key from
        Google AI Studio. The first start builds every part and can take a few minutes. Later starts
        are much faster.
      </p>

      <h2>1. Get the project</h2>
      <p>Clone the repository, then copy the example environment file.</p>
      <Code label="Terminal" text={CLONE} />

      <h2>2. Add your keys</h2>
      <p>
        Open <code>.env</code>. Put your Gemini key in <code>GEMINI_API_KEY</code>. Put a dashboard
        password of at least 12 characters in <code>ADMIN_PASSWORD</code>.
      </p>
      <Code label=".env" text={ENV} />

      <h2>3. Start every part</h2>
      <p>
        One command starts the gateway, the names service, the dashboard, and the database. Leave
        this terminal open while you work.
      </p>
      <Code label="Terminal" text={START} />
      <p>When it is ready, these addresses work only on your computer:</p>
      <table>
        <thead>
          <tr>
            <th scope="col">Address</th>
            <th scope="col">What it is</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">
              <code>http://localhost:3000</code>
            </th>
            <td>The demo chat. Use made-up personal data only.</td>
          </tr>
          <tr>
            <th scope="row">
              <code>http://localhost:3000/dashboard</code>
            </th>
            <td>Sign in, make API keys, and set hiding rules.</td>
          </tr>
          <tr>
            <th scope="row">
              <code>http://localhost:8080</code>
            </th>
            <td>The gateway your app and the SDK call.</td>
          </tr>
        </tbody>
      </table>

      <h2>4. Make an API key</h2>
      <p>
        Open the dashboard, sign in, and go to Keys. Make a key for your app. Copy it at once. Parda
        shows the full key only that one time. After that, only the last 4 characters stay visible.
      </p>
      <Code label=".env" text={`PARDA_API_KEY=parda_your_key`} />
      <Callout title="Keep the key on the server">
        Put the key in your server environment. If you put it in browser code, anyone who opens the
        page can read it and send requests as your app.
      </Callout>

      <h2>5. Check that the gateway is up</h2>
      <p>
        This request needs no key. A healthy gateway answers with <code>{`{"status":"ok"}`}</code>.
      </p>
      <Code label="Terminal" text={CHECK} />
      <p>
        After the gateway is running, continue with the <a href="/sdk">SDK</a> or the{" "}
        <a href="/api">HTTP API</a>.
      </p>
    </>
  );
}
