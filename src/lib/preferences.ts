// Settings that follow a person everywhere: the dashboard and the widget on every site.
// Shared by server and client code.

export type ThemePref = "system" | "light" | "dark";
export type InboxFilterPref = "open" | "resolved" | "all";
/** A custom link someone added to their widget toolbar. */
export type ToolbarLink = { id: string; label: string; url: string };

export type Prefs = {
  /** Unset = each surface keeps its own default (dashboard dark, widget auto). */
  theme?: ThemePref;
  /** Single-key shortcuts (C, E, I, W, X, H) in the widget. Esc and Ctrl + . always work. */
  shortcuts: boolean;
  /** Show comment pins on the page when the widget loads. */
  showPins: boolean;
  /** Include resolved comments' pins. */
  showResolved: boolean;
  /** Which comments the widget's list opens on. */
  inboxFilter: InboxFilterPref;
  /** Items always shown on the widget's toolbar, in order (built-in ids or "link:<id>"). Unset = the default set. */
  toolbar?: string[];
  /** Custom links that can be pinned to the toolbar or opened from its menu. */
  links?: ToolbarLink[];
  /** How the widget's toolbar stacks its buttons. Unset = vertical (right edge, centred); horizontal sits bottom centre. */
  layout?: LayoutPref;
};

export type LayoutPref = "vertical" | "horizontal";
const LAYOUTS: LayoutPref[] = ["vertical", "horizontal"];

export const DEFAULT_PREFS: Prefs = { shortcuts: true, showPins: true, showResolved: false, inboxFilter: "open" };

const THEMES: ThemePref[] = ["system", "light", "dark"];
const FILTERS: InboxFilterPref[] = ["open", "resolved", "all"];
const TOOL_ID = /^(?:[a-z]{2,16}|link:[A-Za-z0-9_-]{1,24})$/;

function validLinks(v: unknown): ToolbarLink[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: ToolbarLink[] = [];
  for (const x of v) {
    const l = (x ?? {}) as Record<string, unknown>;
    if (typeof l.id !== "string" || !/^[A-Za-z0-9_-]{1,24}$/.test(l.id) || typeof l.label !== "string" || typeof l.url !== "string") continue;
    const label = l.label.trim().slice(0, 40);
    let url: URL;
    try {
      url = new URL(l.url);
    } catch {
      continue;
    }
    if (!label || !/^https?:$/.test(url.protocol) || l.url.length > 500 || out.some((o) => o.id === l.id)) continue;
    out.push({ id: l.id, label, url: url.toString() });
  }
  return out.slice(0, 12);
}

function validToolbar(v: unknown, links: ToolbarLink[] | undefined): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const ids = v.filter((x): x is string => typeof x === "string" && TOOL_ID.test(x));
  return [...new Set(ids)].filter((id) => !id.startsWith("link:") || links?.some((l) => `link:${l.id}` === id)).slice(0, 16);
}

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
    ...toolbarPrefs(r),
    ...(LAYOUTS.includes(r.layout as LayoutPref) ? { layout: r.layout as LayoutPref } : {}),
  };
}

function toolbarPrefs(r: Record<string, unknown>): Pick<Prefs, "toolbar" | "links"> {
  const links = validLinks(r.links);
  const toolbar = validToolbar(r.toolbar, links);
  return { ...(toolbar ? { toolbar } : {}), ...(links ? { links } : {}) };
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
