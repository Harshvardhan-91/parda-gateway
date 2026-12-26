import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/top-bar";
import { getPassword, isSignedIn } from "@/lib/auth";
import { MIN_PASSWORD_LENGTH } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in: Parda Gateway" };

export default async function Login() {
  if (await isSignedIn()) redirect("/dashboard");

  return (
    <>
      <TopBar>
        <a href="/">Demo</a>
      </TopBar>
      <main className="login">
        <section className="panel">
          <h1>Sign in</h1>
          {getPassword() ? (
            <>
              <p>See how your apps use the gateway.</p>
              <LoginForm />
            </>
          ) : (
            <p>
              Add <code>ADMIN_PASSWORD</code> to your <code>.env</code> with at least{" "}
              {MIN_PASSWORD_LENGTH} characters, then restart <code>pnpm dev</code>.
            </p>
          )}
        </section>
      </main>
    </>
  );
}
