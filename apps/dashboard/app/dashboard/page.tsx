import { getDailyUsage, getDayStarts, getUsage } from "@parda/database";
import type { Metadata } from "next";
import { DashboardShell, DatabaseNotice, Notice } from "@/components/dashboard-shell";
import { DayChart } from "@/components/day-chart";
import { requireLogin } from "@/lib/auth";
import { getDatabase } from "@/lib/database";
import { TYPE_NAMES } from "@/lib/types";

export const metadata: Metadata = { title: "Usage: Parda Gateway" };

const RANGES = [7, 30, 90];

const format = (value: number) => value.toLocaleString("en-IN");
const add = (values: number[]) => values.reduce((sum, value) => sum + value, 0);

async function loadUsage(days: number) {
  const db = getDatabase();
  if (!db) return "no-database";
  const dayStarts = getDayStarts(days);
  try {
    const [projects, daily] = await Promise.all([
      getUsage(db, dayStarts[0]!),
      getDailyUsage(db, dayStarts),
    ]);
    return { projects, daily };
  } catch {
    return "offline";
  }
}

function Usage({ projects, daily }: Exclude<Awaited<ReturnType<typeof loadUsage>>, string>) {
  if (projects.length === 0) {
    return (
      <Notice title="No requests yet">
        Make a key on the <a href="/dashboard/keys">Keys</a> page and send a request with it. It will
        show up here.
      </Notice>
    );
  }

  const types = new Map<string, number>();
  for (const { hidden } of projects) {
    for (const [type, count] of Object.entries(hidden)) types.set(type, (types.get(type) ?? 0) + count);
  }
  const sorted = [...types].sort((a, b) => b[1] - a[1]);
  const most = sorted[0]?.[1] ?? 1;

  return (
    <>
      <dl className="stats">
        <div>
          <dt>Values hidden</dt>
          <dd>
            <mark>{format(add([...types.values()]))}</mark>
          </dd>
        </div>
        <div>
          <dt>Requests</dt>
          <dd>{format(add(projects.map(({ requests }) => requests)))}</dd>
        </div>
        <div>
          <dt>Failed requests</dt>
          <dd>{format(add(projects.map(({ failed }) => failed)))}</dd>
        </div>
      </dl>

      <div className="panels">
        <section className="panel">
          <h2>Requests each day</h2>
          <DayChart days={daily} />
        </section>

        <section className="panel">
          <h2>What was hidden</h2>
          {sorted.length === 0 && <p>No personal data was found in these requests.</p>}
          <ul className="types">
            {sorted.map(([type, count]) => (
              <li key={type}>
                <span>{TYPE_NAMES[type] ?? type}</span>
                <strong>{format(count)}</strong>
                <span className="type-bar" style={{ width: `${(count / most) * 100}%` }} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="panel">
        <h2>Apps</h2>
        <div className="table">
          <table>
            <thead>
              <tr>
                <th scope="col">App</th>
                <th scope="col">Requests</th>
                <th scope="col">Values hidden</th>
                <th scope="col">Failed</th>
              </tr>
            </thead>
            <tbody>
              {projects.map(({ name, requests, failed, hidden }) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{format(requests)}</td>
                  <td>{format(add(Object.values(hidden)))}</td>
                  <td>{format(failed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  await requireLogin();
  const asked = Number((await searchParams).days);
  const days = RANGES.includes(asked) ? asked : RANGES[0]!;
  const usage = await loadUsage(days);

  return (
    <DashboardShell
      page="Usage"
      footer="Only counts are saved. Messages and real values are never stored."
    >
      <div className="dashboard-title">
        <h1>Usage</h1>
        <nav className="ranges" aria-label="Time range">
          {RANGES.map((range) => (
            <a key={range} href={`?days=${range}`} aria-current={range === days ? "page" : undefined}>
              {range} days
            </a>
          ))}
        </nav>
      </div>
      <DatabaseNotice problem={usage} />
      {typeof usage === "object" && <Usage {...usage} />}
    </DashboardShell>
  );
}
