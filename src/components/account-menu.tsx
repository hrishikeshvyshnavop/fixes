"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { CreditCard, Ellipsis, LogOut, Settings, SlidersHorizontal, Users } from "lucide-react";
import { ThemeSegmented } from "@/app/theme-toggle";
import { logout } from "@/app/auth-actions";
import { savePrefs } from "@/app/settings-actions";

const row =
  "flex h-9 w-full items-center justify-between gap-3 rounded-md px-2.5 text-left text-[13px] font-medium outline-none focus:bg-accent focus:text-accent-foreground";

/**
 * The profile row at the bottom of the sidebar. Opens an account menu upwards: who you are, settings,
 * an inline Theme switch, links, and Log out.
 */
export function AccountMenu({ name, email, avatar }: { name: string; email: string; avatar: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const wrap = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    menu.current?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const items = () => Array.from(menu.current?.querySelectorAll<HTMLElement>("[data-mi]") ?? []);
  const onKey = (e: React.KeyboardEvent) => {
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      list[(i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    } else if (e.key === "Tab" && !menu.current?.querySelector("[role=radiogroup]")?.contains(document.activeElement)) setOpen(false);
  };
  const close = () => setOpen(false);

  return (
    <div ref={wrap} className="relative">
      {open && (
        <div
          ref={menu}
          role="menu"
          aria-label="Account"
          tabIndex={-1}
          onKeyDown={onKey}
          onPointerMove={(e) => {
            const item = (e.target as Element).closest<HTMLElement>("[data-mi]");
            if (item && document.activeElement !== item) item.focus({ preventScroll: true });
          }}
          onPointerLeave={() => menu.current?.focus({ preventScroll: true })}
          className="dd-in absolute right-0 bottom-[calc(100%+6px)] left-0 z-50 origin-bottom overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg outline-none"
        >
          <div className="flex items-center gap-3 border-b border-border px-3.5 py-3">
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-[13px] font-semibold">{name}</div>
              <div className="mt-0.5 truncate text-xs text-muted-foreground">{email}</div>
            </div>
            <Link
              href="/settings/profile"
              data-mi
              role="menuitem"
              onClick={close}
              title="Settings"
              aria-label="Settings"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus:bg-accent focus:text-foreground"
            >
              <Settings size={16} strokeWidth={1.75} />
            </Link>
          </div>

          <div className="p-1.5">
            <div className={`${row} cursor-default focus:bg-transparent`}>
              Theme
              <ThemeSegmented onPick={(t) => start(() => savePrefs({ theme: t }).then(() => undefined))} />
            </div>
            <Link href="/settings/preferences" data-mi role="menuitem" onClick={close} className={row}>
              Preferences <SlidersHorizontal size={16} strokeWidth={1.75} className="text-muted-foreground" />
            </Link>
            <Link href="/workspace/members" data-mi role="menuitem" onClick={close} className={row}>
              Members <Users size={16} strokeWidth={1.75} className="text-muted-foreground" />
            </Link>
            <Link href="/workspace/billing" data-mi role="menuitem" onClick={close} className={row}>
              Billing <CreditCard size={16} strokeWidth={1.75} className="text-muted-foreground" />
            </Link>
            <form action={logout}>
              <button data-mi role="menuitem" className={row}>
                Log out <LogOut size={16} strokeWidth={1.75} className="text-muted-foreground" />
              </button>
            </form>
          </div>
        </div>
      )}

      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`group flex w-full min-w-0 items-center gap-2 rounded-md px-1 py-1 text-left transition-colors hover:bg-sidebar-accent ${
          open ? "bg-sidebar-accent" : ""
        }`}
      >
        {avatar}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[13px] font-medium">{name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">{email}</span>
        </span>
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground group-hover:text-foreground">
          <Ellipsis size={14} />
        </span>
      </button>
    </div>
  );
}
