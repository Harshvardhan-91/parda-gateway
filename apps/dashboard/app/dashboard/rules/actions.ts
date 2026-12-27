"use server";

import { setHiddenTypes } from "@parda/database";
import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { getDatabase } from "@/lib/database";

const OFFLINE = "The database did not answer. Start it with pnpm db and try again.";

/** Returns an error to show, or nothing if the rules were saved. */
export async function saveRules(projectId: number, types: string[]): Promise<string | undefined> {
  await requireLogin();
  const db = getDatabase();
  if (!db || !Number.isInteger(projectId) || projectId < 1 || projectId > 2_147_483_647) return OFFLINE;
  if (!Array.isArray(types) || types.some((type) => typeof type !== "string")) return OFFLINE;
  try {
    if (!(await setHiddenTypes(db, projectId, types))) return "There is no app with this id.";
  } catch {
    return OFFLINE;
  }
  revalidatePath("/dashboard/rules");
  return undefined;
}
