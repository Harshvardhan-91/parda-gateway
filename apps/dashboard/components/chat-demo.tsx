"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Flow } from "@/components/flow";
import { describe, EXAMPLES, SAVED, sendMessage, type Steps } from "@/lib/demo";

type State =
  | { status: "example" | "done"; steps: Steps }
  | { status: "sending"; text: string }
  | { status: "failed"; text: string; error: string };

/** The message box, and the four steps the message goes through. */
export function ChatDemo({ children }: { children: ReactNode }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ status: "example", steps: SAVED });
  const box = useRef<HTMLTextAreaElement>(null);
  const sending = state.status === "sending";

  async function submit(event: FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (!message || sending) return;

    setState({ status: "sending", text: message });
    const result = await sendMessage(message);
    setState(
      "error" in result
        ? { status: "failed", text: message, error: result.error }
        : { status: "done", steps: result },
    );
  }

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <>
      <section className="intro">
        <div>{children}</div>

        <form className="composer" onSubmit={submit}>
          <label htmlFor="message">Your message</label>
          <textarea
            id="message"
            ref={box}
            rows={3}
            maxLength={2000}
            required
            // Some browsers send text to their own servers to check spelling.
            spellCheck={false}
            placeholder="Type a message, or pick an example below"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={sendOnEnter}
          />
          <div className="composer-actions">
            <div className="examples" role="group" aria-label="Examples">
              {EXAMPLES.map((example) => (
                <button
                  key={example.name}
                  type="button"
                  onClick={() => {
                    setText(example.text);
                    box.current?.focus();
                  }}
                >
                  {example.name}
                </button>
              ))}
            </div>
            <button className="send" type="submit" disabled={sending}>
              {sending ? "Sending…" : "Send to Gemini"}
            </button>
          </div>
        </form>
      </section>

      {state.status === "failed" && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}

      {"steps" in state ? (
        <Flow {...state.steps} arrived={state.status === "done"} />
      ) : sending ? (
        <Flow
          typed={[{ text: state.text }]}
          received="Hiding personal data…"
          replied="Waiting for Gemini…"
          restored="Waiting for the reply…"
        />
      ) : (
        <Flow
          typed={[{ text: state.text }]}
          received="Nothing to show"
          replied="Nothing to show"
          restored="Nothing to show"
        />
      )}

      <p className="summary" role="status">
        {state.status === "example" && `Example. ${describe(state.steps.received)}`}
        {state.status === "done" && describe(state.steps.received)}
      </p>
    </>
  );
}
