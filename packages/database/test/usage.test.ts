import { describe, expect, it } from "vitest";
import { createApiKey, findProjectId, getUsage, saveUsage, type Usage } from "../src/index.ts";
import { hasDatabase, useTestDatabase } from "./test-database.ts";

describe.skipIf(!hasDatabase)("usage", () => {
  const getDb = useTestDatabase("usage");

  async function makeProject(name: string): Promise<number> {
    const { key } = await createApiKey(getDb(), name);
    return (await findProjectId(getDb(), key))!;
  }

  it("is added up for each project", async () => {
    const shop = await makeProject("Shop app");
    const bank = await makeProject("Bank app");
    await makeProject("Unused app");
    const save = (projectId: number, status: number, hidden: Usage["hidden"]) =>
      saveUsage(getDb(), { projectId, endpoint: "chat", status, durationMs: 5, hidden });

    await save(shop, 200, { PAN: 1, PHONE: 2 });
    await save(shop, 200, { PHONE: 3 });
    await save(shop, 502, {});
    await save(bank, 200, {});

    expect(await getUsage(getDb(), new Date(Date.now() - 60_000))).toEqual([
      { name: "Shop app", requests: 3, failed: 1, hidden: { PHONE: 5, PAN: 1 } },
      { name: "Bank app", requests: 1, failed: 0, hidden: {} },
    ]);
  });

  it("before the date is left out", async () => {
    const old = await makeProject("Old app");
    await getDb().request.create({
      data: {
        projectId: old,
        endpoint: "chat",
        status: 200,
        durationMs: 5,
        hidden: { PAN: 1 },
        createdAt: new Date("2026-01-01T00:00:00+05:30"),
      },
    });

    const names = async (since: string) => (await getUsage(getDb(), new Date(since))).map(({ name }) => name);
    expect(await names("2026-01-01T00:00:00+05:30")).toContain("Old app");
    expect(await names("2026-01-01T00:00:01+05:30")).not.toContain("Old app");
  });
});
