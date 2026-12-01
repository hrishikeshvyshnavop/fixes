"use client";

import { useEffect, useSyncExternalStore } from "react";
import { MonitorIcon, MoonIcon, SunIcon } from "@/components/icons";

type Theme = "dark" | "light" | "system";
const ORDER: Theme[] = ["dark", "light", "system"];
const KEY = "theme";
const DEFAULT: Theme = "dark";

/** Runs before paint (inlined in <head>) so there's no flash of the wrong theme. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${KEY}")||"${DEFAULT}";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){document.documentElement.classList.add("dark")}})()`;

function apply(theme: Theme) {
  const dark =
    theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

function read(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" || t === "system" ? t : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

const ICON = { dark: MoonIcon, light: SunIcon, system: MonitorIcon };

// Every toggle on the page shares the stored value; this event tells them it changed.
const THEME_EVENT = "fixes:theme";
function subscribe(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(THEME_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export type { Theme };

/** Save and apply a theme (used by onboarding's style step). Every toggle on the page follows. */
export function setThemePreference(t: Theme) {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* storage blocked */
  }
  apply(t);
  window.dispatchEvent(new Event(THEME_EVENT));
}

/** The saved theme, read on the client, and a subscription to changes (for useSyncExternalStore). */
export const readTheme = read;
export const subscribeTheme = subscribe;

const SEGMENTS: { value: Theme; label: string; Icon: typeof SunIcon }[] = [
  { value: "system", label: "System", Icon: MonitorIcon },
  { value: "light", label: "Light", Icon: SunIcon },
  { value: "dark", label: "Dark", Icon: MoonIcon },
];

/** System / Light / Dark as a row of three icons (the account menu's Theme row). `onPick` also runs on each change. */
export function ThemeSegmented({ onPick }: { onPick?: (t: Theme) => void }) {
  const theme = useSyncExternalStore<Theme | null>(subscribe, read, () => null);

  // Track OS changes while in "system" mode.
  useEffect(() => {
    if (theme !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex items-center gap-0.5 rounded-full border border-border p-0.5">
      {SEGMENTS.map(({ value, label, Icon }) => {
        const on = theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={label}
            title={label}
            onClick={() => {
              setThemePreference(value);
              onPick?.(value);
            }}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
              on ? "bg-accent text-foreground shadow-xs ring-1 ring-border" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon size={13} />
          </button>
        );
      })}
    </div>
  );
}

/** Cycles Dark → Light → System. `compact` is an icon-only button sized like the sidebar footer's other buttons. */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  // null on the server / first paint, so the label doesn't mismatch during hydration.
  const theme = useSyncExternalStore<Theme | null>(subscribe, read, () => null);
  const setTheme = (t: Theme) => {
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* storage blocked */
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  // Track OS changes while in "system" mode.
  useEffect(() => {
    if (theme !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  const current = theme ?? DEFAULT;
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  const label = current[0].toUpperCase() + current.slice(1);
  const Icon = ICON[current];

  return (
    <button
      type="button"
      onClick={() => {
        setTheme(next);
        apply(next);
      }}
      title={`Theme: ${label} (click for ${next})`}
      aria-label={`Theme: ${label}. Switch to ${next}`}
      className={
        compact
          ? "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          : "inline-flex h-7 items-center gap-1.5 rounded-full border border-sidebar-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      }
    >
      <Icon size={compact ? 14 : 13} />
      {!compact && <span className={theme ? "" : "invisible"}>{label}</span>}
    </button>
  );
}
