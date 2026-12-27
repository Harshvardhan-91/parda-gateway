import type { ReactNode } from "react";
import { signOut } from "@/app/login/actions";
import { TopBar } from "./top-bar";

const PAGES = [
  { name: "Usage", href: "/dashboard" },
  { name: "Keys", href: "/dashboard/keys" },
  { name: "Rules", href: "/dashboard/rules" },
];

/** The top bar and footer that every private page has. */
export function DashboardShell({
  page,
  footer,
  children,
}: {
  page: string;
  footer: string;
  children: ReactNode;
}) {
  return (
    <>
      <TopBar>
        {PAGES.map(({ name, href }) => (
          <a key={name} href={href} aria-current={name === page ? "page" : undefined}>
            {name}
          </a>
        ))}
        <a href="/docs">Docs</a>
        <a href="/">Demo</a>
        <form action={signOut}>
          <button>Sign out</button>
        </form>
      </TopBar>
      <main className="dashboard">{children}</main>
      <footer>{footer}</footer>
    </>
  );
}

export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel notice">
      <h2>{title}</h2>
      <p>{children}</p>
    </section>
  );
}

/** Says how to fix the database, or shows nothing if it works. */
export function DatabaseNotice({ problem }: { problem: unknown }) {
  if (problem === "no-database") {
    return (
      <Notice title="The database is not set up">
        Add <code>DATABASE_URL</code> from <code>.env.example</code> to your <code>.env</code>, run{" "}
        <code>pnpm db</code>, then restart <code>pnpm dev</code>.
      </Notice>
    );
  }
  if (problem === "offline") {
    return (
      <Notice title="The database did not answer">
        Start it with <code>pnpm db</code>, then reload this page.
      </Notice>
    );
  }
  return null;
}
