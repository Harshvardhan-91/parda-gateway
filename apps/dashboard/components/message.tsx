import type { ReactNode } from "react";
import type { ChatMessage, Segment, View } from "@/lib/demo";

type BubbleProps = { role: ChatMessage["role"]; children: ReactNode };

export function Bubble({ role, children }: BubbleProps) {
  return (
    <li className={role === "user" ? "message from-you" : "message"}>
      <span className="message-name">{role === "user" ? "You" : "Gemini"}</span>
      <p>{children}</p>
    </li>
  );
}

/** Text with personal data marked in yellow. */
export function Marked({ segments, view }: { segments: Segment[]; view: View }) {
  // The view is a part of the key, so the marks play their change again when the switch is pressed.
  return segments.map(({ text, type }, index) =>
    type ? <mark key={`${view}-${index}`}>{text}</mark> : text,
  );
}

export function Messages({ messages, view }: { messages: ChatMessage[]; view: View }) {
  return messages.map((message, index) => (
    <Bubble key={index} role={message.role}>
      <Marked segments={message[view]} view={view} />
    </Bubble>
  ));
}
