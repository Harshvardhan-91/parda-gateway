"use client";

import { usePathname } from "next/navigation";

const PAGES = [
  { href: "/", name: "Overview" },
  { href: "/run", name: "Run the gateway" },
  { href: "/sdk", name: "SDK" },
  { href: "/api", name: "HTTP API" },
  { href: "/privacy", name: "Privacy" },
] as const;

export function Sidebar() {
  const path = usePathname();

  return (
    <aside className="sidebar">
      <p>Docs</p>
      <nav>
        {PAGES.map(({ href, name }) => (
          <a key={href} href={href} aria-current={path === href ? "page" : undefined}>
            {name}
          </a>
        ))}
      </nav>
    </aside>
  );
}
