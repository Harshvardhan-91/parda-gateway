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

export type DayUsage = { day: Date; requests: number; hidden: number };

/** The midnights that start each of the last days, on this computer's clock. Today is the last. */
export function getDayStarts(days: number): Date[] {
  return Array.from({ length: days }, (_, i) => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - (days - 1 - i));
    return day;
  });
}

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

/** Adds up the requests of each day. Takes the result of getDayStarts, and keeps empty days. */
export async function getDailyUsage(db: Database, dayStarts: Date[]): Promise<DayUsage[]> {
  const rows = await db.$queryRaw<{ day: number; requests: number; hidden: number }[]>`
    SELECT width_bucket(r."createdAt", ${dayStarts}::timestamptz[]) AS "day",
           count(*)::int AS "requests",
           coalesce(sum((SELECT sum(h.value::int) FROM jsonb_each_text(r."hidden") h)), 0)::int AS "hidden"
    FROM "Request" r
    WHERE r."createdAt" >= ${dayStarts[0]}
    GROUP BY 1`;

  const byDay = new Map(rows.map((row) => [row.day, row]));
  return dayStarts.map((day, i) => {
    const { requests = 0, hidden = 0 } = byDay.get(i + 1) ?? {};
    return { day, requests, hidden };
  });
}
