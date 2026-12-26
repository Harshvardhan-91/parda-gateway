import { describe, expect, it } from "vitest";
import { createApiKey, findProjectId, listApiKeys, revokeApiKey } from "../src/index.ts";
import { hasDatabase, useTestDatabase } from "./test-database.ts";

describe.skipIf(!hasDatabase)("API keys", () => {
  const getDb = useTestDatabase("keys");

  it("work after they are made, and belong to their own project", async () => {
    const first = await createApiKey(getDb(), "Shop app");
    const second = await createApiKey(getDb(), " Shop app ");
    const other = await createApiKey(getDb(), "Bank app");

    const project = await findProjectId(getDb(), first.key);
    expect(project).toEqual(expect.any(Number));
    expect(await findProjectId(getDb(), second.key)).toBe(project);
    expect(await findProjectId(getDb(), other.key)).not.toBe(project);
  });

  it("are random, and never saved as they are", async () => {
    const { id, key } = await createApiKey(getDb(), "Secret app");
    const row = await getDb().apiKey.findUniqueOrThrow({ where: { id } });

    expect(key).toMatch(/^parda_[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(row)).not.toContain(key.slice("parda_".length, -4));
    expect(row.hint).toBe(key.slice(-4));
    expect(Object.keys((await listApiKeys(getDb()))[0]!)).not.toContain("hash");
  });

  it("stop working when they are turned off", async () => {
    const { id, key } = await createApiKey(getDb(), "Old app");

    expect(await revokeApiKey(getDb(), id)).toBe(true);
    expect(await findProjectId(getDb(), key)).toBeUndefined();
    expect(await revokeApiKey(getDb(), id)).toBe(false);
    expect(await revokeApiKey(getDb(), 999_999)).toBe(false);
  });

  it("are refused when they are wrong", async () => {
    const { key } = await createApiKey(getDb(), "Real app");
    for (const wrong of ["", "parda_", `${key}x`, key.toLowerCase(), key.slice(0, -1), `parda_${"a".repeat(43)}`]) {
      expect(await findProjectId(getDb(), wrong)).toBeUndefined();
    }
  });

  it("need a project name", async () => {
    await expect(createApiKey(getDb(), "  ")).rejects.toThrow("The project needs a name");
  });
});
