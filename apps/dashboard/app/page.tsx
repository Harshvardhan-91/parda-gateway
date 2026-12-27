import { ChatDemo } from "@/components/chat-demo";
import { TopBar } from "@/components/top-bar";

export default function Home() {
  return (
    <>
      <TopBar>
        <a href="/docs">Docs</a>
        <a href="/dashboard">Dashboard</a>
        <a href="https://github.com/Harshvardhan-91/parda-gateway" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </TopBar>
      <ChatDemo>
        <h1>Use AI without sharing personal data</h1>
        <p>Parda Gateway hides personal data before Gemini sees it, and puts it back in the reply.</p>
      </ChatDemo>
    </>
  );
}
