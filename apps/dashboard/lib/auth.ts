import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isValidSession, MIN_PASSWORD_LENGTH } from "./session";

export const COOKIE = "parda_session";

/** The admin password, or undefined if it is missing or too short to be safe. */
export function getPassword(): string | undefined {
  const password = process.env.ADMIN_PASSWORD ?? "";
  return password.length >= MIN_PASSWORD_LENGTH ? password : undefined;
}

export async function isSignedIn(): Promise<boolean> {
  const password = getPassword();
  const session = (await cookies()).get(COOKIE)?.value;
  return Boolean(password && session && isValidSession(session, password));
}

/** Call this first in every private page and action. */
export async function requireLogin(): Promise<void> {
  if (!(await isSignedIn())) redirect("/login");
}
