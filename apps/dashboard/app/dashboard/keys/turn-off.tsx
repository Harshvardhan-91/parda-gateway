"use client";

import { useState, useTransition } from "react";
import { turnOffKey } from "./actions";

/** Asks once more, because a key can't be turned on again. */
export function TurnOffButton({ id, name }: { id: number; name: string }) {
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  if (!isAsking) {
    return (
      <button
        className="small-button"
        aria-label={`Turn off key ${id} of ${name}`}
        onClick={() => setIsAsking(true)}
      >
        Turn off
      </button>
    );
  }

  return (
    <span className="confirm">
      {error && <span role="alert">{error}</span>}
      <button
        className="small-button"
        autoFocus
        onClick={() => setIsAsking(false)}
        disabled={isPending}
      >
        Cancel
      </button>
      <button
        className="small-button danger"
        disabled={isPending}
        onClick={() => startTransition(async () => setError(await turnOffKey(id)))}
      >
        {isPending ? "Turning off…" : "Turn off for ever"}
      </button>
    </span>
  );
}
