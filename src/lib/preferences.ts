// Settings that follow a person everywhere: the dashboard and the widget on every site.
// Shared by server and client code.

export type ThemePref = "system" | "light" | "dark";
export type InboxFilterPref = "open" | "resolved" | "all";

export type Prefs = {
  /** Unset = each surface keeps its own default (dashboard dark, widget auto). */
  theme?: ThemePref;
  /** Single-key shortcuts (C, I, X, H) in the widget. Esc and Ctrl + . always work. */
  shortcuts: boolean;
  /** Show comment pins on the page when the widget loads. */
  showPins: boolean;
  /** Include resolved comments' pins. */
  showResolved: boolean;
  /** Which comments the widget's list opens on. */
  inboxFilter: InboxFilterPref;
};

export const DEFAULT_PREFS: Prefs = { shortcuts: true, showPins: true, showResolved: false, inboxFilter: "open" };

const THEMES: ThemePref[] = ["system", "light", "dark"];
const FILTERS: InboxFilterPref[] = ["open", "resolved", "all"];

/** Fill in defaults and drop anything unexpected. */
export function normalizePrefs(raw: unknown): Prefs {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const bool = (k: keyof Prefs) => (typeof r[k] === "boolean" ? (r[k] as boolean) : (DEFAULT_PREFS[k] as boolean));
  return {
    ...(THEMES.includes(r.theme as ThemePref) ? { theme: r.theme as ThemePref } : {}),
    shortcuts: bool("shortcuts"),
    showPins: bool("showPins"),
    showResolved: bool("showResolved"),
    inboxFilter: FILTERS.includes(r.inboxFilter as InboxFilterPref) ? (r.inboxFilter as InboxFilterPref) : DEFAULT_PREFS.inboxFilter,
  };
}

/** Merge a partial update from a client into the stored prefs, validating each field. */
export function mergePrefs(current: unknown, patch: unknown): Prefs {
  const p = patch && typeof patch === "object" ? (patch as Record<string, unknown>) : {};
  const cur = normalizePrefs(current);
  const next = normalizePrefs({ ...cur, ...p });
  // An invalid theme in the patch shouldn't wipe a valid stored one.
  if ("theme" in p && !next.theme && cur.theme) next.theme = cur.theme;
  return next;
}
