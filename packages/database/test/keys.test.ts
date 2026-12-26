import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  connectDatabase,
  createApiKey,
  type Database,
  findProjectId,
  listApiKeys,
  revokeApiKey,
} from "../src/index.ts";

// These tests need Postgres. They use a new, empty database and delete it at the end, so your
// own keys are never touched. Without DATABASE_URL they are skipped.
const envFile = new URL("../../../.env", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);
const url = process.env.DATABASE_URL;

describe.skipIf(!url)("API keys", () => {
  const name = `parda_test_${process.pid}`;
  let main: Database;
  let db: Database;

  beforeAll(async () => {
    main = connectDatabase(url!);
    await main.$executeRawUnsafe(`CREATE DATABASE ${name}`);
    const testUrl = new URL(url!);
    testUrl.pathname = name;
    execFileSync("pnpm", ["migrate"], {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      env: { ...process.env, DATABASE_URL: testUrl.href },
    });
    db = connectDatabase(testUrl.href);
  }, 60_000);

  afterAll(async () => {
    await db?.$disconnect();
    await main.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await main.$disconnect();
  });

  it("work after they are made, and belong to their own project", async () => {
    const first = await createApiKey(db, "Shop app");
    const second = await createApiKey(db, " Shop app ");
    const other = await createApiKey(db, "Bank app");

    const project = await findProjectId(db, first.key);
    expect(project).toEqual(expect.any(Number));
    expect(await findProjectId(db, second.key)).toBe(project);
    expect(await findProjectId(db, other.key)).not.toBe(project);
  });

  it("are random, and never saved as they are", async () => {
    const { id, key } = await createApiKey(db, "Secret app");
    const row = await db.apiKey.findUniqueOrThrow({ where: { id } });

    expect(key).toMatch(/^parda_[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(row)).not.toContain(key.slice("parda_".length, -4));
    expect(row.hint).toBe(key.slice(-4));
    expect(Object.keys((await listApiKeys(db))[0]!)).not.toContain("hash");
  });

  it("stop working when they are turned off", async () => {
    const { id, key } = await createApiKey(db, "Old app");

    expect(await revokeApiKey(db, id)).toBe(true);
    expect(await findProjectId(db, key)).toBeUndefined();
    expect(await revokeApiKey(db, id)).toBe(false);
    expect(await revokeApiKey(db, 999_999)).toBe(false);
  });

  it("are refused when they are wrong", async () => {
    const { key } = await createApiKey(db, "Real app");
    for (const wrong of ["", "parda_", `${key}x`, key.toLowerCase(), key.slice(0, -1), `parda_${"a".repeat(43)}`]) {
      expect(await findProjectId(db, wrong)).toBeUndefined();
    }
  });

  it("need a project name", async () => {
    await expect(createApiKey(db, "  ")).rejects.toThrow("The project needs a name");
  });
});
