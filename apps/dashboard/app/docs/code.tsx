"use client";

import { useState } from "react";

/** A block of code, with a button that copies it. */
export function Code({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("Copied");
      setTimeout(() => setCopied(""), 1500);
    } catch {
      // Some browsers block this. The code can still be selected by hand.
      setCopied("Select it");
    }
  }

  return (
    <figure className="docs-code">
      <figcaption>
        <span>{label}</span>
        <button type="button" onClick={copy}>
          {copied || "Copy"}
        </button>
      </figcaption>
      <pre>
        <code>{text}</code>
      </pre>
    </figure>
  );
}
