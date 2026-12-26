"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, getPassword } from "@/lib/auth";
import { createLimiter, createSession, isSamePassword, SESSION_SECONDS } from "@/lib/session";

const limiter = createLimiter();

/** Returns an error to show, or opens the dashboard. */
export async function signIn(_previous: string, form: FormData): Promise<string> {
  const password = getPassword();
  const typed = form.get("password");
  if (!password || typeof typed !== "string") return "Sign-in is not set up.";
  if (limiter.isBlocked()) return "Too many wrong passwords. Wait a minute and try again.";
  if (!isSamePassword(typed, password)) {
    limiter.addWrong();
    return "That password is not right.";
  }

  limiter.reset();
  (await cookies()).set(COOKIE, createSession(password), {
    httpOnly: true,
    sameSite: "strict",
    secure: (await headers()).get("x-forwarded-proto") === "https",
    maxAge: SESSION_SECONDS,
    path: "/",
  });
  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}
