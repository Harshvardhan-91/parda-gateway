/** A piece of text. It has a type only if it is personal data or stands for it. */
export type Segment = { text: string; type?: string };

/** The same message as the user sees it, and as Gemini sees it. */
export type ChatMessage = { role: "user" | "assistant"; you: Segment[]; gemini: Segment[] };

export type View = "you" | "gemini";

export const MAX_LENGTH = 2000;

// All details here are made up.
export const EXAMPLES = [
  {
    name: "PAN and phone",
    text: "Mera PAN ABCDE1234F hai aur phone 98765 43210. Dono repeat karke ek line me confirm karo.",
  },
  {
    name: "Name and Aadhaar",
    text: "Main Rahul Sharma hoon, Aadhaar 2345 6789 0124. KYC ke liye bank ko ek chhota message likh do.",
  },
  {
    name: "Card",
    text: "Card 4111 1111 1111 1111 se payment fail ho gaya. Bank ko complaint likh do, card number ke saath.",
  },
  {
    name: "UPI and email",
    text: "Refund rahul@okaxis par chahiye aur receipt rahul@example.com par. Ek polite message likh do.",
  },
];

/** A real chat saved from Gemini, so the switch does something before the first message. */
export const SAMPLE: ChatMessage[] = [
  {
    role: "user",
    you: [
      { text: "Mera PAN " },
      { text: "ABCDE1234F", type: "PAN" },
      { text: " hai aur phone " },
      { text: "98765 43210", type: "PHONE" },
      { text: ". Confirm karo." },
    ],
    gemini: [
      { text: "Mera PAN " },
      { text: "<PAN_1>", type: "PAN" },
      { text: " hai aur phone " },
      { text: "<PHONE_1>", type: "PHONE" },
      { text: ". Confirm karo." },
    ],
  },
  {
    role: "assistant",
    you: [
      { text: "Aapka PAN " },
      { text: "ABCDE1234F", type: "PAN" },
      { text: " hai aur phone number " },
      { text: "98765 43210", type: "PHONE" },
      { text: " hai." },
    ],
    gemini: [
      { text: "Aapka PAN " },
      { text: "<PAN_1>", type: "PAN" },
      { text: " hai aur phone number " },
      { text: "<PHONE_1>", type: "PHONE" },
      { text: " hai." },
    ],
  },
];

const NAMES: Record<string, string> = {
  NAME: "name",
  ADDRESS: "address",
  PAN: "PAN",
  AADHAAR: "Aadhaar",
  PHONE: "phone number",
  EMAIL: "email",
  UPI: "UPI ID",
  CARD: "card number",
};

const ERRORS: Record<string, string> = {
  gateway_offline: "The gateway did not answer. If it is still starting, wait a few seconds and send the message again.",
  model_failed: "Gemini did not reply. It may be busy, so wait a minute and send it again.",
  model_not_configured: "Gemini is not connected. Add GEMINI_API_KEY to .env and restart the gateway.",
  detection_failed:
    "The message could not be checked, so it was not sent to Gemini. The names service may still be starting, so try again in 20 seconds.",
  invalid_messages: "Write a message of up to 2,000 characters.",
  demo_off: "The demo is turned off on this server.",
  demo_busy: "Too many people are using the demo right now. Wait a minute and send it again.",
  chat_too_long: "This chat is too long. Start a new one.",
};

export const toText = (segments: Segment[]) => segments.map(({ text }) => text).join("");

/** The kinds of personal data in some text, such as "PAN, phone number". */
export function listTypes(segments: Segment[]): string {
  const names = segments.flatMap(({ type }) => (type ? [NAMES[type] ?? type] : []));
  return [...new Set(names)].join(", ");
}

/** "2 details hidden from Gemini: PAN, phone number." */
export function describe(messages: ChatMessage[]): string {
  const hidden = messages.flatMap(({ gemini }) => gemini).filter(({ type }) => type);
  // One value has the same placeholder everywhere, so it is counted once.
  const count = new Set(hidden.map(({ text }) => text)).size;
  if (count === 0) return "No personal data was found, so Gemini sees the same chat as you.";
  return `${count} ${count === 1 ? "detail" : "details"} hidden from Gemini: ${listTypes(hidden)}.`;
}

/**
 * The last check is a little older than what the user has typed since. Its marks stay up to the
 * place where the text changed, so they don't flicker with every letter.
 */
export function keepMarks(text: string, checked: Segment[]): Segment[] {
  const kept: Segment[] = [];
  let position = 0;
  for (const segment of checked) {
    if (!text.startsWith(segment.text, position)) break;
    kept.push(segment);
    position += segment.text.length;
  }
  return position < text.length ? [...kept, { text: text.slice(position) }] : kept;
}

const post = (path: string, body: unknown, signal: AbortSignal | null = null) =>
  fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });

/** Sends the whole chat, because the gateway keeps nothing. An error is a sentence for the user. */
export async function sendChat(
  messages: ChatMessage[],
  text: string,
): Promise<{ messages: ChatMessage[] } | { error: string }> {
  const old = messages.map(({ role, you }) => ({ role, content: toText(you) }));
  try {
    const response = await post("/api/chat", { messages: [...old, { role: "user", content: text }] });
    const result = await response.json();
    if (response.ok) return result;
    return { error: ERRORS[result.error] ?? "Something went wrong. Send it again." };
  } catch {
    return { error: "This page lost its connection. Check that Parda Gateway is still running." };
  }
}

/** Marks personal data in a text that is not sent yet. Only the gateway sees it, not Gemini. */
export async function checkText(text: string, signal: AbortSignal): Promise<Segment[] | undefined> {
  try {
    const response = await post("/api/check", { text }, signal);
    return response.ok ? (await response.json()).segments : undefined;
  } catch {
    // The marks are only a preview. Sending the message checks it again and shows any problem.
    return undefined;
  }
}
