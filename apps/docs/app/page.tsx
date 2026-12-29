import type { Metadata } from "next";

export const metadata: Metadata = { title: "Overview" };

export default function Overview() {
  return (
    <>
      <p className="kicker">Product docs</p>
      <h1>Hide personal data before the AI sees it</h1>
      <p className="lead">
        Parda Gateway sits between your app and Gemini. It finds Indian personal data in each
        message, replaces it with placeholders, sends only the safe text to the model, and puts the
        real values back in the reply.
      </p>

      <ol className="flow">
        <li>
          <strong>Your app</strong>
          <span>Sends the user message</span>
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

      <h2>What the two sides see</h2>
      <p>
        The user can type a PAN, a phone number, or a name. Gemini never receives those values. It
        receives placeholders such as <code>&lt;PAN_1&gt;</code>. When the reply comes back, Parda
        puts the real values in again, so your app can show a normal answer.
      </p>
      <div className="pair">
        <article>
          <strong>Your app sends</strong>
          <p>
            Mera PAN <mark>ABCDE1234F</mark> hai. Confirm karo.
          </p>
        </article>
        <article>
          <strong>Gemini receives</strong>
          <p>
            Mera PAN <mark>&lt;PAN_1&gt;</mark> hai. Confirm karo.
          </p>
        </article>
      </div>

      <h2>Who this is for</h2>
      <p>
        Use Parda when your product chats with people in India, and those people may type a phone
        number, PAN, Aadhaar, UPI ID, address, or name. The gateway is self-hosted: it runs on your
        own computer or server. The SDK is the small Node.js client your app uses to talk to it.
      </p>

      <h2>Start here</h2>
      <div className="cards">
        <a href="/run">
          <strong>Run the gateway</strong>
          <span>Start Parda on your machine, then make an API key.</span>
        </a>
        <a href="/sdk">
          <strong>Call it from your app</strong>
          <span>Install @parda/sdk and send the first message.</span>
        </a>
        <a href="/api">
          <strong>Use the HTTP API</strong>
          <span>Call the same gateway with curl or the OpenAI library.</span>
        </a>
        <a href="/privacy">
          <strong>See what is hidden</strong>
          <span>Phone numbers, PAN, Aadhaar, and the limits to know.</span>
        </a>
      </div>
    </>
  );
}
