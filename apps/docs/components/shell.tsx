import type { ReactNode } from "react";
import { Pager } from "./pager";
import { Sidebar } from "./sidebar";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="topbar">
        <a className="brand" href="/">
          <img src="/logo.svg" alt="" width={28} height={28} />
          <span>Parda Gateway</span>
        </a>
        <p className="topbar-note">Documentation</p>
      </header>
      <div className="frame">
        <Sidebar />
        <main>
          {children}
          <Pager />
        </main>
      </div>
      <footer>The API key stays on your server. A browser would show it to everyone.</footer>
    </>
  );
}

export function Callout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="callout">
      <strong>{title}</strong>
      <p>{children}</p>
    </aside>
  );
}
