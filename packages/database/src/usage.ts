import type { Database } from "./index.ts";

/** One request to the gateway. Never holds a message or a real value. */
export type Usage = {
  projectId: number;
  endpoint: "redact" | "chat";
  status: number;
  durationMs: number;
  /** How many values of each type were hidden. */
  hidden: Record<string, number>;
};

export type ProjectUsage = {
  name: string;
  requests: number;
  failed: number;
  hidden: Record<string, number>;
};

export async function saveUsage(db: Database, usage: Usage): Promise<void> {
  // Each field is named, so nothing else can be saved by mistake.
  const { projectId, endpoint, status, durationMs, hidden } = usage;
  await db.request.create({ data: { projectId, endpoint, status, durationMs, hidden } });
}

/** Adds up the requests of each project since a date. Projects without requests are left out. */
export async function getUsage(db: Database, since: Date): Promise<ProjectUsage[]> {
  const [projects, types] = await Promise.all([
    db.$queryRaw<{ id: number; name: string; requests: number; failed: number }[]>`
      SELECT p."id", p."name", count(*)::int AS "requests",
             (count(*) FILTER (WHERE r."status" >= 400))::int AS "failed"
      FROM "Request" r JOIN "Project" p ON p."id" = r."projectId"
      WHERE r."createdAt" >= ${since}
      GROUP BY p."id" ORDER BY "requests" DESC, p."name"`,
    db.$queryRaw<{ projectId: number; type: string; count: number }[]>`
      SELECT r."projectId", h.key AS "type", sum(h.value::int)::int AS "count"
      FROM "Request" r, jsonb_each_text(r."hidden") h
      WHERE r."createdAt" >= ${since}
      GROUP BY r."projectId", h.key ORDER BY "count" DESC, h.key`,
  ]);

  return projects.map(({ id, name, requests, failed }) => ({
    name,
    requests,
    failed,
    hidden: Object.fromEntries(
      types.filter(({ projectId }) => projectId === id).map(({ type, count }) => [type, count]),
    ),
  }));
}
