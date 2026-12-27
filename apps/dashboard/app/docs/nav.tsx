"use client";

import { useEffect, useState } from "react";

/** Marks the section that is on screen. */
export function DocsNav({ sections }: { sections: readonly (readonly [string, string])[] }) {
  const [current, setCurrent] = useState(sections[0]?.[0] ?? "");

  useEffect(() => {
    const nodes = sections
      .map(([id]) => document.getElementById(id))
      .filter((node): node is HTMLElement => node !== null);
    if (nodes.length === 0) return;

    const seen = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.id, entry.intersectionRatio);
        const best = [...seen.entries()].sort((a, b) => b[1] - a[1])[0];
        if (best && best[1] > 0) setCurrent(best[0]);
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav>
      {sections.map(([id, name]) => (
        <a key={id} href={`#${id}`} aria-current={id === current ? "location" : undefined}>
          {name}
        </a>
      ))}
    </nav>
  );
}
