"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Composer } from "@/components/composer";
import { Bubble, Marked, Messages } from "@/components/message";
import {
  checkText,
  describe,
  EXAMPLES,
  keepMarks,
  SAMPLE,
  sendChat,
  type ChatMessage,
  type Segment,
  type View,
} from "@/lib/demo";

const CHECK_AFTER_MS = 250;

const VIEWS: { view: View; name: string }[] = [
  { view: "you", name: "You see" },
  { view: "gemini", name: "Gemini sees" },
];

/** Marks personal data in the text, a moment after the user stops typing. */
function useMarks(text: string): Segment[] {
  const [checked, setChecked] = useState<Segment[]>([]);

  useEffect(() => {
    if (!text.trim()) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      const segments = await checkText(text, stop.signal);
      if (segments && !stop.signal.aborted) setChecked(segments);
    }, CHECK_AFTER_MS);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [text]);

  return keepMarks(text, checked);
}

/** A chat with one switch: the same messages as you see them, and as Gemini sees them. */
export function ChatDemo({ children }: { children: ReactNode }) {
  const [view, setView] = useState<View>("you");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState<Segment[]>();
  const [error, setError] = useState<string>();
  const [text, setText] = useState("");
  const marks = useMarks(text);
  const box = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const isEmpty = messages.length === 0 && !sending;

  useEffect(() => {
    if (!isEmpty || error) end.current?.scrollIntoView({ block: "end" });
  }, [messages, sending, error, isEmpty]);

  async function send() {
    if (!text.trim() || sending) return;
    setSending(marks);
    setText("");
    setError(undefined);
    box.current?.focus();

    const result = await sendChat(messages, text);
    setSending(undefined);
    if ("messages" in result) {
      setMessages(result.messages);
      return;
    }
    setError(result.error);
    // Gives the message back, unless the user already started a new one.
    setText((current) => current || text);
  }

  function startAgain() {
    setMessages([]);
    setError(undefined);
    box.current?.focus();
  }

  return (
    <main className="chat" data-view={view}>
      <div className="chat-top">
        <div className="switch" role="group" aria-label="Whose side to show">
          {VIEWS.map(({ view: side, name }) => (
            <button key={side} aria-pressed={view === side} onClick={() => setView(side)}>
              {name}
            </button>
          ))}
        </div>
        <p role="status">
          {isEmpty && "Press the switch to see the other side."}
          {!isEmpty && (sending ? "Hiding personal data and asking Gemini…" : describe(messages))}
        </p>
      </div>

      <div className="chat-scroll">
        <div className={isEmpty ? "chat-column is-empty" : "chat-column"}>
          {isEmpty ? (
            <>
              <div className="chat-intro">{children}</div>
              <ul className="messages sample" aria-label="Example chat">
                <Messages messages={SAMPLE} view={view} />
              </ul>
            </>
          ) : (
            <ul className="messages">
              <Messages messages={messages} view={view} />
              {sending && (
                <>
                  <Bubble role="user">
                    {/* The gateway makes the placeholders, so Gemini's side is not known yet. */}
                    {view === "you" ? <Marked segments={sending} view={view} /> : "Hiding personal data…"}
                  </Bubble>
                  <Bubble role="assistant">
                    <span className="dots" aria-label="Gemini is writing">
                      <i />
                      <i />
                      <i />
                    </span>
                  </Bubble>
                </>
              )}
            </ul>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div ref={end} />
        </div>
      </div>

      <div className="chat-column chat-bottom">
        <div className="chips">
          {isEmpty ? (
            EXAMPLES.map((example) => (
              <button
                key={example.name}
                onClick={() => {
                  setText(example.text);
                  box.current?.focus();
                }}
              >
                {example.name}
              </button>
            ))
          ) : (
            <button onClick={startAgain} disabled={Boolean(sending)}>
              New chat
            </button>
          )}
        </div>
        <Composer
          text={text}
          marks={marks}
          box={box}
          isSending={Boolean(sending)}
          onChange={setText}
          onSend={send}
        />
      </div>
    </main>
  );
}
