"use client";

import { usePathname } from "next/navigation";

const PAGES = [
  { href: "/", name: "Overview" },
  { href: "/run", name: "Run the gateway" },
  { href: "/sdk", name: "SDK" },
  { href: "/api", name: "HTTP API" },
  { href: "/privacy", name: "Privacy" },
] as const;

export function Pager() {
  const path = usePathname();
  const index = PAGES.findIndex((page) => page.href === path);
  if (index < 0) return null;

  const previous = PAGES[index - 1];
  const next = PAGES[index + 1];

  return (
    <nav className="pager" aria-label="Docs pages">
      {previous ? (
        <a href={previous.href}>
          <span>Previous</span>
          <strong>{previous.name}</strong>
        </a>
      ) : (
        <span />
      )}
      {next ? (
        <a className="pager-next" href={next.href}>
          <span>Next</span>
          <strong>{next.name}</strong>
        </a>
      ) : (
        <span />
      )}
    </nav>
  );
}
