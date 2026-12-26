import type { ReactNode } from "react";

export function TopBar({ children }: { children: ReactNode }) {
  return (
    <header className="topbar">
      <a className="brand" href="/">
        <img src="/logo.svg" alt="" width={28} height={28} />
        <span>Parda Gateway</span>
      </a>
      <nav>{children}</nav>
    </header>
  );
}
