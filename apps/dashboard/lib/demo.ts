/** A piece of text. It has a type only if it is personal data or stands for it. */
export type Segment = { text: string; type?: string };

/** One message at every step: typed, sent to Gemini, answered by Gemini, shown to the user. */
export type Steps = {
  typed: Segment[];
  received: Segment[];
  replied: Segment[];
  restored: Segment[];
};

// All details here are made up.
export const EXAMPLES = [
  {
    name: "PAN and phone",
    text: "Mera PAN ABCDE1234F hai aur phone 98765 43210. Dono repeat karke ek line me confirm karo.",
  },
  {
    name: "Aadhaar",
    text: "Mera Aadhaar 2345 6789 0124 hai. KYC confirm karne ke liye bank ko ek chhota message likh do.",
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

/** A real reply saved from Gemini, so the page is not empty when it opens. */
export const SAVED: Steps = {
  typed: [
    { text: "Mera PAN " },
    { text: "ABCDE1234F", type: "PAN" },
    { text: " hai aur phone " },
    { text: "98765 43210", type: "PHONE" },
    { text: ". Dono repeat karke ek line me confirm karo." },
  ],
  received: [
    { text: "Mera PAN " },
    { text: "<PAN_1>", type: "PAN" },
    { text: " hai aur phone " },
    { text: "<PHONE_1>", type: "PHONE" },
    { text: ". Dono repeat karke ek line me confirm karo." },
  ],
  replied: [
    { text: "Aapka PAN " },
    { text: "<PAN_1>", type: "PAN" },
    { text: " hai aur phone number " },
    { text: "<PHONE_1>", type: "PHONE" },
    { text: " hai." },
  ],
  restored: [
    { text: "Aapka PAN " },
    { text: "ABCDE1234F", type: "PAN" },
    { text: " hai aur phone number " },
    { text: "98765 43210", type: "PHONE" },
    { text: " hai." },
  ],
};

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
  gateway_offline: "The gateway is not running. Start it with pnpm dev.",
  model_failed: "Gemini did not reply. It may be busy, so wait a minute and send it again.",
  model_not_configured: "Gemini is not connected. Add GEMINI_API_KEY to .env and restart the gateway.",
  detection_failed: "The message could not be checked, so it was not sent to Gemini. The Python service may still be starting, so try again in 20 seconds.",
  invalid_text: "Write a message of up to 2,000 characters.",
};

/** "2 details hidden from Gemini: PAN, phone number." */
export function describe(received: Segment[]): string {
  const hidden = new Map<string, string>();
  for (const { text, type } of received) {
    if (type) hidden.set(text, NAMES[type] ?? type);
  }
  if (hidden.size === 0) {
    return "No personal data was found, so Gemini received the message as you typed it.";
  }
  const names = [...new Set(hidden.values())].join(", ");
  return `${hidden.size} ${hidden.size === 1 ? "detail" : "details"} hidden from Gemini: ${names}.`;
}

/** Sends a message. If it fails, the error is a sentence that can be shown to the user. */
export async function sendMessage(text: string): Promise<Steps | { error: string }> {
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const result = await response.json();
    if (response.ok) return result;
    return { error: ERRORS[result.error] ?? "Something went wrong. Send it again." };
  } catch {
    return { error: "This page lost its connection. Check that pnpm dev is still running." };
  }
}
