import { ChatDemo } from "@/components/chat-demo";
import { TopBar } from "@/components/top-bar";

export default function Home() {
  return (
    <>
      <TopBar>
        <a href="/dashboard">Dashboard</a>
        <a href="https://github.com/Harshvardhan-91/parda-gateway" target="_blank" rel="noreferrer">
          View on GitHub
        </a>
      </TopBar>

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
        Use made-up details only. This version finds names, addresses, PAN, Aadhaar, phone, email,
        UPI and card numbers. It can miss some names and addresses.
      </footer>
    </>
  );
}
