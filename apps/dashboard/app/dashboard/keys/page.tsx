import { listApiKeys } from "@parda/database";
import type { Metadata } from "next";
import { DashboardShell, DatabaseNotice } from "@/components/dashboard-shell";
import { requireLogin } from "@/lib/auth";
import { getDatabase } from "@/lib/database";
import { NewKeyForm } from "./new-key";
import { TurnOffButton } from "./turn-off";

export const metadata: Metadata = { title: "Keys: Parda Gateway" };

const formatDay = (day: Date) =>
  day.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

async function loadKeys() {
  const db = getDatabase();
  if (!db) return "no-database";
  try {
    const keys = await listApiKeys(db);
    // Working keys first, and the newest of them on top.
    return keys.sort((a, b) => Number(Boolean(a.revokedAt)) - Number(Boolean(b.revokedAt)) || b.id - a.id);
  } catch {
    return "offline";
  }
}

export default async function Keys() {
  await requireLogin();
  const keys = await loadKeys();

  return (
    <DashboardShell page="Keys" footer="Only a hash of each key is saved, so a lost key can't be shown again.">
      <div className="dashboard-title">
        <h1>Keys</h1>
      </div>
      <DatabaseNotice problem={keys} />
      {typeof keys === "object" && (
        <>
          <p className="keys-docs">
            After you make a key, the <a href="/docs">Docs</a> page shows how to call the SDK from
            your app.
          </p>
          <NewKeyForm />
          <section className="panel">
            <h2>Your keys</h2>
            {keys.length === 0 ? (
              <p>No keys yet. Make one for each app that uses the gateway.</p>
            ) : (
              <div className="table">
                <table className="keys">
                  <thead>
                    <tr>
                      <th scope="col">App</th>
                      <th scope="col">Key</th>
                      <th scope="col">Made on</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {keys.map(({ id, hint, createdAt, revokedAt, project }) => (
                      <tr key={id} className={revokedAt ? "is-off" : undefined}>
                        <th scope="row">{project.name}</th>
                        <td>
                          <code>parda_…{hint}</code>
                        </td>
                        <td>{formatDay(createdAt)}</td>
                        <td>
                          {revokedAt ? (
                            `Off since ${formatDay(revokedAt)}`
                          ) : (
                            <TurnOffButton id={id} name={project.name} />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </DashboardShell>
  );
}
