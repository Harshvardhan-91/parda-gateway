import { listProjects } from "@parda/database";
import type { Metadata } from "next";
import { DashboardShell, DatabaseNotice } from "@/components/dashboard-shell";
import { requireLogin } from "@/lib/auth";
import { getDatabase } from "@/lib/database";
import { RulesForm } from "./rules-form";

export const metadata: Metadata = { title: "Rules: Parda Gateway" };

const TYPES = [
  ["PAN", "PAN"],
  ["PHONE", "Phone"],
  ["AADHAAR", "Aadhaar"],
  ["EMAIL", "Email"],
  ["UPI", "UPI"],
  ["CARD", "Card"],
  ["NAME", "Name"],
  ["ADDRESS", "Address"],
] as const;

async function loadProjects() {
  const db = getDatabase();
  if (!db) return "no-database";
  try {
    return await listProjects(db);
  } catch {
    return "offline";
  }
}

export default async function Rules() {
  await requireLogin();
  const projects = await loadProjects();

  return (
    <DashboardShell page="Rules" footer="A type that is off reaches the AI model as the user wrote it.">
      <div className="dashboard-title">
        <h1>Rules</h1>
      </div>
      <DatabaseNotice problem={projects} />
      {typeof projects === "object" &&
        (projects.length === 0 ? (
          <section className="panel">
            <p>Make a key first. Each app can then choose what to hide.</p>
          </section>
        ) : (
          projects.map((project) => (
            <RulesForm
              key={project.id}
              id={project.id}
              name={project.name}
              hidden={project.hiddenTypes}
              types={TYPES}
            />
          ))
        ))}
    </DashboardShell>
  );
}
