"use client";

import type { KeyboardEvent, RefObject } from "react";
import { listTypes, MAX_LENGTH, type Segment } from "@/lib/demo";

type ComposerProps = {
  text: string;
  /** The same text, with personal data marked. */
  marks: Segment[];
  box: RefObject<HTMLTextAreaElement | null>;
  isSending: boolean;
  onChange: (text: string) => void;
  onSend: () => void;
};

/** The message box. Personal data turns yellow before it is sent. */
export function Composer({ text, marks, box, isSending, onChange, onSend }: ComposerProps) {
  const types = listTypes(marks);

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onSend();
    }
  }

  return (
    <form
      className="composer"
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
    >
      <div className="composer-box">
        {/* A text box can't have colours inside, so this copy behind it shows the yellow marks. */}
        <div className="composer-marks" aria-hidden>
          {marks.map(({ text, type }, index) => (type ? <mark key={index}>{text}</mark> : text))}{" "}
        </div>
        <textarea
          ref={box}
          rows={1}
          autoFocus
          maxLength={MAX_LENGTH}
          // Some browsers send text to their own servers to check spelling.
          spellCheck={false}
          aria-label="Your message"
          placeholder="Type a message"
          value={text}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={sendOnEnter}
        />
      </div>
      <div className="composer-actions">
        <p>
          {types ? `Will be hidden: ${types}` : "Use made-up details only. Some names and addresses can be missed."}
        </p>
        <button className="send" disabled={isSending || !text.trim()}>
          {isSending ? "Sending…" : "Send"}
        </button>
      </div>
    </form>
  );
}
