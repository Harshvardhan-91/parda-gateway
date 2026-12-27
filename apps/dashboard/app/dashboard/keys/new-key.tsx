"use client";

import { useActionState, useState } from "react";
import { MAX_NAME_LENGTH } from "@/lib/keys";
import { makeKey, type NewKey } from "./actions";

function MadeKey({ value, name }: { value: string; name: string }) {
  const [copied, setCopied] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied("Copied");
    } catch {
      // Some browsers block this, and the key can still be selected by hand.
      setCopied("Select it");
    }
  }

  return (
    <div className="made-key" role="status">
      <strong>Key for {name}</strong>
      <p>Copy it now. For your safety, it is never shown again.</p>
      <div>
        <code>{value}</code>
        <button className="small-button" onClick={copy}>
          {copied || "Copy"}
        </button>
      </div>
    </div>
  );
}

export function NewKeyForm() {
  // The last result holds a key, so it stays here and only the form goes to the server.
  const [made, action, isPending] = useActionState<NewKey, FormData>(
    (_previous, form) => makeKey(form),
    {},
  );

  return (
    <section className="panel new-key">
      <h2>Make a key</h2>
      <form action={action}>
        <label>
          App name
          <input
            className="field"
            name="name"
            placeholder="Bank chatbot"
            maxLength={MAX_NAME_LENGTH}
            autoComplete="off"
            required
          />
        </label>
        <button className="send" disabled={isPending}>
          {isPending ? "Making…" : "Make key"}
        </button>
      </form>
      {made.error && (
        <p className="field-error" role="alert">
          {made.error}
        </p>
      )}
      {made.key && <MadeKey key={made.key} value={made.key} name={made.name ?? ""} />}
    </section>
  );
}
