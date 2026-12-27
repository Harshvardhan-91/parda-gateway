"use client";

import { useActionState } from "react";
import { signIn } from "./actions";

export function LoginForm() {
  const [error, action, isPending] = useActionState(signIn, "");

  return (
    <form action={action}>
      <label htmlFor="password">Password</label>
      <input
        id="password"
        className="field"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        aria-describedby={error ? "login-error" : undefined}
      />
      {error && (
        <p id="login-error" className="field-error" role="alert">
          {error}
        </p>
      )}
      <button className="send" disabled={isPending}>
        {isPending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
