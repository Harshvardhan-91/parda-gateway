import { ChatDemo } from "@/components/chat-demo";

export default function Home() {
  return (
    <>
      <header className="topbar">
        <div className="brand">
          <img src="/logo.svg" alt="" width={28} height={28} />
          <span>Parda Gateway</span>
        </div>
        <a href="https://github.com/Harshvardhan-91/parda-gateway" target="_blank" rel="noreferrer">
          View on GitHub
        </a>
      </header>

      <main>
        <ChatDemo>
          <h1>Use AI without sharing personal data</h1>
          <p>
            Parda Gateway finds personal data in a message, swaps it for placeholders before Gemini
            sees it, and puts it back in the reply.
          </p>
        </ChatDemo>
      </main>

      <footer>
        Use made-up details only. This version finds PAN, Aadhaar, phone, email, UPI and card
        numbers, also when they are written in words. It does not find names or addresses yet.
      </footer>
    </>
  );
}
