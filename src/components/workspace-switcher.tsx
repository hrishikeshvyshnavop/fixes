"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, ChevronsUpDown, Loader2, Settings, Users } from "lucide-react";
import { switchWorkspace } from "@/app/settings-actions";
import { Logo } from "./logo";

type Ws = { id: string; name: string; slug: string; role: "owner" | "member" };

/** Letter tile for a workspace, tinted from its id so each one is easy to tell apart. */
function Tile({ ws, size = 22 }: { ws: Pick<Ws, "id" | "name">; size?: number }) {
  const h = [...ws.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-md font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.48, background: `oklch(0.6 0.13 ${h})` }}
    >
      {ws.name.trim().charAt(0).toUpperCase() || "W"}
    </span>
  );
}

/**
 * Workspace name at the top of the sidebar; opens a menu (shadcn DropdownMenu style) to switch workspaces.
 */
export function WorkspaceSwitcher({ current, workspaces }: { current: Ws | null; workspaces: Ws[] }) {
  const [open, setOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, start] = useTransition();
  const wrap = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // Focus the current workspace (or the first item), like a native menu.
    const items = menu.current?.querySelectorAll<HTMLElement>("[role^=menuitem]");
    (menu.current?.querySelector<HTMLElement>("[aria-checked=true]") ?? items?.[0])?.focus();
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const onKey = (e: React.KeyboardEvent) => {
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      items[e.key === "Home" ? 0 : items.length - 1]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    } else if (e.key === "Tab") setOpen(false);
  };

  const pick = (ws: Ws) => {
    if (ws.id === current?.id) return setOpen(false);
    setPendingId(ws.id);
    start(async () => {
      await switchWorkspace(ws.id);
      setPendingId(null);
      setOpen(false);
    });
  };

  const name = current?.name ?? "Fixes";
  return (
    <div ref={wrap} className="relative min-w-0 flex-1">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={`${name} · Switch workspace`}
        className={`-ml-1.5 flex h-8 max-w-full min-w-0 items-center gap-2 rounded-md px-1.5 text-sm font-semibold transition-colors hover:bg-sidebar-accent ${
          open ? "bg-sidebar-accent" : ""
        }`}
      >
        {current ? <Tile ws={current} /> : <Logo size={22} className="shadow-none" />}
        <span className="truncate">{name}</span>
        <ChevronsUpDown size={14} className="shrink-0 text-muted-foreground" />
      </button>

      {open && (
        <div
          ref={menu}
          role="menu"
          aria-label="Workspaces"
          tabIndex={-1}
          onKeyDown={onKey}
          // Like shadcn: the item under the pointer takes focus, so only one row is ever highlighted.
          onPointerMove={(e) => {
            const item = (e.target as Element).closest<HTMLElement>("[role^=menuitem]");
            if (item && document.activeElement !== item) item.focus({ preventScroll: true });
          }}
          onPointerLeave={() => menu.current?.focus({ preventScroll: true })}
          className="absolute top-[calc(100%+4px)] left-0 z-50 w-60 origin-top-left rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md outline-none dd-in"
        >
          <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Workspaces</div>
          {workspaces.map((ws) => {
            const on = ws.id === current?.id;
            return (
              <button
                key={ws.id}
                type="button"
                role="menuitemradio"
                aria-checked={on}
                disabled={!!pendingId}
                onClick={() => pick(ws)}
                className="flex h-9 w-full items-center gap-2 rounded-sm px-2 text-left text-[13px] outline-none focus:bg-accent focus:text-accent-foreground disabled:opacity-60"
              >
                <Tile ws={ws} size={20} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{ws.name}</span>
                </span>
                <span className="text-[11px] text-muted-foreground">{ws.role === "owner" ? "Owner" : "Member"}</span>
                <span className="flex w-4 justify-center">
                  {pendingId === ws.id ? <Loader2 size={14} className="animate-spin" /> : on && <Check size={14} />}
                </span>
              </button>
            );
          })}
          <div role="separator" className="-mx-1 my-1 h-px bg-border" />
          <Link
            href="/settings/workspace"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex h-8 items-center gap-2 rounded-sm px-2 text-[13px] outline-none focus:bg-accent focus:text-accent-foreground"
          >
            <Settings size={14} className="text-muted-foreground" /> Workspace settings
          </Link>
          <Link
            href="/workspace/members"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex h-8 items-center gap-2 rounded-sm px-2 text-[13px] outline-none focus:bg-accent focus:text-accent-foreground"
          >
            <Users size={14} className="text-muted-foreground" /> Members
          </Link>
        </div>
      )}
    </div>
  );
}
