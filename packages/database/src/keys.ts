import { createHash, randomBytes } from "node:crypto";
import type { Database } from "./index.ts";

const PREFIX = "parda_";
const KEY = /^parda_[A-Za-z0-9_-]{43}$/;

// A fast hash is enough here. Passwords need a slow one because people choose short ones, but
// a key is 32 random bytes, so nobody can guess it.
const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/**
 * Makes a new key for a project, and the project too if it is new.
 * This is the only time the key can be seen, because only its hash is saved.
 */
export async function createApiKey(db: Database, projectName: string): Promise<{ id: number; key: string }> {
  const name = projectName.trim();
  if (!name) throw new Error("The project needs a name");

  const key = PREFIX + randomBytes(32).toString("base64url");
  const { id } = await db.apiKey.create({
    data: {
      hash: hashKey(key),
      hint: key.slice(-4),
      project: { connectOrCreate: { where: { name }, create: { name } } },
    },
  });
  return { id, key };
}

/** Returns the project that owns this key, or undefined if the key is wrong or turned off. */
export async function findProjectId(db: Database, key: string): Promise<number | undefined> {
  if (!KEY.test(key)) return undefined;
  const found = await db.apiKey.findUnique({
    where: { hash: hashKey(key), revokedAt: null },
    select: { projectId: true },
  });
  return found?.projectId;
}

/** The project and the types it hides. An empty list means every type. */
export async function findProject(
  db: Database,
  key: string,
): Promise<{ id: number; hiddenTypes: string[] | null } | undefined> {
  if (!KEY.test(key)) return undefined;
  const found = await db.apiKey.findUnique({
    where: { hash: hashKey(key), revokedAt: null },
    select: { project: { select: { id: true, hiddenTypes: true } } },
  });
  if (!found) return undefined;
  const { id, hiddenTypes } = found.project;
  return { id, hiddenTypes: hiddenTypes.length === 0 ? null : hiddenTypes };
}

export function listProjects(db: Database) {
  return db.project.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, hiddenTypes: true },
  });
}

const TYPES = ["PAN", "PHONE", "AADHAAR", "EMAIL", "UPI", "CARD", "NAME", "ADDRESS"];

/** Saves which types an app hides. An empty list, or every type, means hide everything. */
export async function setHiddenTypes(db: Database, projectId: number, types: string[]): Promise<boolean> {
  const hiddenTypes = [...new Set(types)].filter((type) => TYPES.includes(type));
  const { count } = await db.project.updateMany({
    where: { id: projectId },
    data: { hiddenTypes: hiddenTypes.length === TYPES.length ? [] : hiddenTypes },
  });
  return count > 0;
}

export function listApiKeys(db: Database) {
  return db.apiKey.findMany({
    orderBy: { id: "asc" },
    select: { id: true, hint: true, createdAt: true, revokedAt: true, project: { select: { name: true } } },
  });
}

/** Turns a key off for ever. Returns false if there is no working key with this id. */
export async function revokeApiKey(db: Database, id: number): Promise<boolean> {
  const { count } = await db.apiKey.updateMany({
    where: { id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return count > 0;
}
