import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll } from "vitest";
import { connectDatabase, type Database } from "../src/index.ts";

// These tests need Postgres. They use a new, empty database and delete it at the end, so your
// own data is never touched. Without DATABASE_URL they are skipped.
const envFile = new URL("../../../.env", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);
const url = process.env.DATABASE_URL;

export const hasDatabase = Boolean(url);

/** Makes an empty database for one test file. Call the result to get it inside a test. */
export function useTestDatabase(label: string): () => Database {
  const name = `parda_test_${label}_${process.pid}`;
  let main: Database;
  let db: Database;

  beforeAll(async () => {
    main = connectDatabase(url!);
    // From template0, because two test files can't copy the usual template at the same time.
    await main.$executeRawUnsafe(`CREATE DATABASE ${name} TEMPLATE template0`);
    const testUrl = new URL(url!);
    testUrl.pathname = name;
    // The client is already generated once before the tests. Generating again here
    // would clash when two test files start together.
    execFileSync("pnpm", ["exec", "prisma7", "migrate", "deploy"], {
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

  return () => db;
}
