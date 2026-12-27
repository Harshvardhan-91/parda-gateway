"use server";

import { createApiKey, revokeApiKey } from "@parda/database";
import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { getDatabase } from "@/lib/database";
import { MAX_NAME_LENGTH } from "@/lib/keys";

export type NewKey = { key?: string; name?: string; error?: string };

const OFFLINE = "The database did not answer. Start it with pnpm db and try again.";

/** Returns the new key. This is the only time that anyone can see it. */
export async function makeKey(form: FormData): Promise<NewKey> {
  await requireLogin();
  const name = String(form.get("name") ?? "").trim();
  if (!name || name.length > MAX_NAME_LENGTH) {
    return { error: `Write a name of up to ${MAX_NAME_LENGTH} characters.` };
  }

  const db = getDatabase();
  if (!db) return { error: OFFLINE };
  try {
    const { key } = await createApiKey(db, name);
    revalidatePath("/dashboard/keys");
    return { key, name };
  } catch {
    return { error: OFFLINE };
  }
}

/** Returns an error to show, or nothing if the key is off now. */
export async function turnOffKey(id: number): Promise<string | undefined> {
  await requireLogin();
  const db = getDatabase();
  // The browser can send anything, whatever the type says.
  if (!db || !Number.isInteger(id) || id < 1 || id > 2_147_483_647) return OFFLINE;
  try {
    // False means it was already off, which is what the user wanted.
    await revokeApiKey(db, id);
  } catch {
    return OFFLINE;
  }
  revalidatePath("/dashboard/keys");
  return undefined;
}
