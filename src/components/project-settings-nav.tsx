"use client";

import { useEffect, useState } from "react";
import { Code2, Settings2, TriangleAlert, Users } from "lucide-react";

const ICONS = { install: Code2, general: Settings2, members: Users, danger: TriangleAlert } as const;

export type ProjectSection = { id: keyof typeof ICONS; label: string; hint?: string; tone?: "ok" | "warn" | "idle" };

/**
 * Left-hand list of the project settings sections (a row of tabs on narrow screens).
 * The whole page stays one scroll, so `#install` / `#members` links keep working; the nav follows along.
 */
export function ProjectSettingsNav({ sections }: { sections: ProjectSection[] }) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const fromHash = () => {
      const h = location.hash.slice(1);
      if (sections.some((s) => s.id === h)) setActive(h as ProjectSection["id"]);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);

    // Highlight the section whose top has most recently scrolled past the upper part of the view.
    const els = sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = els.find((el) => seen.get(el.id));
        if (first) setActive(first.id as ProjectSection["id"]);
      },
      { rootMargin: "-10% 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      window.removeEventListener("hashchange", fromHash);
    };
  }, [sections]);

  return (
    <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-border px-4 py-2 md:w-56 md:flex-col md:gap-px md:overflow-visible md:border-r md:border-b-0 md:px-3 md:py-5">
      <div className="hidden px-2 pb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase md:block">Project</div>
      {sections.map(({ id, label, hint, tone }) => {
        const Icon = ICONS[id];
        const on = active === id;
        return (
          <a
            key={id}
            href={`#${id}`}
            onClick={() => setActive(id)}
            aria-current={on ? "location" : undefined}
            className={`flex h-8 shrink-0 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium whitespace-nowrap transition-colors ${
              on ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            } ${id === "danger" && !on ? "hover:text-destructive" : ""}`}
          >
            <Icon size={15} strokeWidth={1.75} />
            {label}
            {(hint || tone) && (
              <span className="ml-auto flex items-center gap-1.5 pl-2 text-xs font-normal text-muted-foreground">
                {hint}
                {tone && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${tone === "ok" ? "bg-emerald-500" : tone === "warn" ? "bg-amber-500" : "border border-muted-foreground"}`}
                  />
                )}
              </span>
            )}
          </a>
        );
      })}
    </nav>
  );
}
