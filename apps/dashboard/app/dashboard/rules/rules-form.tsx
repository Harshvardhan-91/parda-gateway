"use client";

import { useState, useTransition } from "react";
import { saveRules } from "./actions";

export function RulesForm({
  id,
  name,
  hidden,
  types,
}: {
  id: number;
  name: string;
  hidden: string[];
  types: readonly (readonly [string, string])[];
}) {
  const all = hidden.length === 0;
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <section className="panel">
      <h2>{name}</h2>
      <p>Untick a type to let it reach the AI. Leave every type ticked to hide all of them.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const chosen = new FormData(event.currentTarget).getAll("type").map(String);
          startTransition(async () => {
            setSaved(false);
            const problem = await saveRules(id, chosen);
            setError(problem);
            setSaved(!problem);
          });
        }}
      >
        <div className="rules">
          {types.map(([type, label]) => (
            <label key={type}>
              <input type="checkbox" name="type" value={type} defaultChecked={all || hidden.includes(type)} />
              {label}
            </label>
          ))}
        </div>
        <button className="send" disabled={isPending}>
          {isPending ? "Saving…" : "Save"}
        </button>
      </form>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {saved && <p role="status">Saved.</p>}
    </section>
  );
}
