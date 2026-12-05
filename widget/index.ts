import { toJpeg } from "html-to-image";
import { selectorFor } from "./selector";
import { CSS } from "./styles";
import { ICON, type IconName } from "./icons";

/*
 * Embed:
 *   <script src="https://YOUR_HOST/widget.js" data-key="pk_xxx" async></script>
 * Optional: data-api="https://api.host" (defaults to the script's origin)
 */

type Reaction = { emoji: string; count: number; mine: boolean; names: string[] };
type AgentAction = "commit" | "push" | "commit_push";
type AgentRequest = {
  id: string;
  action: AgentAction;
  message: string;
  status: "pending" | "in_progress" | "done" | "failed";
  result: string | null;
  authorName: string;
  createdAt: string;
  updatedAt: string;
};
type Attachment = { id: string; name: string; mime: string; size: number };
/** A file picked in a comment/reply box: uploading, uploaded (id) or failed (error). */
type Upload = { local: number; name: string; mime: string; size: number; id?: string; error?: string; preview?: string };
type Reply = {
  id: string;
  attachments?: Attachment[];
  commentId: string;
  body: string;
  authorName: string;
  authorId: string | null;
  authorAvatarUrl?: string | null;
  editedAt: string | null;
  createdAt: string;
  reactions: Reaction[];
};
type Thread = {
  id: string;
  attachments?: Attachment[];
  number: number;
  pageUrl: string;
  fullUrl: string;
  selector: string;
  offsetX: number;
  offsetY: number;
  pageX: number;
  pageY: number;
  body: string;
  authorName: string;
  authorId: string | null;
  authorAvatarUrl?: string | null;
  editedAt: string | null;
  status: "open" | "resolved";
  meta: { quote?: string; element?: string; elementText?: string; area?: Area; change?: QuickChange };
  /** "working" while an AI assistant is on it (set over MCP), with its note. */
  agentStatus?: "working" | null;
  agentNote?: string | null;
  createdAt: string;
  hasScreenshot: boolean;
  reactions: Reaction[];
  replies: Reply[];
};
// Settings synced to the person's account (same as the dashboard's Settings → Preferences).
type ToolbarLink = { id: string; label: string; url: string };
type Prefs = {
  theme?: "system" | "light" | "dark";
  shortcuts: boolean;
  showPins: boolean;
  showResolved: boolean;
  inboxFilter: "open" | "resolved" | "all";
  toolbar?: string[]; // items always on the toolbar, in order; unset = DEFAULT_TOOLBAR
  links?: ToolbarLink[];
  layout?: "vertical" | "horizontal"; // unset = vertical
};
type Me = { id: string; name: string; email: string; role: "owner" | "member"; avatarUrl?: string | null; prefs?: Prefs };
type Member = { id: string; name: string; email: string; avatarUrl?: string | null };
type Anchor = { selector: string; offsetX: number; offsetY: number; pageX: number; pageY: number };
/** A quick edit made on the page: new text for an element, or a request to remove it. */
type QuickChange = { kind: "text"; before: string; after: string } | { kind: "delete"; text?: string };
/** Size (px) of a dragged-out area; the anchor point is its top-left corner. */
type Area = { w: number; h: number };
type Details = { label: string; size: string; text: string };
type Draft = Anchor & {
  details: Details;
  quote?: string;
  screenshot?: Promise<string | null>; // started on send (or when details open), never while typing
  shotAt: { x: number; y: number; w: number; h: number; sx: number; sy: number }; // area + scroll at click time
  shot?: string | null; // resolved screenshot, for the preview
  noShot?: boolean; // user turned the screenshot off
  showDetails?: boolean; // element details expanded in the composer
  area?: Area; // set when the comment is on a dragged-out area rather than a single point
  change?: QuickChange; // set when the comment is a quick edit
};
type Pos = { h: "left" | "right"; x: number; v: "top" | "bottom"; y: number };

const REACTIONS = ["👍", "❤️", "😄", "🎉", "👀", "🚀", "✅", "🔥"];
const THREAD_PARAM = "fixes_thread";

(function init() {
  const w = window as unknown as { __fbWidget?: boolean };
  if (w.__fbWidget) return;
  w.__fbWidget = true;

  const script =
    (document.currentScript as HTMLScriptElement | null) ??
    document.querySelector<HTMLScriptElement>("script[data-key][src*='widget']");
  const KEY = script?.dataset.key;
  if (!KEY) {
    console.warn("[feedback] widget.js is missing data-key");
    return;
  }
  const API = (script?.dataset.api ?? new URL(script!.src).origin).replace(/\/$/, "");
  const TOKEN_KEY = `fb_widget_token:${KEY}`;
  const POS_KEY = "fb_widget_pos";
  const EDGE = 8;

  // ---------- storage ----------
  const store = {
    get(k: string) {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    set(k: string, v: string | null) {
      try {
        if (v === null) localStorage.removeItem(k);
        else localStorage.setItem(k, v);
      } catch {
        /* storage blocked */
      }
    },
  };
  const loadPos = (): Pos | null => {
    try {
      const p = JSON.parse(store.get(POS_KEY) ?? "null");
      if (p && (p.h === "left" || p.h === "right") && (p.v === "top" || p.v === "bottom") && Number.isFinite(p.x) && Number.isFinite(p.y))
        return p;
    } catch {
      /* bad JSON */
    }
    return null; // null = centred at the bottom
  };

  // ---------- state ----------
  let me: Me | null = null;
  let project: { id?: string; name: string; prefix: string } | null = null;
  let all: Thread[] = []; // every thread in the project (inbox); this page's are filtered from it
  let members: Member[] = [];
  let commenting = false;
  let showPins = true;
  let showResolvedPins = false;
  let inbox = false;
  let inboxScope: "page" | "all" = "page";
  let inboxFilter: "open" | "resolved" | "all" = "open";
  let inboxMenu = false; // show/sort dropdown
  let inboxSearch: string | null = null; // null = search box closed
  let activeId: string | null = null;
  let draft: Draft | null = null;
  let editing: string | null = null; // comment/reply id being edited
  let reactFor: string | null = null; // id whose emoji palette is open
  let accountMenu = false; // the docked pill's menu panel
  let menuQuery = "";
  let menuIndex = 0;
  // Share view inside the menu panel.
  type Access = {
    members: { id: string; name: string; email: string; avatarUrl: string | null; role: "owner" | "member" }[];
    invites: { id: string; email: string; expiresAt: string; canRevoke: boolean }[];
    join?: { enabled: boolean; token?: string; canManage: boolean }; // anyone with the link can join
  };
  type MenuView = "actions" | "share" | "settings" | "size";
  let menuView: MenuView = "actions";
  let scrolledMenuView: MenuView | null = null; // the menu view whose scroll position render() keeps
  let prefs: Prefs = { shortcuts: true, showPins: true, showResolved: false, inboxFilter: "open" };
  let access: Access | null = null;
  let shareResult: { ok: boolean; text: string; link?: string } | null = null;
  const JOIN_KEY = `fb_join:${KEY}`; // join-link token waiting for sign-in
  const HIDDEN_KEY = `fb_hidden:${KEY}`;
  let tbHidden = store.get(HIDDEN_KEY) === "1"; // Ctrl+. hides the whole widget
  let inspecting = false; // CSS inspector mode
  let inspected: Element | null = null; // element pinned in the inspector
  let peekHidden = ""; // latest activity time the unread preview was dismissed at
  let signingIn = false;
  let toast = "";
  let toastTimer = 0;
  let selBubble: { rect: DOMRect; range: Range } | null = null;
  let mention: { key: string; start: number; query: string; index: number } | null = null;
  const texts: Record<string, string> = {}; // unsent text per box, survives re-renders
  const errors: Record<string, string> = {};
  let busy: Record<string, boolean> = {};
  let agentOpen = false; // the "Commit" panel (requests to the AI assistant)
  // An AI assistant watching this project's comments over MCP (watch_feedback), and when it last checked in.
  let agent: { name: string; seenAt: string } | null = null;
  let lastLoad = 0;
  // Quick edit: pick an element, then change its text or mark it for removal; the change becomes a comment.
  let quickEdit = false;
  let qe: { el: HTMLElement; phase: "menu" | "text"; html: string; before: string } | null = null;
  let qeBarEl: HTMLElement | null = null;
  // The page shows a quick edit while its comment is being written; undone once it's sent or dropped.
  let qeRestore: { d: Draft; undo: () => void } | null = null;
  let agentRequests: AgentRequest[] | null = null;
  let agentTimer = 0;
  const uploads: Record<string, Upload[]> = {}; // files picked per box, survive re-renders
  let uploadSeq = 0;
  let pos = loadPos();
  peekHidden = store.get(`fb_peek:${KEY}`) ?? "";
  let lastUrl = location.href;

  // ---------- DOM ----------
  const host = document.createElement("div");
  for (const type of ["keydown", "keyup", "keypress"])
    host.addEventListener(type, (e) => {
      const t = e.composedPath()[0];
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) e.stopPropagation();
    });
  host.setAttribute("data-feedback-widget", "");
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = CSS;
  const root = document.createElement("div");
  root.className = "root";
  shadow.append(style, root);

  // Appearance: Auto (dark toolbar, cards follow the OS), Light or Dark. Remembered per browser.
  type Theme = "auto" | "light" | "dark";
  const THEME_KEY = "fb_widget_theme";
  let theme: Theme = ((): Theme => {
    const t = store.get(THEME_KEY);
    return t === "light" || t === "dark" ? t : "auto";
  })();
  const applyTheme = () => {
    root.classList.toggle("light", theme === "light");
    root.classList.toggle("dark", theme === "dark");
  };
  applyTheme();
  (document.body ?? document.documentElement).appendChild(host);

  // Geist, like the dashboard. Font faces must be declared on the page, not in the shadow root.
  if (!document.querySelector("link[data-fixes-font]")) {
    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href = "https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap";
    font.setAttribute("data-fixes-font", "");
    font.crossOrigin = "anonymous"; // lets the screenshot library read it
    document.head?.appendChild(font);
  }

  type Child = Node | string | null | false | undefined;
  const h = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
      else if (k === "className") el.className = String(v);
      else if (v !== undefined && v !== false && v !== null) el.setAttribute(k, v === true ? "" : String(v));
    }
    for (const c of children) if (c) el.append(c);
    return el;
  };
  const icon = (name: IconName) => {
    const s = document.createElement("span");
    s.style.display = "contents";
    s.innerHTML = ICON[name]; // static, trusted markup
    return s;
  };
  const iconBtn = (name: IconName, title: string, onclick: (e: Event) => void, cls = "") =>
    h("button", { className: `icon-btn ${cls}`, title, "aria-label": title, onclick }, icon(name));
  /** Every panel's close button: same size, pinned to the panel's top-right corner (see .panel-x). */
  const closeBtn = (title: string, onclick: (e: Event) => void) => iconBtn("x", title, onclick, "panel-x");

  const highlight = h("div", { className: "highlight" });
  const inspectHL = h("div", { className: "highlight pinned" });
  const hlLabel = h("div", { className: "hl-label mono" });
  const areaBox = h("div", { className: "area-box" }); // area being dragged out, or the open comment's area
  // While commenting or inspecting, a transparent layer over the whole page takes every click, so any
  // spot can be picked: iframes, overlays with pointer-events: none, and elements whose own handlers
  // would swallow the click. The page element underneath is found with elementsFromPoint.
  const catcher = h("div", { className: "catcher" });
  highlight.style.display = hlLabel.style.display = "none";

  // ---------- helpers ----------
  const ago = (iso: string) => {
    const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)}m`;
    if (s < 86400) return `${Math.floor(s / 3600)}h`;
    if (s < 86400 * 30) return `${Math.floor(s / 86400)}d`;
    return new Date(iso).toLocaleDateString();
  };
  const hue = (s: string) => {
    let n = 0;
    for (const ch of s) n = (n * 31 + ch.charCodeAt(0)) % 360;
    return n;
  };
  const initials = (name: string) =>
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "?";
  // Profile photo when there is one (uploaded photos are served by the Fixes host), else initials.
  const photoUrl = (url?: string | null) => (!url ? null : url.startsWith("/") ? API + url : /^https:\/\//.test(url) ? url : null);
  const avatar = (name: string, size = 24, url?: string | null) => {
    const a = h("span", { className: "avatar", title: name }, initials(name));
    a.style.background = `hsl(${hue(name)} 45% 45%)`;
    if (size !== 24) Object.assign(a.style, { width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.4)}px` });
    const src = photoUrl(url);
    if (src) {
      const img = h("img", { src, alt: "", referrerpolicy: "no-referrer" });
      img.addEventListener("error", () => img.remove());
      a.append(img);
    }
    return a;
  };
  const normalisePage = (url: string) => {
    try {
      const u = new URL(url);
      return u.origin + (u.pathname.replace(/\/$/, "") || "/");
    } catch {
      return url;
    }
  };
  const pathOf = (url: string) => {
    try {
      const u = new URL(url);
      return u.pathname || "/";
    } catch {
      return url;
    }
  };
  const threadLink = (t: Thread) => {
    const u = new URL(t.fullUrl);
    u.searchParams.set(THREAD_PARAM, t.id);
    return u.toString();
  };
  const label = (t: Thread) => (project ? `${project.prefix}-${t.number}` : `#${t.number}`);
  const pageThreads = () => all.filter((t) => t.pageUrl === normalisePage(location.href));
  const findThread = (id: string | null) => (id ? all.find((t) => t.id === id) ?? null : null);
  const canDelete = (authorId: string | null) => !!me && (authorId === me.id || me.role === "owner");

  const openTab = (url: string) => window.open(url, "_blank", "noopener");

  function setHidden(hide: boolean) {
    tbHidden = hide;
    store.set(HIDDEN_KEY, hide ? "1" : null);
    if (hide) {
      accountMenu = commenting = inspecting = inbox = false;
      inspected = null;
      draft = null;
      activeId = null;
      highlight.style.display = hlLabel.style.display = "none";
    }
    flash(hide ? "Toolbar hidden. Press Ctrl + . to bring it back." : "Toolbar is back", hide ? 4000 : 1800);
  }

  function flash(msg: string, ms = 2600) {
    toast = msg;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast = "";
      render();
    }, ms);
    render();
  }

  // ---------- unread (per browser, per user) ----------
  const seenKey = () => `fb_seen:${KEY}:${me?.id ?? ""}`;
  let seen: Record<string, string> = {};
  const loadSeen = () => {
    try {
      seen = JSON.parse(store.get(seenKey()) ?? "{}") ?? {};
    } catch {
      seen = {};
    }
  };
  const lastActivity = (t: Thread) => {
    const last = t.replies[t.replies.length - 1];
    return last ? { at: last.createdAt, by: last.authorId } : { at: t.createdAt, by: t.authorId };
  };
  const isUnread = (t: Thread) => {
    if (!me) return false;
    if (seen[t.id] === "!") return true; // marked unread by hand
    const a = lastActivity(t);
    return a.by !== me.id && (seen[t.id] ?? "") < a.at;
  };
  const markUnread = (t: Thread) => {
    seen[t.id] = "!";
    store.set(seenKey(), JSON.stringify(seen));
  };
  const markSeen = (...ts: Thread[]) => {
    for (const t of ts) seen[t.id] = lastActivity(t).at;
    store.set(seenKey(), JSON.stringify(seen));
  };

  // ---------- API ----------
  async function api<T>(path: string, init?: RequestInit): Promise<T> {
    const token = store.get(TOKEN_KEY);
    const res = await fetch(API + path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && token) signedOut("Your session ended. Sign in again to comment.");
    if (!res.ok) throw Object.assign(new Error(data.error ?? `Request failed (${res.status})`), { status: res.status });
    return data as T;
  }

  let loading = false;
  async function load() {
    if (loading) return;
    loading = true;
    try {
      const q = new URLSearchParams({ key: KEY!, url: location.href, scope: "all" });
      lastLoad = Date.now();
      const data = await api<{ comments: Thread[]; user: Me | null; project?: { name: string; prefix: string }; agent?: { name: string; seenAt: string } | null }>(
        `/api/widget/comments?${q}`,
      );
      agent = data.agent ?? null;
      if (!data.user && store.get(TOKEN_KEY)) return signedOut("Your session ended. Sign in again to comment.");
      const wasSignedOut = !me;
      me = data.user;
      project = data.project ?? null;
      all = data.comments;
      if (me && wasSignedOut) {
        loadSeen();
        loadMembers();
        if (me.prefs) applyPrefs(me.prefs);
      }
      openFromUrl();
      inviteLanding();
      render();
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 403 || status === 404) setupProblem(status);
      else console.warn("[feedback]", e);
    } finally {
      loading = false;
    }
  }

  async function loadMembers() {
    try {
      members = (await api<{ members: Member[] }>(`/api/widget/members?key=${encodeURIComponent(KEY!)}`)).members;
    } catch {
      members = [];
    }
  }

  // Opened from an invite email: explain the next step once.
  function inviteLanding() {
    const u = new URL(location.href);
    const join = u.searchParams.get("fixes_join");
    if (!u.searchParams.has("fixes_invite") && !join) return;
    u.searchParams.delete("fixes_invite");
    u.searchParams.delete("fixes_join");
    history.replaceState(history.state, "", u.toString());
    lastUrl = location.href;
    if (join && !me) {
      // "Anyone with the link": keep the token for the sign-in popup and show the sign-in panel.
      store.set(JOIN_KEY, join);
      tbHidden = false;
      store.set(HIDDEN_KEY, null);
      accountMenu = true;
      menuView = "actions";
      return render(); // the sign-in panel explains the link
    }
    flash(me ? "You have access. Press C, then click anything to comment." : "You're invited! Sign in with Google to start commenting.", 6000);
  }

  // Opened from a "copy link" URL: jump to that thread once.
  function openFromUrl() {
    const u = new URL(location.href);
    const id = u.searchParams.get(THREAD_PARAM);
    if (!id) return;
    u.searchParams.delete(THREAD_PARAM);
    history.replaceState(history.state, "", u.toString());
    lastUrl = location.href;
    const t = findThread(id);
    if (t) focusThread(t);
    else flash("That comment was deleted or is on another page.");
  }

  function setupProblem(status: number) {
    const fix =
      status === 403
        ? `This site (${location.origin}) isn't in the project's Allowed origins. Add it in Fixes → project → Settings → Allowed origins (or use the "Allow" button on the Install card).`
        : `The project key "${KEY}" doesn't exist. Copy the snippet again from Fixes → project → Settings → Install.`;
    console.warn(`[Fixes] Widget disabled. ${fix}`);
    const local = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|0\.0\.0\.0|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|.+\.local)$/i.test(location.hostname);
    if (!local) return;
    const note = h(
      "div",
      { className: "setup", role: "status" },
      h("strong", {}, "Fixes widget is disabled"),
      h("p", {}, fix),
      h("button", { className: "close", title: "Dismiss", onclick: () => note.remove() }, "×"),
    );
    root.append(note);
  }

  // ---------- sign-in (Google, invited members only) ----------
  // The popup runs on the Fixes domain, signs in with Google and checks the invite. The widget
  // polls for the result with a one-time nonce instead of relying on window.opener, which
  // Google's sign-in pages can cut off.
  function signedOut(message = "") {
    store.set(TOKEN_KEY, null);
    me = null;
    all = [];
    members = [];
    commenting = inbox = accountMenu = false;
    draft = null;
    activeId = editing = reactFor = null;
    if (message) flash(message);
    else render();
  }

  let pollTimer = 0;
  function stopSignIn() {
    clearTimeout(pollTimer);
    signingIn = false;
  }

  function signIn() {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    const nonce = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const join = store.get(JOIN_KEY);
    const q = new URLSearchParams({ key: KEY!, origin: location.origin, nonce, ...(join ? { join } : {}) });
    const pw = 480;
    const ph = 640;
    const popup = window.open(
      `${API}/widget/auth?${q}`,
      "fixes-sign-in",
      `width=${pw},height=${ph},left=${Math.round(screenX + (outerWidth - pw) / 2)},top=${Math.round(screenY + (outerHeight - ph) / 2)}`,
    );
    if (!popup) return flash("Allow pop-ups for this site to sign in.");
    stopSignIn();
    signingIn = true;
    render();

    const deadline = Date.now() + 10 * 60_000;
    const poll = async () => {
      if (!signingIn) return;
      try {
        const res = await api<{ token: string | null; user?: Me }>("/api/widget/session", {
          method: "POST",
          body: JSON.stringify({ key: KEY, nonce }),
        });
        if (!signingIn) return;
        if (res.token && res.user) {
          stopSignIn();
          store.set(TOKEN_KEY, res.token);
          store.set(JOIN_KEY, null);
          accountMenu = false;
          me = null; // let load() treat it as a fresh sign-in
          commenting = true;
          await load();
          return flash(`Signed in as ${res.user.name}`);
        }
      } catch (e) {
        console.warn("[feedback] sign-in check failed", e);
      }
      if (Date.now() > deadline) {
        stopSignIn();
        return flash("Sign-in timed out. Try again.");
      }
      pollTimer = window.setTimeout(poll, 1500);
    };
    pollTimer = window.setTimeout(poll, 1500);
  }

  async function signOut() {
    accountMenu = false;
    try {
      await api("/api/widget/session", { method: "DELETE" });
    } catch {
      /* token already gone */
    }
    signedOut("Signed out");
  }

  // ---------- positioning ----------
  function pinPoint(c: Anchor) {
    let el: Element | null = null;
    try {
      el = document.querySelector(c.selector);
    } catch {
      /* invalid selector */
    }
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width || r.height) return { x: r.left + c.offsetX * r.width, y: r.top + c.offsetY * r.height };
    }
    return { x: c.pageX - scrollX, y: c.pageY - scrollY };
  }

  /** How far a pin has gone past the top/bottom of the screen: the open card moves by the same amount, so it scrolls away with it. */
  const offscreenBy = (y: number) => (y < 0 ? y : y > innerHeight ? y - innerHeight : 0);

  function placeCard(card: HTMLElement, x: number, y: number, areaW = 0) {
    const W = Math.min(340, innerWidth - 16);
    const H = card.offsetHeight || 300;
    // Keep clear of the inbox panel when it's open.
    const panel = inbox ? root.querySelector(".inbox")?.getBoundingClientRect() : null;
    const right = panel && panel.left > W + 24 ? panel.left - 8 : innerWidth - 8;
    let left = x + areaW + 24 + W > right ? Math.max(8, x - W - 16) : x + areaW + 24;
    if (left + W > right) left = Math.max(8, right - W);
    let top = Math.max(8, Math.min(y - 24, innerHeight - H - 8));
    // ...and of the toolbar.
    const tb = toolbarEl?.getBoundingClientRect();
    if (tb && left < tb.right && left + W > tb.left && top < tb.bottom && top + H > tb.top)
      top = tb.top > innerHeight / 2 ? Math.max(8, tb.top - H - 8) : Math.min(innerHeight - H - 8, tb.bottom + 8);
    card.style.left = `${left}px`;
    card.style.top = `${top + offscreenBy(y)}px`;
  }

  // ---------- move a pin to another element ----------
  let pinDrag: { t: Thread; el: HTMLElement; sx: number; sy: number; moved: boolean } | null = null;
  let pinDragged = false; // swallow the click that ends a drag
  const canMove = (t: Thread) => !!me && (t.authorId === me.id || me.role === "owner");

  function onPinDown(e: PointerEvent, t: Thread, el: HTMLElement) {
    if (e.button !== 0 || !canMove(t)) return;
    pinDrag = { t, el, sx: e.clientX, sy: e.clientY, moved: false };
  }
  function onPinMove(e: PointerEvent) {
    const d = pinDrag;
    if (!d) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
      d.moved = true;
      d.el.classList.add("dragging");
    }
    e.preventDefault();
    d.el.style.left = `${e.clientX}px`;
    d.el.style.top = `${e.clientY}px`;
    const target = targetAt(e.clientX, e.clientY);
    if (target && target !== document.documentElement && target !== document.body) {
      const r = target.getBoundingClientRect();
      Object.assign(highlight.style, { display: "block", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      hlLabel.replaceChildren(h("span", {}, `Move to ${describe(target).label}`));
      hlLabel.style.display = "flex";
      hlLabel.style.left = `${Math.max(4, r.left)}px`;
      hlLabel.style.top = `${r.top > 26 ? r.top - 24 : Math.min(innerHeight - 22, r.bottom + 4)}px`;
      if (!highlight.isConnected) root.append(highlight, hlLabel);
    }
  }
  function onPinUp(e: PointerEvent) {
    const d = pinDrag;
    pinDrag = null;
    if (!d?.moved) return;
    pinDragged = true;
    setTimeout(() => (pinDragged = false), 0);
    highlight.style.display = hlLabel.style.display = "none";
    document.documentElement.style.cursor = "";
    const target = targetAt(e.clientX, e.clientY) ?? document.body;
    const r = target.getBoundingClientRect();
    const move = {
      selector: selectorFor(target),
      offsetX: r.width ? Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) : 0,
      offsetY: r.height ? Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) : 0,
      pageX: e.clientX + scrollX,
      pageY: e.clientY + scrollY,
    };
    Object.assign(d.t, move); // move it right away; the server confirms in the background
    render();
    api(`/api/widget/comments/${d.t.id}`, { method: "PATCH", body: JSON.stringify({ key: KEY, move }) })
      .then(() => flash(`Moved ${label(d.t)}`))
      .catch((err) => {
        flash((err as Error).message);
        load();
      });
  }

  // ---------- drag a comment box out of the way (the comment itself stays where it's pinned) ----------
  type BoxTarget = { kind: "thread"; t: Thread } | { kind: "draft"; d: Draft };
  let boxDrag: { target: BoxTarget; card: HTMLElement; sx: number; sy: number; dx: number; dy: number; moved: boolean } | null = null;
  // Where the user dropped the open box; kept until a different box opens.
  let boxPos: { anchor: Anchor; left: number; top: number } | null = null;

  function onBoxDown(e: PointerEvent, target: BoxTarget, card: HTMLElement) {
    if (e.button !== 0) return;
    const el = e.composedPath()[0] as Element;
    // Typing, buttons, links and the message list keep working normally.
    if (el.closest?.("textarea, input, button, a, img, .card-body, .mentions, .c-details")) return;
    if (target.kind === "thread" && !el.closest?.(".card-head")) return;
    const r = card.getBoundingClientRect();
    boxDrag = { target, card, sx: e.clientX, sy: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
  }
  function onBoxMove(e: PointerEvent) {
    const d = boxDrag;
    if (!d) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
      d.moved = true;
      d.card.classList.add("dragging");
    }
    e.preventDefault();
    const r = d.card.getBoundingClientRect();
    d.card.style.left = `${clamp(e.clientX - d.dx, 8, innerWidth - r.width - 8)}px`;
    d.card.style.top = `${clamp(e.clientY - d.dy, 8, innerHeight - Math.min(r.height, 120) - 8)}px`;
  }
  function onBoxUp() {
    const d = boxDrag;
    boxDrag = null;
    if (!d?.moved) return;
    pinDragged = true; // swallow the click the browser fires when the drag ends over the page
    setTimeout(() => (pinDragged = false), 0);
    d.card.classList.remove("dragging");
    document.documentElement.style.cursor = "";
    boxPos = {
      anchor: d.target.kind === "thread" ? d.target.t : d.target.d,
      left: parseFloat(d.card.style.left) || 0,
      top: parseFloat(d.card.style.top) || 0,
    };
  }

  // ---------- panels (menu, unread preview, inbox, inspector) are part of the pill ----------
  // Grabbing a panel's header drags the whole toolbar, panel included, as one piece.
  const PANELS: Record<string, { panel: string; handle: string }> = {
    menu: { panel: ".cmd", handle: ".cmd-head" },
    peek: { panel: ".peek", handle: ".peek-head" },
    inbox: { panel: ".inbox", handle: ".inbox-head" },
    inspector: { panel: ".inspector", handle: ".ins-head, .ins-el" },
  };
  // Open panel's offset along the pill (top when vertical, left when horizontal), size and side, so re-renders don't jump.
  // flip: vertical → the panel opens to the pill's right; horizontal → it opens below the pill.
  const panelKeep: Record<string, { top: number; h: number; flip: boolean }> = {};

  function onPanelDown(e: PointerEvent) {
    if (e.button !== 0) return;
    const t = e.composedPath()[0] as Element;
    if (!t?.closest || t.closest("button, input, textarea, a, select")) return;
    for (const { panel, handle } of Object.values(PANELS)) {
      if (!t.closest(handle) || !t.closest(panel)) continue;
      startDrag(e);
      e.stopPropagation(); // the pill's own pointerdown would ignore a press inside a panel
      return;
    }
  }
  /** Forget the kept top/size of panels that have closed. */
  function placePanels() {
    for (const [key, { panel }] of Object.entries(PANELS)) {
      if (!root.querySelector(panel)) delete panelKeep[key];
    }
  }

  // ---------- movable toolbar ----------
  let toolbarEl: HTMLElement | null = null;
  // l/r/t/b: how far the toolbar plus its open panel reach past the pill's own box, so the pair stays on screen.
  // po: the open panel's top relative to the pill's top, so the panel moves with it.
  let drag: {
    sx: number; sy: number; left: number; top: number; w: number; h: number; moved: boolean;
    l: number; r: number; t: number; b: number; po: number | null;
  } | null = null;
  let suppressClick = false;
  const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), Math.max(min, max));

  function placeToolbar() {
    const el = toolbarEl;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.left = el.style.right = el.style.top = el.style.bottom = "";
    const hz = el.classList.contains("hz");
    if (!pos && hz) {
      // Horizontal default: centred along the bottom edge.
      el.style.left = `${Math.round((innerWidth - r.width) / 2)}px`;
      el.style.bottom = "16px";
    } else if (!pos) {
      // Vertical default: docked on the right edge, vertically centred.
      el.style.right = "16px";
      el.style.top = `${Math.round((innerHeight - r.height) / 2)}px`;
    } else {
      el.style[pos.h] = `${clamp(pos.x, EDGE, innerWidth - r.width - EDGE)}px`;
      el.style[pos.v] = `${clamp(pos.y, EDGE, innerHeight - r.height - EDGE)}px`;
    }
    // Panels open towards the middle of the screen, and stay inside the viewport vertically.
    const b = el.getBoundingClientRect();
    const cmd = el.querySelector<HTMLElement>(":scope > :is(.cmd, .peek, .inbox, .inspector):not(.leave)");
    const key = cmd && (cmd.classList.contains("cmd") ? "menu" : cmd.classList.contains("peek") ? "peek" : cmd.classList.contains("inbox") ? "inbox" : "inspector");
    // While a panel stays open (switching inbox tabs, filtering the menu, dragging) it keeps its side, its
    // top edge relative to the pill, and never shrinks below the size it opened at, so nothing jumps around.
    const keep = cmd && key && !cmd.classList.contains("enter") ? panelKeep[key] : undefined;
    if (hz) {
      // Horizontal: panels open above the pill (below it when it sits in the top half), centred on it.
      el.classList.remove("left");
      el.classList.toggle("top", keep ? keep.flip : b.top + b.height / 2 < innerHeight / 2);
      if (!cmd || !key) return;
      const below = el.classList.contains("top");
      const expanded = el.classList.contains("expanded");
      cmd.style.top = "";
      cmd.style.maxHeight = `${Math.max(160, Math.round((below ? innerHeight - b.top : b.bottom) - 12))}px`;
      cmd.style.minWidth = expanded ? `${Math.ceil(b.width) + 2}px` : "";
      if (keep) cmd.style.minHeight = `${Math.min(keep.h, parseFloat(cmd.style.maxHeight))}px`;
      const pw = cmd.offsetWidth;
      const ph = cmd.offsetHeight;
      let left = drag?.moved && drag.po !== null ? b.left + drag.po : keep ? keep.top : b.left + b.width / 2 - pw / 2;
      if (expanded) left = Math.min(Math.max(left, b.right + 1 - pw), b.left - 1); // the pill's row stays inside the panel
      left = clamp(left, 12, innerWidth - pw - 12);
      panelKeep[key] = { top: left, h: Math.max(keep?.h ?? 0, ph), flip: below };
      cmd.style.left = `${Math.round(left - b.left)}px`;
      cmd.style.setProperty("--pl", `${Math.round(b.left - left)}px`);
      cmd.style.setProperty("--pr", `${Math.round(left + pw - b.right)}px`);
      return;
    }
    el.classList.remove("top");
    el.classList.toggle("left", keep ? keep.flip : b.left + b.width / 2 < innerWidth / 2);
    if (cmd && key) {
      if (keep) cmd.style.minHeight = `${keep.h}px`;
      const ph = cmd.offsetHeight;
      const want = drag?.moved && drag.po !== null ? b.top + drag.po : keep ? keep.top : b.top + b.height / 2 - ph / 2;
      const top = clamp(want, 12, innerHeight - ph - 12);
      panelKeep[key] = { top, h: Math.max(keep?.h ?? 0, ph), flip: el.classList.contains("left") };
      cmd.style.top = `${Math.round(top - b.top)}px`;
      cmd.style.setProperty("--pt", `${Math.round(b.top - top)}px`);
      cmd.style.setProperty("--pb", `${Math.round(top + ph - b.bottom)}px`);
    }
  }

  function toPos(left: number, top: number, w: number, hgt: number): Pos {
    const leftSide = left + w / 2 < innerWidth / 2;
    const topSide = top + hgt / 2 < innerHeight / 2;
    return {
      h: leftSide ? "left" : "right",
      x: Math.round(leftSide ? left : innerWidth - left - w),
      v: topSide ? "top" : "bottom",
      y: Math.round(topSide ? top : innerHeight - top - hgt),
    };
  }

  function onDragStart(e: PointerEvent) {
    if (e.button !== 0 || !toolbarEl) return;
    if ((e.composedPath()[0] as Element)?.closest?.(".menu, .cmd, .peek, .inbox, .inspector")) return;
    startDrag(e);
  }
  function startDrag(e: PointerEvent) {
    if (!toolbarEl) return;
    const r = toolbarEl.getBoundingClientRect();
    const p = toolbarEl.querySelector<HTMLElement>(":scope > :is(.cmd, .peek, .inbox, .inspector):not(.leave)")?.getBoundingClientRect();
    drag = {
      sx: e.clientX, sy: e.clientY, left: r.left, top: r.top, w: r.width, h: r.height, moved: false,
      l: p ? Math.max(0, r.left - p.left) : 0,
      r: p ? Math.max(0, p.right - r.right) : 0,
      t: p ? Math.max(0, r.top - p.top) : 0,
      b: p ? Math.max(0, p.bottom - r.bottom) : 0,
      po: p ? (toolbarEl.classList.contains("hz") ? p.left - r.left : p.top - r.top) : null,
    };
  }
  function onDragMove(e: PointerEvent) {
    if (!drag || !toolbarEl) return;
    const dx = e.clientX - drag.sx;
    const dy = e.clientY - drag.sy;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      toolbarEl.classList.add("dragging");
    }
    e.preventDefault();
    pos = toPos(
      clamp(drag.left + dx, EDGE + drag.l, innerWidth - drag.w - drag.r - EDGE),
      clamp(drag.top + dy, EDGE + drag.t, innerHeight - drag.h - drag.b - EDGE),
      drag.w,
      drag.h,
    );
    placeToolbar();
  }
  function onDragEnd() {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    if (!moved) return;
    toolbarEl?.classList.remove("dragging");
    store.set(POS_KEY, JSON.stringify(pos));
    suppressClick = true;
    setTimeout(() => (suppressClick = false), 0);
    // Grabbing the menu's header takes focus away; give its search box back so typing keeps working.
    if (accountMenu) {
      autofocusKey = "menu";
      render();
    }
  }
  function resetPos() {
    pos = null;
    store.set(POS_KEY, null);
    placeToolbar();
  }

  // ---------- screenshot: page dimmed, picked element spotlighted ----------
  async function capture(rect: { x: number; y: number; w: number; h: number }): Promise<string | null> {
    try {
      const shot = await Promise.race([
        toJpeg(document.documentElement, {
          quality: 0.75,
          pixelRatio: 1,
          width: innerWidth,
          height: innerHeight,
          cacheBust: true,
          filter: (n) => n !== host,
          style: { transform: `translate(${-scrollX}px, ${-scrollY}px)` },
        }),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error("screenshot timeout")), 8000)),
      ]);
      const img = new Image();
      img.src = shot;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const pad = 4;
      const x = Math.max(0, rect.x - pad);
      const y = Math.max(0, rect.y - pad);
      const rw = Math.min(canvas.width - x, rect.w + pad * 2);
      const rh = Math.min(canvas.height - y, rect.h + pad * 2);
      // Black overlay everywhere except the element.
      ctx.beginPath();
      ctx.rect(0, 0, canvas.width, canvas.height);
      ctx.rect(x, y, rw, rh);
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fill("evenodd");
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ffffff";
      ctx.strokeRect(x, y, rw, rh);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#2563eb";
      ctx.strokeRect(x - 2, y - 2, rw + 4, rh + 4);
      return canvas.toDataURL("image/jpeg", 0.75);
    } catch (e) {
      console.warn("[feedback] screenshot failed", e);
      return null;
    }
  }

  // ---------- picking ----------
  /** An event on the widget's own UI. Events on the click-catching layer count as the page's. */
  const ownEvent = (e: Event) => {
    const path = e.composedPath();
    return path.includes(host) && !path.includes(catcher);
  };

  // The catcher sits over the page, so it does the scrolling itself: the innermost scrollable element
  // under the pointer that can still move that way (an inner panel, or <body> on sites that scroll
  // it), else the page. Leaving it to the browser failed on sites where <body> is the scroller: the
  // wheel over a fixed layer goes to the viewport, which can't scroll there.
  function canScroll(el: Element, dx: number, dy: number) {
    const cs = getComputedStyle(el);
    const y = /(auto|scroll|overlay)/.test(cs.overflowY) && (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1);
    const x = /(auto|scroll|overlay)/.test(cs.overflowX) && (dx < 0 ? el.scrollLeft > 0 : el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    return (dy !== 0 && y) || (dx !== 0 && x);
  }
  function scrollUnder(x: number, y: number, dx: number, dy: number) {
    const page = document.scrollingElement ?? document.documentElement;
    // "instant": on a scroller with scroll-behavior: smooth, each wheel tick would start a smooth scroll that the
    // next tick cancels, so the page barely moved.
    const by: ScrollToOptions = { left: dx, top: dy, behavior: "instant" };
    for (let el = targetAt(x, y); el && el !== page; el = el.parentElement) {
      if (canScroll(el, dx, dy)) return el.scrollBy(by);
    }
    window.scrollBy(by);
  }
  catcher.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey) return; // Ctrl + wheel and trackpad pinch zoom the page as usual
      e.preventDefault();
      const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      const dx = (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k;
      const dy = (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k;
      scrollUnder(e.clientX, e.clientY, dx, dy);
    },
    { passive: false },
  );
  // Touch screens: a one-finger swipe on the catcher scrolls too (a tap still picks).
  let touchAt: { x: number; y: number } | null = null;
  catcher.addEventListener("touchstart", (e) => {
    touchAt = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  });
  catcher.addEventListener(
    "touchmove",
    (e) => {
      if (!touchAt || e.touches.length !== 1) return;
      e.preventDefault();
      const t = e.touches[0];
      scrollUnder(t.clientX, t.clientY, touchAt.x - t.clientX, touchAt.y - t.clientY);
      touchAt = { x: t.clientX, y: t.clientY };
    },
    { passive: false },
  );
  catcher.addEventListener("touchend", () => (touchAt = null));
  const editable = (el: EventTarget | null) =>
    el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

  // The page element under the cursor, skipping the widget. (Hiding the widget to look underneath it
  // restarted every running CSS animation on each mouse move, so the open panel kept re-animating.)
  function targetAt(x: number, y: number): Element | null {
    for (const el of document.elementsFromPoint(x, y)) if (el !== host && !host.contains(el)) return el;
    return null;
  }

  const looksGenerated = (s: string) => /\d{3,}|[a-f0-9]{8,}|^css-|^sc-|^_|__/.test(s);
  function describe(el: Element): Details {
    const tag = el.tagName.toLowerCase();
    const id = el.id && !looksGenerated(el.id) ? `#${el.id}` : "";
    const cls = Array.from(el.classList)
      .filter((c) => !looksGenerated(c) && !c.includes(":"))
      .slice(0, 2)
      .map((c) => `.${c}`)
      .join("");
    const r = el.getBoundingClientRect();
    return {
      label: `${tag}${id}${cls}`,
      size: `${Math.round(r.width)} × ${Math.round(r.height)}`,
      text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 140),
    };
  }

  // ---------- drag out an area to comment on ----------
  let areaDrag: { sx: number; sy: number; ex: number; ey: number; moved: boolean } | null = null;
  const dragRect = (a: { sx: number; sy: number; ex: number; ey: number }) => ({
    left: Math.min(a.sx, a.ex),
    top: Math.min(a.sy, a.ey),
    width: Math.abs(a.ex - a.sx),
    height: Math.abs(a.ey - a.sy),
  });
  function showAreaBox(left: number, top: number, width: number, height: number) {
    Object.assign(areaBox.style, { display: "block", left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
    if (!areaBox.isConnected) root.append(areaBox);
  }
  function onAreaDown(e: MouseEvent) {
    if (!commenting || draft || e.button !== 0 || ownEvent(e)) return;
    areaDrag = { sx: e.clientX, sy: e.clientY, ex: e.clientX, ey: e.clientY, moved: false };
  }
  /** The smallest page element that contains the whole rectangle. */
  function containerOf(r: { left: number; top: number; width: number; height: number }): Element {
    let el = targetAt(r.left + r.width / 2, r.top + r.height / 2);
    while (el && el !== document.body && el !== document.documentElement) {
      const b = el.getBoundingClientRect();
      if (b.left <= r.left + 1 && b.top <= r.top + 1 && b.right >= r.left + r.width - 1 && b.bottom >= r.top + r.height - 1) return el;
      el = el.parentElement;
    }
    return document.body;
  }
  function onAreaUp(e: MouseEvent) {
    const a = areaDrag;
    areaDrag = null;
    if (!a?.moved) return;
    pinDragged = true; // swallow the click that ends the drag
    setTimeout(() => (pinDragged = false), 0);
    a.ex = clamp(e.clientX, 0, innerWidth);
    a.ey = clamp(e.clientY, 0, innerHeight);
    const r = dragRect(a);
    areaBox.style.display = "none";
    if (r.width < 8 || r.height < 8) return render();
    const el = containerOf(r);
    startDraft(el, r.left, r.top, new DOMRect(r.left, r.top, r.width, r.height), undefined, { w: r.width, h: r.height });
  }

  function onMove(e: MouseEvent) {
    if (areaDrag) {
      const a = areaDrag;
      a.ex = clamp(e.clientX, 0, innerWidth);
      a.ey = clamp(e.clientY, 0, innerHeight);
      if (!a.moved && Math.hypot(a.ex - a.sx, a.ey - a.sy) < 6) return;
      a.moved = true;
      const r = dragRect(a);
      highlight.style.display = "none";
      showAreaBox(r.left, r.top, r.width, r.height);
      hlLabel.replaceChildren(h("span", {}, `${Math.round(r.width)} × ${Math.round(r.height)}`));
      hlLabel.style.display = "flex";
      hlLabel.style.left = `${Math.max(4, r.left)}px`;
      hlLabel.style.top = `${r.top > 26 ? r.top - 24 : Math.min(innerHeight - 22, r.top + r.height + 4)}px`;
      return;
    }
    if ((!commenting && !inspecting && !(quickEdit && !qe)) || draft) return;
    // Not while dragging something, and not over the widget itself (targetAt briefly hides it).
    if (boxDrag || pinDrag || drag || ownEvent(e)) return;
    const el = targetAt(e.clientX, e.clientY);
    if (!el || el === document.documentElement || el === document.body) {
      highlight.style.display = hlLabel.style.display = "none";
      return;
    }
    const r = el.getBoundingClientRect();
    Object.assign(highlight.style, { display: "block", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    const d = describe(el);
    hlLabel.replaceChildren(h("span", {}, d.label), h("span", { className: "dim" }, d.size));
    hlLabel.style.display = "flex";
    hlLabel.style.left = `${Math.max(4, r.left)}px`;
    hlLabel.style.top = `${r.top > 26 ? r.top - 24 : Math.min(innerHeight - 22, r.bottom + 4)}px`;
  }

  function startDraft(el: Element, x: number, y: number, rect: DOMRect, quote?: string, area?: Area) {
    const r = el.getBoundingClientRect();
    const d: Draft = {
      selector: selectorFor(el),
      offsetX: r.width ? Math.min(1, Math.max(0, (x - r.left) / r.width)) : 0,
      offsetY: r.height ? Math.min(1, Math.max(0, (y - r.top) / r.height)) : 0,
      pageX: x + scrollX,
      pageY: y + scrollY,
      details: area ? { ...describe(el), label: `Area in ${describe(el).label}`, size: `${Math.round(area.w)} × ${Math.round(area.h)}` } : describe(el),
      quote,
      area,
      shotAt: { x: rect.left, y: rect.top, w: rect.width, h: rect.height, sx: scrollX, sy: scrollY },
    };
    draft = d;
    activeId = null;
    editing = reactFor = null;
    texts.new = "";
    errors.new = "";
    highlight.style.display = hlLabel.style.display = "none";
    render();
  }

  /**
   * Screenshots copy the whole page and block the main thread for a moment, so they're taken when
   * the comment is sent (or the details preview is opened), never while someone is typing.
   */
  function ensureShot(d: Draft): Promise<string | null> {
    if (!d.screenshot) {
      const a = d.shotAt;
      d.screenshot = capture({ x: a.x + (a.sx - scrollX), y: a.y + (a.sy - scrollY), w: a.w, h: a.h });
      d.screenshot.then((shot) => {
        d.shot = shot;
        if (draft === d && d.showDetails) render();
      });
    }
    return d.screenshot;
  }

  function onClick(e: MouseEvent) {
    if (pinDragged) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (ownEvent(e)) return;
    if (accountMenu || reactFor) {
      accountMenu = false;
      reactFor = null;
      render();
    }
    // Clicking anywhere on the page closes the open comment, and an unsent new one with nothing typed.
    const emptyDraft = !!draft && !(texts.new ?? "").trim() && !draft.change && !uploadedIds("new").length;
    if (!commenting && !inspecting && !quickEdit && (activeId || emptyDraft)) {
      activeId = null;
      editing = null;
      if (emptyDraft) draft = null;
      render();
    }
    if (quickEdit) {
      if (qe?.phase === "text") {
        if (qe.el.contains(e.target as Node)) return; // moving the caret in the text being edited
        e.preventDefault();
        e.stopPropagation();
        return finishTextEdit(); // clicking away keeps the edit
      }
      e.preventDefault();
      e.stopPropagation();
      if (qe) {
        cancelQuickEdit();
        return render();
      }
      const el = targetAt(e.clientX, e.clientY);
      if (!(el instanceof HTMLElement) || el === document.documentElement || el === document.body) return;
      qe = { el, phase: "menu", html: el.innerHTML, before: (el.innerText ?? "").trim() };
      hlLabel.style.display = "none";
      return render();
    }
    if (inspecting) {
      e.preventDefault();
      e.stopPropagation();
      const el = targetAt(e.clientX, e.clientY);
      inspected = el && el !== document.documentElement ? el : null;
      return render();
    }
    if (!commenting) return;
    e.preventDefault();
    e.stopPropagation();
    if (draft) {
      draft = null;
      return render();
    }
    const el = targetAt(e.clientX, e.clientY) ?? document.body;
    startDraft(el, e.clientX, e.clientY, el.getBoundingClientRect());
  }

  // Swallow mousedown/up so links and buttons don't react while picking.
  /** Picking mode is on and this event isn't inside the text being edited in place. */
  const picking = (e: Event) =>
    (commenting || inspecting || quickEdit) && !ownEvent(e) && !(qe?.phase === "text" && qe.el.contains(e.target as Node));
  function swallow(e: Event) {
    if (picking(e)) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  // Keep pointer events from the page too, so its dialogs and menus don't take a pick as an
  // "outside click" and close. (No preventDefault: that would cancel the mouse events above.)
  function isolate(e: Event) {
    if (picking(e)) e.stopPropagation();
  }

  // Select text on the page → a "Comment" bubble appears above it.
  function onMouseUp(e: MouseEvent) {
    if (ownEvent(e) || !me || commenting || inspecting || quickEdit || draft) return;
    setTimeout(() => {
      const sel = getSelection();
      const text = sel?.toString().trim() ?? "";
      if (!sel || sel.isCollapsed || !text || !sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (!rect.width && !rect.height) return;
      selBubble = { rect, range: range.cloneRange() };
      render();
    }, 0);
  }
  function onSelectionChange() {
    if (selBubble && (getSelection()?.isCollapsed ?? true)) {
      selBubble = null;
      render();
    }
  }
  function commentOnSelection() {
    if (!selBubble) return;
    const { range, rect } = selBubble;
    const node = range.commonAncestorContainer;
    const el = (node.nodeType === 1 ? (node as Element) : node.parentElement) ?? document.body;
    const quote = range.toString().trim().slice(0, 500);
    selBubble = null;
    getSelection()?.removeAllRanges();
    if (!showPins) showPins = true;
    startDraft(el, rect.left, rect.top, rect, quote);
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") {
      if (areaDrag) {
        areaDrag = null;
        areaBox.style.display = "none";
      } else if (qe) cancelQuickEdit();
      else if (quickEdit) quickEdit = false;
      else if (inboxMenu) inboxMenu = false;
      else if (inbox && inboxSearch !== null) inboxSearch = null;
      else if (mention) mention = null;
      else if (reactFor) reactFor = null;
      else if (agentOpen) agentOpen = false;
      else if (accountMenu && menuView !== "actions") {
        menuView = "actions";
        autofocusKey = "menu";
      } else if (accountMenu) accountMenu = false;
      else if (inspected) inspected = null;
      else if (inspecting) inspecting = false;
      else if (editing) editing = null;
      else if (draft) draft = null;
      else if (activeId) activeId = null;
      else if (commenting) commenting = false;
      else if (inbox) inbox = false;
      else return;
      highlight.style.display = hlLabel.style.display = "none";
      return render();
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key === ".") {
      e.preventDefault();
      return setHidden(!tbHidden);
    }
    if (tbHidden) return;
    // Shortcuts work everywhere except while typing. (Check the real target: events from
    // inside the widget's shadow root are retargeted to its host element.)
    if (!prefs.shortcuts || editable(e.composedPath()[0] ?? e.target) || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === "c") {
      e.preventDefault();
      toggleCommenting();
    } else if (k === "i") {
      e.preventDefault();
      inbox = !inbox;
      accountMenu = false;
      inspecting = false;
      inspected = null;
      render();
    } else if (k === "x") {
      e.preventDefault();
      toggleInspect();
    } else if (k === "e") {
      e.preventDefault();
      toggleQuickEdit();
    } else if (k === "w") {
      e.preventDefault();
      toggleSize();
    } else if (k === "h") {
      e.preventDefault();
      togglePins();
    }
  }

  function toggleInspect() {
    inspecting = !inspecting;
    quickEdit = false;
    cancelQuickEdit();
    agentOpen = false;
    inspected = null;
    commenting = false;
    draft = null;
    accountMenu = false;
    inbox = false;
    highlight.style.display = hlLabel.style.display = "none";
    render();
  }

  function togglePins() {
    showPins = !showPins;
    if (!showPins) {
      activeId = null;
      draft = null;
      commenting = false;
    }
    render();
  }

  /** Signed out: everything else works without an account; commenting opens the Google sign-in panel. */
  function askSignIn() {
    accountMenu = !accountMenu;
    menuView = "actions";
    inbox = inspecting = agentOpen = false;
    inspected = null;
    activeId = null;
    return render();
  }

  function toggleCommenting() {
    if (!me) return askSignIn();
    commenting = !commenting;
    quickEdit = false;
    cancelQuickEdit();
    inspecting = false;
    inspected = null;
    draft = null;
    showPins = true;
    highlight.style.display = hlLabel.style.display = "none";
    render();
  }

  function focusThread(t: Thread) {
    if (t.pageUrl !== normalisePage(location.href)) {
      location.href = threadLink(t);
      return;
    }
    showPins = true;
    if (t.status === "resolved") showResolvedPins = true;
    draft = null;
    commenting = false;
    activeId = t.id;
    markSeen(t);
    try {
      document.querySelector(t.selector)?.scrollIntoView({ block: "center", behavior: "smooth" });
    } catch {
      scrollTo({ top: t.pageY - innerHeight / 2, behavior: "smooth" });
    }
    render();
  }

  // ---------- actions ----------
  async function run(keyName: string, fn: () => Promise<void>) {
    if (busy[keyName]) return;
    busy = { ...busy, [keyName]: true };
    errors[keyName] = "";
    render();
    try {
      await fn();
    } catch (e) {
      errors[keyName] = (e as Error).message;
    } finally {
      busy = { ...busy, [keyName]: false };
      render();
    }
  }

  const postComment = (d: Draft) =>
    run("new", async () => {
      const body = (texts.new ?? "").trim();
      if (uploading("new")) throw new Error("Wait for the files to finish uploading");
      const files = uploadedIds("new");
      if (!body && !files.length && !d.change) return;
      // Post right away. Capturing the page can take seconds, so the screenshot follows afterwards
      // (unless it's already been taken for the details preview).
      const screenshot = d.noShot ? null : (d.shot ?? null);
      const { comment } = await api<{ comment: Thread }>("/api/widget/comments", {
        method: "POST",
        body: JSON.stringify({
          key: KEY,
          url: location.href,
          selector: d.selector,
          offsetX: d.offsetX,
          offsetY: d.offsetY,
          pageX: d.pageX,
          pageY: d.pageY,
          body,
          attachments: files,
          screenshot,
          meta: {
            viewport: { w: innerWidth, h: innerHeight },
            scroll: { x: scrollX, y: scrollY },
            devicePixelRatio,
            elementText: d.details.text,
            element: d.details.label,
            quote: d.quote,
            area: d.area,
            change: d.change,
          },
        }),
      });
      comment.authorAvatarUrl ??= me?.avatarUrl ?? null; // your photo shows right away, not after the next refresh
      all = [comment, ...all];
      markSeen(comment);
      texts.new = "";
      clearUploads("new");
      draft = null;
      commenting = false;
      activeId = comment.id;
      if (!d.noShot && !screenshot)
        ensureShot(d)
          .then((shot) => {
            if (!shot) return;
            comment.hasScreenshot = true;
            return api(`/api/widget/comments/${comment.id}`, { method: "PATCH", body: JSON.stringify({ key: KEY, screenshot: shot }) });
          })
          .catch((e) => console.warn("[feedback] screenshot upload failed", e));
    });

  const postReply = (t: Thread) =>
    run(`reply:${t.id}`, async () => {
      const k = `reply:${t.id}`;
      const body = (texts[k] ?? "").trim();
      if (uploading(k)) throw new Error("Wait for the files to finish uploading");
      const files = uploadedIds(k);
      if (!body && !files.length) return;
      const { reply } = await api<{ reply: Reply }>(`/api/widget/comments/${t.id}/replies`, {
        method: "POST",
        body: JSON.stringify({ key: KEY, body, attachments: files }),
      });
      reply.authorAvatarUrl ??= me?.avatarUrl ?? null;
      t.replies.push(reply);
      markSeen(t);
      texts[k] = "";
      clearUploads(k);
    });

  const toggleResolved = (t: Thread) =>
    run(`status:${t.id}`, async () => {
      const status = t.status === "open" ? "resolved" : "open";
      await api(`/api/widget/comments/${t.id}`, { method: "PATCH", body: JSON.stringify({ key: KEY, status }) });
      t.status = status;
      if (status === "resolved" && !showResolvedPins) activeId = null;
      flash(status === "resolved" ? `Resolved ${label(t)}` : `Reopened ${label(t)}`);
    });

  const saveEdit = (id: string, isReply: boolean) =>
    run(`edit:${id}`, async () => {
      const body = (texts[`edit:${id}`] ?? "").trim();
      if (!body) return;
      const res = await api<{ body: string; editedAt: string }>(isReply ? `/api/widget/replies/${id}` : `/api/widget/comments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ key: KEY, body }),
      });
      for (const t of all) {
        const target = t.id === id ? t : t.replies.find((r) => r.id === id);
        if (target) Object.assign(target, { body: res.body, editedAt: res.editedAt });
      }
      editing = null;
    });

  const remove = (id: string, isReply: boolean) => {
    if (!confirm(isReply ? "Delete this reply?" : "Delete this comment and all its replies?")) return;
    run(`del:${id}`, async () => {
      await api(`${isReply ? `/api/widget/replies/${id}` : `/api/widget/comments/${id}`}?key=${encodeURIComponent(KEY!)}`, { method: "DELETE" });
      if (isReply) for (const t of all) t.replies = t.replies.filter((r) => r.id !== id);
      else {
        all = all.filter((t) => t.id !== id);
        if (activeId === id) activeId = null;
      }
      flash(isReply ? "Reply deleted" : "Comment deleted");
    });
  };

  const react = (target: Thread | Reply, emoji: string) => {
    reactFor = null;
    // Optimistic toggle.
    const list = target.reactions;
    const r = list.find((x) => x.emoji === emoji);
    if (r?.mine) {
      r.count--;
      r.mine = false;
      r.names = r.names.filter((n) => n !== me?.name);
      if (!r.count) list.splice(list.indexOf(r), 1);
    } else if (r) {
      r.count++;
      r.mine = true;
      r.names.push(me?.name ?? "You");
    } else list.push({ emoji, count: 1, mine: true, names: [me?.name ?? "You"] });
    render();
    api("/api/widget/reactions", { method: "POST", body: JSON.stringify({ key: KEY, targetId: target.id, emoji }) }).catch((e) => {
      flash((e as Error).message);
      load();
    });
  };

  // Which copy button is showing its "Copied" state (kept in state so it survives re-renders).
  let copiedKey: string | null = null;
  let copiedTimer = 0;

  /** Copy to the clipboard; the clicked button turns green with a check and a "Copied" bubble. */
  async function copyText(text: string, key: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      prompt(`Copy this ${what.toLowerCase()}:`, text);
      return;
    }
    copiedKey = key;
    clearTimeout(copiedTimer);
    copiedTimer = window.setTimeout(() => {
      copiedKey = null;
      render();
    }, 1600);
    flash(`${what} copied`); // also re-renders, showing the copied state
  }

  /** Icon button that confirms a copy in place. */
  const copyBtn = (key: string, iconName: IconName, title: string, onclick: () => void) => {
    const done = copiedKey === key;
    return h(
      "button",
      { className: `icon-btn ${done ? "copied" : ""}`, title: done ? "Copied" : title, "aria-label": done ? "Copied" : title, onclick },
      icon(done ? "check" : iconName),
      done && h("span", { className: "copied-tip", role: "status" }, "Copied"),
    );
  };

  const copyLink = (t: Thread) => copyText(threadLink(t), `link:${t.id}`, "Link");
  // The comment's page in a new tab, with the widget opening this thread there.
  const openThreadTab = (t: Thread) => openTab(threadLink(t));

  // ---------- rich text: **bold**, `code`, links, @mentions ----------
  function formatText(body: string): DocumentFragment {
    const frag = document.createDocumentFragment();
    const names = [...members.map((m) => m.name)].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const mentionRe = names.length ? `@(?:${names.join("|")})` : "@[\\w.-]+";
    const re = new RegExp(`(\\*\\*[^*\\n]+\\*\\*)|(\`[^\`\\n]+\`)|(https?:\\/\\/[^\\s<]+[^\\s<.,;:!?)\\]])|(${mentionRe})`, "g");
    let last = 0;
    for (const m of body.matchAll(re)) {
      if (m.index! > last) frag.append(body.slice(last, m.index));
      const [tok] = m;
      if (m[1]) frag.append(h("strong", {}, tok.slice(2, -2)));
      else if (m[2]) frag.append(h("code", {}, tok.slice(1, -1)));
      else if (m[3]) frag.append(h("a", { href: tok, target: "_blank", rel: "noopener noreferrer" }, tok));
      else frag.append(h("span", { className: "mention" }, tok));
      last = m.index! + tok.length;
    }
    if (last < body.length) frag.append(body.slice(last));
    return frag;
  }

  const plain = (body: string) => body.replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/`([^`\n]+)`/g, "$1");

  // ---------- quick edit: change text or remove an element, sent as a comment ----------
  const agentLive = () => !!agent && Date.now() - Date.parse(agent.seenAt) < 60_000;
  const agentWorking = () => all.some((t) => t.agentStatus === "working" && t.status === "open");

  function toggleQuickEdit() {
    if (!me) return askSignIn();
    quickEdit = !quickEdit;
    cancelQuickEdit();
    commenting = inspecting = false;
    inspected = null;
    draft = null;
    accountMenu = inbox = agentOpen = false;
    highlight.style.display = hlLabel.style.display = "none";
    render();
  }

  /** Drop the picked element (and any unfinished text edit, restoring it). */
  function cancelQuickEdit() {
    if (!qe) return;
    if (qe.phase === "text") {
      qe.el.removeAttribute("contenteditable");
      qe.el.innerHTML = qe.html;
    }
    qe = null;
    highlight.style.display = "none";
  }

  function editText() {
    if (!qe) return;
    const el = qe.el;
    qe.phase = "text";
    el.setAttribute("contenteditable", "plaintext-only");
    if (el.contentEditable !== "plaintext-only") el.setAttribute("contenteditable", "true");
    el.addEventListener("keydown", (e) => {
      if (qe?.el !== el) return;
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        e.stopPropagation();
        finishTextEdit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        cancelQuickEdit();
        render();
      }
    });
    render();
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }

  function finishTextEdit() {
    if (!qe || qe.phase !== "text") return;
    const { el, html, before } = qe;
    const after = (el.innerText ?? "").trim();
    el.removeAttribute("contenteditable");
    getSelection()?.removeAllRanges();
    qe = null;
    quickEdit = false;
    if (after === before) {
      el.innerHTML = html;
      flash("No change");
      return render();
    }
    changeDraft(el, { kind: "text", before, after }, () => (el.innerHTML = html));
  }

  function removeElement() {
    if (!qe) return;
    const el = qe.el;
    const prev = el.getAttribute("style");
    // Previewed, not removed: faded with a red outline until the comment is sent or dropped.
    el.style.setProperty("opacity", "0.3", "important");
    el.style.setProperty("outline", "2px dashed #ef4444", "important");
    el.style.setProperty("outline-offset", "2px", "important");
    qe = null;
    quickEdit = false;
    changeDraft(el, { kind: "delete", text: (el.innerText ?? "").trim().replace(/\s+/g, " ").slice(0, 500) || undefined }, () =>
      prev === null ? el.removeAttribute("style") : el.setAttribute("style", prev),
    );
  }

  /** Open the comment box for a quick edit, pinned to the element's top-left corner. */
  function changeDraft(el: HTMLElement, change: QuickChange, undo: () => void) {
    const r = el.getBoundingClientRect();
    commenting = false;
    startDraft(el, r.left, r.top, r);
    if (!draft) return undo();
    draft.change = change;
    draft.details = { ...draft.details, label: `${change.kind === "text" ? "Text change in" : "Remove"} ${draft.details.label}` };
    qeRestore = { d: draft, undo };
    render();
  }

  function quickEditBar() {
    const q = qe!;
    const d = describe(q.el);
    const bar = h("div", { className: "qe-bar dk", role: "toolbar", "aria-label": "Quick edit" });
    if (q.phase === "menu")
      bar.append(
        h("span", { className: "qe-label mono", title: d.label }, d.label),
        h("button", { className: "qe-btn", disabled: !q.before, title: q.before ? "Change this text" : "No text to edit", onclick: editText }, icon("pencil"), "Edit text"),
        h("button", { className: "qe-btn danger", onclick: removeElement }, icon("trash"), "Remove"),
        iconBtn("x", "Cancel (Esc)", () => (cancelQuickEdit(), render())),
      );
    else
      bar.append(
        h("span", { className: "qe-label" }, "Editing text", h("span", { className: "kbd" }, "Enter"), "to finish"),
        h("button", { className: "qe-btn primary", onclick: finishTextEdit }, icon("check"), "Done"),
        iconBtn("x", "Cancel (Esc)", () => (cancelQuickEdit(), render())),
      );
    return bar;
  }

  /** Keep the picked element outlined and its bar beside it while the page scrolls. */
  function placeQuickEdit() {
    if (!qe || !qeBarEl) return;
    const r = qe.el.getBoundingClientRect();
    Object.assign(highlight.style, { display: "block", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    const bw = qeBarEl.offsetWidth || 260;
    qeBarEl.style.left = `${clamp(r.left, 8, innerWidth - bw - 8)}px`;
    qeBarEl.style.top = `${r.top > 52 ? r.top - 44 : Math.min(innerHeight - 44, r.bottom + 8)}px`;
  }

  /** How a quick edit reads in the comment box and the thread. */
  function changeView(c: QuickChange) {
    return c.kind === "text"
      ? h(
          "div",
          { className: "qc" },
          h("div", { className: "qc-k" }, icon("pencil"), "Text change"),
          h("div", { className: "qc-before" }, c.before || "(empty)"),
          h("div", { className: "qc-after" }, c.after || "(empty)"),
        )
      : h("div", { className: "qc del" }, h("div", { className: "qc-k" }, icon("trash"), "Remove this element"), c.text && h("div", { className: "qc-before" }, c.text));
  }

  // ---------- attachments ----------
  const MAX_FILE = 3 * 1024 * 1024;
  const MAX_FILES = 5;
  const fileSize = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
  const extOf = (name: string) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? "file").toUpperCase();
  const readBase64 = (f: File) =>
    new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
      r.onerror = () => reject(r.error ?? new Error("Couldn't read the file"));
      r.readAsDataURL(f);
    });
  const uploading = (key: string) => (uploads[key] ?? []).some((u) => !u.id && !u.error);
  const uploadedIds = (key: string) => (uploads[key] ?? []).flatMap((u) => (u.id ? [u.id] : []));
  /** Something to send: text, or at least one uploaded file (and nothing still uploading). */
  const canSend = (key: string) => !busy[key] && !uploading(key) && (!!(texts[key] ?? "").trim() || uploadedIds(key).length > 0);
  function clearUploads(key: string) {
    for (const u of uploads[key] ?? []) if (u.preview) URL.revokeObjectURL(u.preview);
    delete uploads[key];
  }
  function removeUpload(key: string, local: number) {
    const u = uploads[key]?.find((x) => x.local === local);
    if (u?.preview) URL.revokeObjectURL(u.preview);
    uploads[key] = (uploads[key] ?? []).filter((x) => x.local !== local);
    render();
  }
  function addFiles(key: string, files: File[]) {
    if (!files.length) return;
    const list = (uploads[key] ??= []);
    const room = MAX_FILES - list.filter((u) => !u.error).length;
    if (files.length > room) flash(room > 0 ? `You can attach ${MAX_FILES} files; added the first ${room}` : `You can attach up to ${MAX_FILES} files`);
    for (const f of files.slice(0, Math.max(0, room))) {
      const u: Upload = {
        local: ++uploadSeq,
        name: f.name || (f.type.startsWith("image/") ? "pasted-image.png" : "file"),
        mime: f.type || "application/octet-stream",
        size: f.size,
        preview: f.type.startsWith("image/") ? URL.createObjectURL(f) : undefined,
      };
      list.push(u);
      if (f.size > MAX_FILE) {
        u.error = `Too large (max ${MAX_FILE / 1024 / 1024} MB)`;
        continue;
      }
      readBase64(f)
        .then((data) =>
          api<{ attachment: Attachment }>("/api/widget/attachments", {
            method: "POST",
            body: JSON.stringify({ key: KEY, name: u.name, mime: u.mime, data }),
          }),
        )
        .then(({ attachment }) => {
          u.id = attachment.id;
        })
        .catch((e) => {
          u.error = (e as Error).message || "Upload failed";
        })
        .finally(render);
    }
    render();
  }
  function pickFiles(key: string) {
    const input = h("input", { type: "file", multiple: true }) as HTMLInputElement;
    input.addEventListener("change", () => addFiles(key, Array.from(input.files ?? [])));
    input.click();
  }
  /** Chips for the files picked in a box, each removable. */
  function uploadChips(key: string) {
    const list = uploads[key] ?? [];
    if (!list.length) return null;
    return h(
      "div",
      { className: "att-list draft" },
      ...list.map((u) =>
        h(
          "div",
          { className: `att ${u.error ? "failed" : u.id ? "" : "busy"}`, title: u.error ? `${u.name}: ${u.error}` : u.name },
          u.preview ? h("img", { src: u.preview, alt: "" }) : h("span", { className: "att-ext mono" }, extOf(u.name)),
          h("span", { className: "att-name" }, u.name),
          h("span", { className: "att-size" }, u.error ? "Failed" : u.id ? fileSize(u.size) : "Uploading…"),
          iconBtn("x", `Remove ${u.name}`, () => removeUpload(key, u.local), "att-x"),
        ),
      ),
    );
  }

  // Posted files are private, so they're fetched with the widget's token and shown from blob URLs.
  const fileUrls = new Map<string, string | Promise<void>>();
  function fileUrl(id: string): string | null {
    const v = fileUrls.get(id);
    if (typeof v === "string") return v;
    if (!v)
      fileUrls.set(
        id,
        fetch(`${API}/api/widget/attachments/${id}?key=${encodeURIComponent(KEY!)}`, {
          headers: store.get(TOKEN_KEY) ? { Authorization: `Bearer ${store.get(TOKEN_KEY)}` } : {},
        })
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`Request failed (${r.status})`))))
          .then((b) => {
            fileUrls.set(id, URL.createObjectURL(b));
            render();
          })
          .catch((e) => {
            fileUrls.delete(id);
            console.warn("[feedback] attachment failed to load", e);
          }),
      );
    return null;
  }
  async function openFile(a: Attachment) {
    let url = fileUrl(a.id);
    if (!url) {
      await fileUrls.get(a.id);
      url = fileUrl(a.id);
    }
    if (!url) return flash(`Couldn't open ${a.name}`);
    const link = h("a", { href: url, target: "_blank", rel: "noopener" }) as HTMLAnchorElement;
    // Images and PDFs open in a tab; anything else downloads under its own name.
    if (!a.mime.startsWith("image/") && a.mime !== "application/pdf") link.download = a.name;
    link.click();
  }
  function attachmentList(files: Attachment[] | undefined) {
    if (!files?.length) return null;
    return h(
      "div",
      { className: "att-list" },
      ...files.map((a) => {
        if (a.mime.startsWith("image/")) {
          const src = fileUrl(a.id);
          return h(
            "button",
            { className: "att-img", title: a.name, "aria-label": `Open ${a.name}`, onclick: () => openFile(a) },
            src ? h("img", { src, alt: a.name }) : h("span", { className: "att-wait" }),
          );
        }
        return h(
          "button",
          { className: "att", title: `Download ${a.name}`, onclick: () => openFile(a) },
          h("span", { className: "att-ext mono" }, extOf(a.name)),
          h("span", { className: "att-name" }, a.name),
          h("span", { className: "att-size" }, fileSize(a.size)),
        );
      }),
    );
  }
  /** Text for previews: the body, or the attached files' names when there's no text. */
  const summary = (m: { body: string; attachments?: Attachment[]; meta?: { change?: QuickChange } }) => {
    if (m.body) return m.body;
    const c = m.meta?.change;
    if (c) return c.kind === "text" ? `✎ “${c.after}”` : "Remove this element";
    return m.attachments?.length ? `📎 ${m.attachments.map((a) => a.name).join(", ")}` : "";
  };

  // ---------- text box with @mention autocomplete ----------
  function mentionMatches() {
    if (!mention) return [];
    const q = mention.query.toLowerCase();
    return members.filter((m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().startsWith(q)).slice(0, 6);
  }

  function textBox(key: string, placeholder: string, onSubmit: () => void, opts: { autofocus?: boolean; send?: boolean; attach?: boolean } = {}) {
    const ta = h("textarea", { placeholder, "data-key": key, rows: 1 });
    if (opts.attach) {
      // Paste a screenshot or drop files straight into the box.
      ta.addEventListener("paste", (e) => {
        const files = Array.from(e.clipboardData?.files ?? []);
        if (!files.length) return;
        e.preventDefault();
        addFiles(key, files);
      });
      ta.addEventListener("dragover", (e) => {
        if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
      });
      ta.addEventListener("drop", (e) => {
        const files = Array.from(e.dataTransfer?.files ?? []);
        if (!files.length) return;
        e.preventDefault();
        addFiles(key, files);
      });
    }
    ta.value = texts[key] ?? "";
    const grow = () => {
      ta.style.height = "auto";
      ta.style.height = `${Math.min(160, ta.scrollHeight)}px`;
    };
    requestAnimationFrame(grow);
    const pick = (m: Member) => {
      if (!mention) return;
      const v = ta.value;
      const caret = ta.selectionStart ?? v.length;
      const next = `${v.slice(0, mention.start)}@${m.name} ${v.slice(caret)}`;
      const at = mention.start + m.name.length + 2;
      texts[key] = next;
      mention = null;
      render();
      const again = root.querySelector<HTMLTextAreaElement>(`[data-key="${key}"]`);
      again?.focus();
      again?.setSelectionRange(at, at);
    };
    ta.addEventListener("input", () => {
      texts[key] = ta.value;
      grow();
      const caret = ta.selectionStart ?? ta.value.length;
      const m = /(^|\s)@([^\s@]{0,30})$/.exec(ta.value.slice(0, caret));
      const prev = mention;
      mention = m && members.length ? { key, start: caret - m[2].length - 1, query: m[2], index: 0 } : null;
      if (prev?.query !== mention?.query || !!prev !== !!mention) render();
      else syncSend();
    });
    ta.addEventListener("keydown", (e) => {
      const list = mention?.key === key ? mentionMatches() : [];
      if (list.length && mention) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          mention.index = (mention.index + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length;
          return render();
        }
        if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          return pick(list[mention.index]);
        }
      }
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        onSubmit();
      }
    });
    const send = opts.send !== false && h("button", { className: "send", title: "Send (Enter)", "aria-label": "Send", onclick: onSubmit }, icon("send"));
    const syncSend = () => {
      if (send) send.disabled = !canSend(key);
    };
    syncSend();
    const attachBtn = opts.attach && opts.send !== false && iconBtn("paperclip", "Attach files (or paste / drop them in)", () => pickFiles(key), "attach");
    const box = h("div", { className: "box" }, ta, attachBtn, send);
    if (mention?.key === key) {
      const list = mentionMatches();
      if (list.length)
        box.append(
          h(
            "div",
            { className: "mentions" },
            ...list.map((m, i) =>
              h(
                "button",
                {
                  className: `mi ${i === mention!.index ? "sel" : ""}`,
                  onmousedown: (e: Event) => {
                    e.preventDefault();
                    pick(m);
                  },
                },
                avatar(m.name, 20, m.avatarUrl),
                m.name,
                h("small", {}, m.email),
              ),
            ),
          ),
        );
    }
    if (opts.autofocus) autofocusKey = key;
    const chips = opts.attach && uploadChips(key);
    return chips ? h("div", { className: "box-wrap" }, chips, box) : box;
  }

  // ---------- views ----------
  function composer(d: Draft) {
    const details = h(
      "div",
      { className: "c-details" },
      h(
        "div",
        { className: "rows" },
        h("span", { className: "k" }, "Element"),
        h("span", { className: "v mono", title: d.selector }, d.details.label),
        h("span", { className: "k" }, "Size"),
        h("span", { className: "v" }, d.details.size),
        d.details.text && h("span", { className: "k" }, "Text"),
        d.details.text && h("span", { className: "v", title: d.details.text }, d.details.text),
        h("span", { className: "k" }, "Page"),
        h("span", { className: "v mono", title: location.href }, pathOf(location.href)),
      ),
      d.noShot
        ? h("div", { className: "shot-wait" }, "Screenshot won't be attached")
        : !d.screenshot
          ? h("div", { className: "shot-wait" }, "A screenshot of this spot is attached when you send")
          : d.shot === undefined
          ? h("div", { className: "shot-wait" }, "Capturing screenshot…")
          : d.shot
            ? h("img", { className: "shot", src: d.shot, alt: "Screenshot that will be attached" })
            : h("div", { className: "shot-wait" }, "Screenshot unavailable on this page"),
    );

    const box = textBox("new", members.length > 1 ? "Add a comment… @ to mention" : "Add a comment…", () => postComment(d), { autofocus: true, send: false, attach: true });
    const send = h("button", { className: "c-send", title: "Send (Enter)", "aria-label": "Send", onclick: () => postComment(d) }, icon("arrowUp"));
    const syncSend = () => (send.disabled = !(canSend("new") || (!!d.change && !busy.new && !uploading("new"))));
    syncSend();
    box.addEventListener("input", syncSend);

    const mentionBtn = () => {
      const ta = box.querySelector("textarea");
      if (!ta) return;
      const v = ta.value;
      const s0 = ta.selectionStart ?? v.length;
      const add = s0 > 0 && !/\s$/.test(v.slice(0, s0)) ? " @" : "@";
      ta.value = v.slice(0, s0) + add + v.slice(ta.selectionEnd ?? s0);
      ta.focus();
      ta.setSelectionRange(s0 + add.length, s0 + add.length);
      ta.dispatchEvent(new Event("input"));
    };

    return h(
      "div",
      { "data-fx": "composer", className: `card composer dk${enter("composer")}`, role: "dialog", "aria-label": "New comment" },
      d.quote && h("div", { className: "c-quote" }, `“${d.quote}”`),
      d.change && h("div", { className: "c-change" }, changeView(d.change)),
      box,
      errors.new && h("div", { className: "err" }, errors.new),
      d.showDetails && details,
      h(
        "div",
        { className: "c-tools" },
        members.length > 0 && iconBtn("at", "Mention someone", mentionBtn),
        iconBtn("paperclip", "Attach files (or paste / drop them in)", () => pickFiles("new")),
        iconBtn(
          "camera",
          d.noShot ? "Screenshot off: click to attach one" : "Screenshot attached: click to leave it out",
          () => ((d.noShot = !d.noShot), render()),
          d.noShot ? "off" : "on",
        ),
        h("span", { className: "c-sep" }),
        iconBtn(
          "info",
          d.showDetails ? "Hide details" : "Element & screenshot details",
          () => {
            d.showDetails = !d.showDetails;
            if (d.showDetails && !d.noShot) ensureShot(d);
            render();
          },
          d.showDetails ? "on" : "",
        ),
        h("span", { className: "c-status mono" }, busy.new ? "Posting…" : uploading("new") ? "Uploading…" : d.details.label),
        send,
      ),
    );
  }

  function message(t: Thread, m: Thread | Reply, isReply: boolean) {
    const own = !!me && m.authorId === me.id;
    const k = `edit:${m.id}`;
    const actions = me && h(
      "div",
      { className: `msg-actions ${reactFor === m.id ? "open" : ""}` },
      iconBtn("smile", "Add reaction", (e) => {
        e.stopPropagation();
        reactFor = reactFor === m.id ? null : m.id;
        render();
      }),
      own &&
        iconBtn("pencil", "Edit", () => {
          editing = m.id;
          texts[k] = m.body;
          autofocusKey = k;
          render();
        }),
      canDelete(m.authorId) && iconBtn("trash", isReply ? "Delete reply" : "Delete thread", () => remove(m.id, isReply), "danger"),
    );
    const body =
      editing === m.id
        ? h(
            "div",
            {},
            textBox(k, "Edit…", () => saveEdit(m.id, isReply), { send: false }),
            errors[k] && h("div", { className: "err" }, errors[k]),
            h(
              "div",
              { className: "edit-actions" },
              h("button", { className: "btn ghost sm", onclick: () => ((editing = null), render()) }, "Cancel"),
              h("button", { className: "btn sm", disabled: !!busy[k], onclick: () => saveEdit(m.id, isReply) }, busy[k] ? "Saving…" : "Save"),
            ),
          )
        : h("div", {}, m.body && h("div", { className: "msg-text" }, formatText(m.body)), attachmentList(m.attachments));
    return h(
      "div",
      { className: "msg" },
      avatar(m.authorName, 24, m.authorAvatarUrl),
      h(
        "div",
        { className: "msg-main" },
        h(
          "div",
          { className: "msg-meta" },
          h("b", {}, m.authorName),
          h("span", { title: new Date(m.createdAt).toLocaleString() }, ago(m.createdAt)),
          m.editedAt && h("span", {}, "(edited)"),
        ),
        body,
        (m.reactions.length > 0 || reactFor === m.id) &&
          h(
            "div",
            {},
            m.reactions.length > 0 &&
              h(
                "div",
                { className: "reactions" },
                ...m.reactions.map((r) =>
                  h("button", { className: `rx ${r.mine ? "mine" : ""}`, title: r.names.join(", "), onclick: () => react(m, r.emoji) }, r.emoji, String(r.count)),
                ),
              ),
            reactFor === m.id &&
              h(
                "div",
                { className: "palette" },
                ...REACTIONS.map((emo) => h("button", { title: emo, onclick: (e: Event) => (e.stopPropagation(), react(m, emo)) }, emo)),
              ),
          ),
      ),
      editing !== m.id && actions,
    );
  }

  function thread(t: Thread) {
    const rk = `reply:${t.id}`;
    const sk = `status:${t.id}`;
    return h(
      "div",
      { "data-fx": `card:${t.id}`, className: `card${enter(`card:${t.id}`)}`, role: "dialog", "aria-label": `Comment ${label(t)}` },
      h(
        "div",
        { className: "card-head" },
        h(
          "div",
          { className: "title" },
          // Who posted it, where the priority chip used to be.
          h("span", { className: "author", title: t.authorName }, avatar(t.authorName, 20, t.authorAvatarUrl)),
          h("span", { className: "mono" }, label(t)),
          t.status === "resolved" && h("span", { className: "badge resolved" }, "Resolved"),
        ),
        iconBtn("external", "Open in new tab", () => openThreadTab(t)),
        me && h(
          "button",
          {
            className: `icon-btn resolve ${t.status === "resolved" ? "done" : ""}`,
            title: t.status === "resolved" ? "Resolved: click to reopen" : "Resolve",
            "aria-label": t.status === "resolved" ? "Reopen" : "Resolve",
            disabled: !!busy[sk],
            onclick: () => toggleResolved(t),
          },
          icon("checkCircle"),
        ),
        me && iconBtn("unread", "Mark as unread", () => {
          markUnread(t);
          activeId = null;
          editing = reactFor = null;
          flash(`Marked ${label(t)} as unread`);
          render();
        }),
        copyBtn(`link:${t.id}`, "link", "Copy link", () => copyLink(t)),
      ),
      closeBtn("Close (Esc)", () => ((activeId = null), (editing = reactFor = null), render())),
      h(
        "div",
        { className: "card-body" },
        t.agentStatus === "working" &&
          t.status === "open" &&
          h(
            "div",
            { className: "ai-banner", role: "status" },
            h("span", { className: "live-dot" }),
            h("div", {}, h("b", {}, `${agent?.name ?? "AI assistant"} is working on this`), t.agentNote && h("span", {}, t.agentNote)),
          ),
        t.meta?.quote && h("div", { className: "quote" }, `“${t.meta.quote}”`),
        t.meta?.element && h("span", { className: "el-chip mono", title: t.selector }, t.meta.element),
        t.meta?.change && changeView(t.meta.change),
        message(t, t, false),
        ...t.replies.map((r) => message(t, r, true)),
      ),
      h(
        "div",
        { className: "card-foot" },
        me
          ? textBox(rk, "Reply…", () => postReply(t), { attach: true })
          : h("button", { className: "btn sign-reply", onclick: signIn }, icon("google"), "Sign in with Google to reply"),
        errors[rk] && h("div", { className: "err" }, errors[rk]),
        errors[sk] && h("div", { className: "err" }, errors[sk]),
      ),
    );
  }

  function inboxPanel() {
    const here = normalisePage(location.href);
    const inScope = (v: typeof inboxScope) => (v === "page" ? all.filter((t) => t.pageUrl === here) : all);
    const byStatus = (t: Thread) => inboxFilter === "all" || t.status === inboxFilter;
    const q = (inboxSearch ?? "").trim().toLowerCase();
    const matches = (t: Thread) =>
      !q || [t.body, t.authorName, label(t), pathOf(t.fullUrl), ...t.replies.map((r) => `${r.authorName} ${r.body}`)].some((x) => x.toLowerCase().includes(q));
    const newest = (a: Thread, b: Thread) => (lastActivity(a).at < lastActivity(b).at ? 1 : lastActivity(a).at > lastActivity(b).at ? -1 : 0);
    const source = inScope(inboxScope);
    const list = source
      .filter(byStatus)
      .filter(matches)
      .sort(newest);
    const unread = source.filter(isUnread);
    const reset = () => ((listToTop = true), render());

    const tab = (v: typeof inboxScope, text: string) =>
      h(
        "button",
        { className: `tab ${inboxScope === v ? "on" : ""}`, role: "tab", "aria-selected": inboxScope === v ? "true" : "false", onclick: () => ((inboxScope = v), reset()) },
        text,
        h("span", { className: "tab-n" }, String(inScope(v).filter(byStatus).length)),
      );
    const opt = (on: boolean, text: string, pick: () => void) =>
      h(
        "button",
        {
          className: `mi ${on ? "sel" : ""}`,
          role: "menuitemradio",
          "aria-checked": on ? "true" : "false",
          onclick: (e: Event) => {
            e.stopPropagation();
            pick();
            inboxMenu = false;
            reset();
          },
        },
        text,
        on && h("span", { className: "kbd-check" }, icon("check")),
      );
    const statusName = { open: "Open", resolved: "Resolved", all: "All" }[inboxFilter];
    const filter = h(
      "div",
      { className: "inbox-pick" },
      h(
        "button",
        {
          className: `filter-btn ${inboxMenu ? "on" : ""}`,
          title: "Show and sort",
          "aria-haspopup": "menu",
          "aria-expanded": inboxMenu ? "true" : "false",
          onclick: (e: Event) => {
            e.stopPropagation();
            inboxMenu = !inboxMenu;
            render();
          },
        },
        icon("filter"),
        statusName,
      ),
      inboxMenu &&
        h(
          "div",
          { className: "inbox-menu", role: "menu" },
          h("div", { className: "menu-title" }, "Show"),
          opt(inboxFilter === "open", "Open", () => (inboxFilter = "open")),
          opt(inboxFilter === "resolved", "Resolved", () => (inboxFilter = "resolved")),
          opt(inboxFilter === "all", "All comments", () => (inboxFilter = "all")),
        ),
    );

    const search = h("input", {
      className: "inbox-search",
      type: "search",
      placeholder: "Search comments",
      "aria-label": "Search comments",
      "data-key": "inbox-search",
      value: inboxSearch ?? "",
    });
    search.addEventListener("input", () => {
      inboxSearch = search.value;
      reset();
    });

    const head = h("div", { className: "row1" });
    if (inboxSearch === null)
      head.append(
        h("h3", {}, "Comments"),
        h("span", { className: "head-count" }, String(list.length)),
        h("span", { className: "grow" }),
        iconBtn("search", "Search", () => ((inboxSearch = ""), (autofocusKey = "inbox-search"), render())),
      );
    else head.append(h("label", { className: "search-wrap" }, icon("search"), search), iconBtn("x", "Clear search (Esc)", () => ((inboxSearch = null), reset())));
    head.append(filter);

    const row = (t: Thread) => {
      const u = isUnread(t);
      const last = t.replies[t.replies.length - 1];
      const item = h(
        "button",
        {
          className: `item v2 ${u ? "unread" : ""} ${activeId === t.id ? "active" : ""} ${t.status === "resolved" ? "is-resolved" : ""}`,
          // Ctrl/Cmd-click or middle-click opens the comment in a new tab, like a link.
          onclick: (e: MouseEvent) => (e.ctrlKey || e.metaKey ? openThreadTab(t) : focusThread(t)),
          // (on mousedown: the list can re-render before a middle-button click event arrives)
          onmousedown: (e: MouseEvent) => e.button === 1 && (e.preventDefault(), openThreadTab(t)),
        },
        avatar(t.authorName, 28, t.authorAvatarUrl),
        h(
          "div",
          { className: "item-main" },
          h(
            "div",
            { className: "item-top" },
            h("b", {}, t.authorName),
            h("span", { className: "when" }, ago(t.createdAt)),
            t.agentStatus === "working" && t.status === "open" && h("span", { className: "ai-chip", title: t.agentNote ?? "" }, `${agent?.name ?? "AI"} working`),
            u && h("span", { className: "udot", title: "Unread" }),
          ),
          h("div", { className: "item-body" }, plain(summary(t))),
          last &&
            h(
              "div",
              { className: "item-reply" },
              avatar(last.authorName, 16, last.authorAvatarUrl),
              h("span", {}, h("b", {}, last.authorName.split(" ")[0]), ` ${plain(summary(last))}`),
            ),
          h(
            "div",
            { className: "item-meta" },
            h("span", { className: "mono" }, label(t)),
            t.replies.length > 0 && h("span", { className: "replies" }, icon("comment"), String(t.replies.length)),
            t.status === "resolved" && h("span", { className: "badge resolved" }, "Resolved"),
            inboxScope === "all" && h("span", { className: "path mono", title: t.fullUrl }, pathOf(t.fullUrl)),
          ),
        ),
      );
      return h("div", { className: "item-wrap" }, item, iconBtn("external", "Open in new tab", () => openThreadTab(t), "item-tab"));
    };

    const empty = q
      ? h("div", { className: "empty" }, h("b", {}, "No matches"), `Nothing ${statusName.toLowerCase() === "all" ? "" : `${statusName.toLowerCase()} `}matches “${inboxSearch!.trim()}”.`)
      : h(
          "div",
          { className: "empty" },
          h("span", { className: "empty-ic" }, icon(inboxFilter === "resolved" ? "checkCircle" : "comment")),
          h("b", {}, inboxFilter === "resolved" ? "No resolved comments" : inboxFilter === "open" ? "All clear" : "No comments yet"),
          inboxFilter === "open"
            ? inboxScope === "page"
              ? "No open comments on this page. Press C to add one."
              : "No open comments on this site."
            : inboxScope === "page"
              ? "Press C, then click anywhere on the page."
              : "Comments from every page will show up here.",
        );

    return h(
      "div",
      { "data-fx": "inbox", className: `inbox v2${enter("inbox")}`, role: "dialog", "aria-label": "Comments" },
      h(
        "div",
        { className: "inbox-head v2" },
        head,
        h(
          "div",
          { className: "tabs", role: "tablist" },
          tab("page", "This page"),
          tab("all", "All pages"),
          h("span", { className: "grow" }),
          unread.length > 0 && h("button", { className: "link mark-all", onclick: () => (markSeen(...unread), render()) }, `Mark ${unread.length} read`),
        ),
      ),
      h("div", { className: "list" }, ...(list.length ? list.map(row) : [empty])),
    );
  }

  // ---------- docked pill + menu ----------
  type MenuItem = { id: string; label: string; icon: IconName; kbd?: string; badge?: string; value?: string; danger?: boolean; ext?: boolean; isNew?: boolean; run: () => void };

  // ---------- customizable toolbar: pin items, order them, add links ----------
  // Everything that can live on the pill. The Toolbar (menu) button always comes last and can't be removed.
  const TOOL_CATALOG: [id: string, label: string, icon: IconName][] = [
    ["comment", "Comment", "comment"],
    ["edit", "Quick edit", "pencil"],
    ["inbox", "Comments", "inbox"],
    ["inspect", "Inspect CSS", "inspect"],
    ["commit", "Commit & push", "gitCommit"],
    ["size", "Window size", "resize"],
    ["share", "Share access", "userPlus"],
    ["pins", "Show / hide pins", "eye"],
    ["resolved", "Resolved comments", "checkCircle"],
    ["theme", "Theme", "sun"],
    ["settings", "Settings", "settings"],
    ["hide", "Hide toolbar", "eyeOff"],
  ];
  const DEFAULT_TOOLBAR = ["comment", "edit", "inbox", "inspect", "commit"];
  const links = (): ToolbarLink[] => prefs.links ?? [];
  const linkFor = (id: string) => (id.startsWith("link:") ? links().find((l) => `link:${l.id}` === id) : undefined);
  const toolInfo = (id: string): { label: string; icon: IconName } | null => {
    const c = TOOL_CATALOG.find(([t]) => t === id);
    if (c) return { label: c[1], icon: c[2] };
    const l = linkFor(id);
    return l ? { label: l.label, icon: "link" } : null;
  };
  /** The items on the pill, in order. */
  const horizontal = () => prefs.layout === "horizontal";
  const pinned = () => (prefs.toolbar ?? DEFAULT_TOOLBAR).filter((id) => !!toolInfo(id));
  const pinnable = (id: string) => !!toolInfo(id);
  function togglePinned(id: string) {
    const list = pinned();
    const on = list.includes(id);
    savePrefs({ toolbar: on ? list.filter((x) => x !== id) : [...list, id] });
    flash(on ? `Unpinned ${toolInfo(id)?.label} from the toolbar` : `Pinned ${toolInfo(id)?.label} to the toolbar`);
  }
  function movePinned(id: string, to: number) {
    const list = pinned().filter((x) => x !== id);
    list.splice(Math.max(0, Math.min(to, list.length)), 0, id);
    savePrefs({ toolbar: list });
  }
  function addLink() {
    const label = (texts["link-label"] ?? "").trim();
    let raw = (texts["link-url"] ?? "").trim();
    if (!label || !raw) return (errors.links = "Add a name and a URL"), render();
    if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
    let url: string;
    try {
      url = new URL(raw).toString();
    } catch {
      return (errors.links = "That doesn't look like a URL"), render();
    }
    const id = Date.now().toString(36);
    errors.links = "";
    texts["link-label"] = texts["link-url"] = "";
    savePrefs({ links: [...links(), { id, label: label.slice(0, 40), url }], toolbar: [...pinned(), `link:${id}`] });
    flash(`Added ${label} to the toolbar`);
  }
  function removeLink(id: string) {
    savePrefs({ links: links().filter((l) => `link:${l.id}` !== id), toolbar: pinned().filter((x) => x !== id) });
  }

  const hideItem = (): MenuItem => ({ id: "hide", label: "Hide toolbar", icon: "eyeOff", kbd: "Ctrl .", run: () => setHidden(true) });

  const THEMES: [Theme, string, IconName][] = [
    ["auto", "Auto", "monitor"],
    ["light", "Light", "sun"],
    ["dark", "Dark", "moon"],
  ];
  function setTheme(next: Theme) {
    if (me) return savePrefs({ theme: next === "auto" ? "system" : next }); // synced to the account
    theme = next;
    store.set(THEME_KEY, theme === "auto" ? null : theme);
    applyTheme();
    render();
  }
  // Theme row: Auto / Light / Dark as three icons on the right (like Vercel's account menu).
  // Clicking the row itself (or Enter from the search box) steps to the next one.
  function themeItem(): MenuItem {
    const i = THEMES.findIndex(([t]) => t === theme);
    return { id: "theme", label: "Theme", value: THEMES[i][1], icon: THEMES[i][2], run: () => setTheme(THEMES[(i + 1) % THEMES.length][0]) };
  }
  /** The Theme row's inline switch. */
  const themeValue = (i: MenuItem) =>
    i.value !== undefined &&
    h(
      "span",
      { className: "theme-seg", role: "radiogroup", "aria-label": "Theme" },
      ...THEMES.map(([t, text, ic]) =>
        h(
          "button",
          {
            className: `theme-seg-opt ${t === theme ? "on" : ""}`,
            role: "radio",
            "aria-checked": t === theme ? "true" : "false",
            "aria-label": text,
            title: text,
            onclick: (e: Event) => {
              e.stopPropagation();
              if (t !== theme) setTheme(t);
            },
          },
          icon(ic),
        ),
      ),
    );

  // ---------- settings (synced to the account) ----------
  const toWidgetTheme = (t: Prefs["theme"]): Theme => (t === "light" || t === "dark" ? t : "auto");

  /** Use the account's settings: on sign-in / first load, and after each save. */
  function applyPrefs(p: Prefs) {
    prefs = p;
    showPins = p.showPins;
    showResolvedPins = p.showResolved;
    inboxFilter = p.inboxFilter;
    if (p.theme) {
      theme = toWidgetTheme(p.theme);
      store.set(THEME_KEY, theme === "auto" ? null : theme);
      applyTheme();
    }
  }

  /** Change settings now and save them to the account (the dashboard shows the same values). */
  function savePrefs(patch: Partial<Prefs>) {
    applyPrefs({ ...prefs, ...patch });
    render();
    if (!me) return; // signed out: applies for this visit only
    run("prefs", async () => {
      const res = await api<{ prefs: Prefs }>("/api/widget/prefs", { method: "PATCH", body: JSON.stringify({ key: KEY, prefs: patch }) });
      prefs = res.prefs;
    });
  }

  function openSettings() {
    if (!me) return askSignIn();
    accountMenu = true;
    menuView = "settings";
    inbox = inspecting = false;
    inspected = null;
    render();
  }

  /** Settings → Toolbar items: what's always on the pill, in what order, plus custom links. */
  let dragTool: string | null = null;
  function toolbarItemsSettings(): Child[] {
    const list = pinned();
    const others = [...TOOL_CATALOG.map(([id]) => id), ...links().map((l) => `link:${l.id}`)].filter((id) => !list.includes(id));
    const removeBtn = (id: string) => id.startsWith("link:") && iconBtn("trash", `Delete the ${toolInfo(id)?.label} link`, () => removeLink(id), "danger");
    const pinnedRow = (id: string, i: number) => {
      const t = toolInfo(id)!;
      const row = h(
        "div",
        { className: "tl-row", draggable: "true", "data-tool": id },
        h("span", { className: "tl-grip", title: "Drag to reorder" }, icon("grip")),
        h("span", { className: "tl-ic" }, icon(t.icon)),
        h("span", { className: "tl-name" }, t.label),
        iconBtn("arrowUp", "Move up", () => movePinned(id, i - 1), i === 0 ? "dim" : ""),
        iconBtn("arrowDown", "Move down", () => movePinned(id, i + 1), i === list.length - 1 ? "dim" : ""),
        removeBtn(id),
        iconBtn("x", `Unpin ${t.label}`, () => togglePinned(id)),
      );
      row.addEventListener("dragstart", (e) => {
        dragTool = id;
        e.dataTransfer?.setData("text/plain", id);
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
        row.classList.add("dragging");
      });
      row.addEventListener("dragend", () => {
        dragTool = null;
        row.classList.remove("dragging");
      });
      row.addEventListener("dragover", (e) => {
        if (!dragTool || dragTool === id) return;
        e.preventDefault();
        const r = row.getBoundingClientRect();
        row.classList.toggle("drop-before", e.clientY < r.top + r.height / 2);
        row.classList.toggle("drop-after", e.clientY >= r.top + r.height / 2);
      });
      row.addEventListener("dragleave", () => row.classList.remove("drop-before", "drop-after"));
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        const from = dragTool;
        if (!from || from === id) return;
        const after = row.classList.contains("drop-after");
        const rest = list.filter((x) => x !== from);
        movePinned(from, rest.indexOf(id) + (after ? 1 : 0));
      });
      return row;
    };
    const otherRow = (id: string) => {
      const t = toolInfo(id)!;
      return h(
        "div",
        { className: "tl-row" },
        h("span", { className: "tl-ic" }, icon(t.icon)),
        h("span", { className: "tl-name" }, t.label),
        removeBtn(id),
        h("button", { className: "set-btn", onclick: () => togglePinned(id) }, icon("plus"), "Add"),
      );
    };
    const input = (key: string, placeholder: string, label: string) => {
      const el = h("input", { className: "size-input", placeholder, "aria-label": label, "data-key": key }) as HTMLInputElement;
      el.value = texts[key] ?? "";
      el.addEventListener("input", () => (texts[key] = el.value));
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          addLink();
        }
      });
      return el;
    };
    return [
      h("div", { className: "share-sec" }, h("span", {}, "Toolbar items")),
      h(
        "div",
        { className: "set-card tl-list" },
        ...(list.length ? list.map(pinnedRow) : [h("div", { className: "tl-empty" }, "Nothing pinned: only the menu button shows.")]),
      ),
      others.length > 0 && h("div", { className: "share-sec" }, h("span", {}, "More items")),
      others.length > 0 && h("div", { className: "set-card tl-list" }, ...others.map(otherRow)),
      h("div", { className: "share-sec" }, h("span", {}, "Add a link")),
      h(
        "div",
        { className: "set-card size-custom tl-add" },
        input("link-label", "Name, e.g. Staging", "Link name"),
        input("link-url", "https://…", "Link URL"),
        h("button", { className: "ag-btn primary", onclick: addLink }, "Add"),
      ),
      errors.links && h("div", { className: "share-msg bad" }, errors.links),
      h(
        "div",
        { className: "tl-foot" },
        h("span", {}, "Tip: hover any menu item and click its pin to add or remove it."),
        prefs.toolbar && h("button", { className: "set-btn", onclick: () => savePrefs({ toolbar: [...DEFAULT_TOOLBAR] }) }, "Reset"),
      ),
    ];
  }

  function settingsView(): Child[] {
    const back = () => ((menuView = "actions"), (autofocusKey = "menu"), render());
    const sw = (on: boolean, label: string, onChange: (v: boolean) => void) =>
      h(
        "button",
        { className: `switch ${on ? "on" : ""}`, role: "switch", "aria-checked": on ? "true" : "false", "aria-label": label, onclick: () => onChange(!on) },
        h("span", { className: "knob" }),
      );
    const seg = <T extends string>(value: T, opts: [T, string, IconName?][], label: string, onPick: (v: T) => void) =>
      h(
        "div",
        { className: "seg", role: "radiogroup", "aria-label": label },
        ...opts.map(([v, text, ic]) =>
          h(
            "button",
            { className: `seg-opt ${v === value ? "on" : ""}`, role: "radio", "aria-checked": v === value ? "true" : "false", onclick: () => v !== value && onPick(v) },
            ic && icon(ic),
            text,
          ),
        ),
      );
    const row = (label: string, desc: string, control: Node) =>
      h("div", { className: "set-row" }, h("div", { className: "grow" }, h("b", {}, label), desc && h("span", {}, desc)), control);

    return [
      h(
        "div",
        { className: "cmd-head share-head" },
        h("button", { className: "icon-btn", title: "Back (Esc)", "aria-label": "Back", onclick: back }, icon("back")),
        h("div", { className: "share-title" }, h("b", {}, "Settings"), h("span", {}, "Synced to your Fixes account")),
      ),
      h(
        "div",
        { className: "cmd-body share-body set-body" },
        h("div", { className: "share-sec first" }, h("span", {}, "Appearance")),
        h(
          "div",
          { className: "set-card" },
          h(
            "div",
            { className: "set-row stack-row" },
            h("div", { className: "grow" }, h("b", {}, "Theme"), h("span", {}, "Also used by the dashboard")),
            seg<Theme>(
              theme,
              [
                ["auto", "Auto", "monitor"],
                ["light", "Light", "sun"],
                ["dark", "Dark", "moon"],
              ],
              "Theme",
              (t) => savePrefs({ theme: t === "auto" ? "system" : t }),
            ),
          ),
        ),
        h("div", { className: "share-sec" }, h("span", {}, "Comments")),
        h(
          "div",
          { className: "set-card" },
          row("Show comments on page", "Pins where each comment was left", sw(prefs.showPins, "Show comments on page", (v) => savePrefs({ showPins: v }))),
          row("Show resolved comments", "Keep resolved pins visible", sw(prefs.showResolved, "Show resolved comments", (v) => savePrefs({ showResolved: v }))),
          h(
            "div",
            { className: "set-row stack-row" },
            h("div", { className: "grow" }, h("b", {}, "Comment list opens on"), h("span", {}, "What the Comments panel shows first")),
            seg<Prefs["inboxFilter"]>(
              prefs.inboxFilter,
              [
                ["open", "Open"],
                ["resolved", "Resolved"],
                ["all", "All"],
              ],
              "Comment list opens on",
              (v) => savePrefs({ inboxFilter: v }),
            ),
          ),
        ),
        h("div", { className: "share-sec" }, h("span", {}, "Keyboard")),
        h(
          "div",
          { className: "set-card" },
          row("Keyboard shortcuts", "C, E, I, W, X and H. Esc and Ctrl + . always work", sw(prefs.shortcuts, "Keyboard shortcuts", (v) => savePrefs({ shortcuts: v }))),
        ),
        h("div", { className: "share-sec" }, h("span", {}, "Toolbar")),
        h(
          "div",
          { className: "set-card" },
          h(
            "div",
            { className: "set-row stack-row" },
            h("div", { className: "grow" }, h("b", {}, "Layout"), h("span", {}, "Vertical docks on the right; horizontal sits at the bottom")),
            seg<"vertical" | "horizontal">(
              prefs.layout ?? "vertical",
              [
                ["vertical", "Vertical"],
                ["horizontal", "Horizontal"],
              ],
              "Toolbar layout",
              (v) => {
                // Each layout has its own home spot, so a moved toolbar goes back to it.
                pos = null;
                store.set(POS_KEY, null);
                savePrefs({ layout: v });
              },
            ),
          ),
          row(
            "Position",
            pos ? "Moved by you" : horizontal() ? "Centred at the bottom" : "Right edge, centred",
            h("button", { className: "set-btn", disabled: !pos, onclick: () => (resetPos(), render()) }, "Reset"),
          ),
          row("Hide toolbar", "Bring it back with Ctrl + .", h("button", { className: "set-btn", onclick: () => setHidden(true) }, "Hide")),
        ),
        ...toolbarItemsSettings(),
        errors.prefs && h("div", { className: "share-msg bad" }, errors.prefs),
      ),
      h(
        "div",
        { className: "share-foot" },
        h(
          "button",
          { className: "share-copy", title: "Profile, notifications and workspace", onclick: () => openTab(`${API}/settings/preferences`) },
          icon("external"),
          "All settings",
        ),
        h("button", { className: "share-done", onclick: () => ((accountMenu = false), (menuView = "actions"), render()) }, "Done"),
      ),
    ];
  }

  function menuGroups(): { title: string; items: MenuItem[] }[] {
    const close = () => {
      accountMenu = false;
      menuQuery = "";
    };
    const unread = all.filter(isUnread).length;
    const tools: MenuItem[] = [
      { id: "inspect", label: inspecting ? "Stop inspecting" : "Inspect CSS", icon: "inspect", kbd: "X", run: () => (close(), toggleInspect()) },
      { id: "edit", label: quickEdit ? "Stop quick edit" : "Quick edit text", icon: "pencil", kbd: "E", run: () => (close(), toggleQuickEdit()) },
      { id: "commit", label: "Commit & push", icon: "gitCommit", run: () => (close(), toggleAgent()) },
    ];
    const linkItems: MenuItem[] = links().map((l) => ({ id: `link:${l.id}`, label: l.label, icon: "link", ext: true, run: () => (close(), openTab(l.url)) }));
    return [
      {
        title: "Comments",
        items: [
          { id: "comment", label: commenting ? "Stop commenting" : "Comment", icon: "comment", kbd: "C", run: () => (close(), toggleCommenting()) },
          { id: "share", label: "Share access", icon: "userPlus", run: openShare },
          {
            id: "inbox",
            label: "View comments",
            icon: "inbox",
            kbd: "I",
            badge: unread ? (unread > 99 ? "99+" : String(unread)) : undefined,
            run: () => (close(), (inbox = true), render()),
          },
          { id: "pins", label: showPins ? "Hide comments on page" : "Show comments on page", icon: showPins ? "eyeOff" : "eye", kbd: "H", run: () => (close(), togglePins()) },
          {
            id: "resolved",
            label: showResolvedPins ? "Hide resolved comments" : "Show resolved comments",
            icon: "checkCircle",
            run: () => (close(), (showResolvedPins = !showResolvedPins), render()),
          },
        ],
      },
      {
        title: "Tools",
        items: [
          ...tools,
          { id: "size", label: "Window size", icon: "resize", kbd: "W", isNew: !store.get(SIZE_SEEN_KEY), run: openSize },
          themeItem(),
          hideItem(),
          { id: "settings", label: "Settings", icon: "settings", run: openSettings },
        ],
      },
      ...(linkItems.length ? [{ title: "Links", items: linkItems }] : []),
      { title: "Account", items: [{ id: "signout", label: "Sign out", icon: "logout", danger: true, run: () => (close(), signOut()) }] },
    ];
  }

  // ---------- window size: preview the site at device sizes ----------
  // A page can only resize a window it opened, so the first pick opens this page in its own window at
  // that size; inside that window, later picks resize it in place.
  const SIZE_SEEN_KEY = "fb_seen_window_size"; // the "New" badge goes once the feature has been opened
  const SIZE_WINDOW = "fixes-window-size";
  const SIZE_PRESETS: { group: string; items: [string, number, number][] }[] = [
    { group: "Phone", items: [["Small phone", 360, 640], ["iPhone 15", 393, 852], ["iPhone 15 Pro Max", 430, 932], ["Pixel 8", 412, 915]] },
    { group: "Tablet", items: [["iPad mini", 768, 1024], ["iPad Air", 820, 1180], ["iPad Pro 12.9″", 1024, 1366]] },
    { group: "Desktop", items: [["Laptop", 1280, 800], ["MacBook Air", 1440, 900], ["Desktop HD", 1920, 1080]] },
  ];
  const inSizeWindow = () => window.name === SIZE_WINDOW && !!window.opener;
  let sizeTarget: { w: number; h: number } | null = null; // last size picked, for the "current" mark

  /** W: open the Window size panel, or close it when it's already open. */
  function toggleSize() {
    if (accountMenu && menuView === "size") {
      accountMenu = false;
      menuView = "actions";
      return render();
    }
    openSize();
  }

  function openSize() {
    store.set(SIZE_SEEN_KEY, "1");
    accountMenu = true;
    menuView = "size";
    inbox = inspecting = false;
    inspected = null;
    texts["size-w"] ??= String(innerWidth);
    texts["size-h"] ??= String(innerHeight);
    render();
  }

  function applySize(w: number, hgt: number) {
    if (!Number.isFinite(w) || !Number.isFinite(hgt)) return flash("Enter a width and height in pixels");
    w = Math.round(clamp(w, 240, 7680));
    hgt = Math.round(clamp(hgt, 240, 4320));
    sizeTarget = { w, h: hgt };
    // Ask for the page area (viewport) to be w × h; the window frame comes on top of that.
    const fit = (win: Window) => {
      try {
        win.resizeBy(w - win.innerWidth, hgt - win.innerHeight);
      } catch {
        /* not allowed */
      }
    };
    if (inSizeWindow()) {
      fit(window);
      setTimeout(() => {
        const off = Math.abs(innerWidth - w) > 2 || Math.abs(innerHeight - hgt) > 2;
        flash(off ? `Resized to ${innerWidth} × ${innerHeight}; your screen may be too small for ${w} × ${hgt}` : `Window set to ${w} × ${hgt}`);
        render();
      }, 150);
      return;
    }
    const win = window.open(location.href, SIZE_WINDOW, `popup,width=${w},height=${hgt}`);
    if (!win) return flash("Your browser blocked the window. Allow pop-ups for this site and try again.");
    try {
      win.addEventListener("load", () => fit(win));
    } catch {
      /* another origin: the size from window.open stands */
    }
    fit(win); // an already-open size window gets resized right away
    win.focus();
    flash(`Opened this page at ${w} × ${hgt}`);
  }

  function sizeView(): Child[] {
    const back = () => ((menuView = "actions"), (autofocusKey = "menu"), render());
    const near = (w: number, hgt: number) => Math.abs(innerWidth - w) <= 2 && Math.abs(innerHeight - hgt) <= 2;
    const current = (w: number, hgt: number) => (inSizeWindow() ? near(w, hgt) : sizeTarget?.w === w && sizeTarget?.h === hgt);
    const num = (key: string, label: string) => {
      const input = h("input", { className: "size-input mono", type: "number", min: "240", max: "7680", inputmode: "numeric", "aria-label": label, "data-key": key }) as HTMLInputElement;
      input.value = texts[key] ?? "";
      input.addEventListener("input", () => (texts[key] = input.value));
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          applyCustom();
        }
      });
      return input;
    };
    const applyCustom = () => applySize(parseInt(texts["size-w"] ?? "", 10), parseInt(texts["size-h"] ?? "", 10));
    return [
      h(
        "div",
        { className: "cmd-head share-head" },
        h("button", { className: "icon-btn", title: "Back (Esc)", "aria-label": "Back", onclick: back }, icon("back")),
        h(
          "div",
          { className: "share-title" },
          h("b", {}, "Window size", h("span", { className: "new-badge" }, "New")),
          h("span", {}, inSizeWindow() ? "Resizes this preview window" : "Opens this page in a window of that size"),
        ),
      ),
      h(
        "div",
        { className: "cmd-body share-body set-body" },
        h("div", { className: "size-now" }, "Current page area", h("b", { className: "mono" }, `${innerWidth} × ${innerHeight}`)),
        ...SIZE_PRESETS.flatMap(({ group, items }) => [
          h("div", { className: "share-sec" }, h("span", {}, group)),
          h(
            "div",
            { className: "set-card size-list" },
            ...items.map(([name, w, hgt]) =>
              h(
                "button",
                { className: `size-opt ${current(w, hgt) ? "on" : ""}`, onclick: () => applySize(w, hgt) },
                h("span", { className: "grow" }, name),
                h("span", { className: "mono dim" }, `${w} × ${hgt}`),
                current(w, hgt) && icon("check"),
              ),
            ),
          ),
        ]),
        h("div", { className: "share-sec" }, h("span", {}, "Custom")),
        h(
          "div",
          { className: "set-card size-custom" },
          num("size-w", "Width in pixels"),
          h("span", { className: "dim" }, "×"),
          num("size-h", "Height in pixels"),
          h("button", { className: "ag-btn primary", onclick: applyCustom }, "Apply"),
        ),
        h("p", { className: "size-note" }, "Sizes are the page area (viewport), in CSS pixels. Windows can't be bigger than your screen."),
      ),
    ];
  }

  // ---------- share access ----------
  function openShare() {
    if (!me) return askSignIn();
    accountMenu = true;
    menuView = "share";
    inbox = inspecting = false;
    inspected = null;
    shareResult = null;
    autofocusKey = "share";
    loadAccess();
    render();
  }

  async function loadAccess() {
    try {
      access = await api<Access>(`/api/widget/invites?key=${encodeURIComponent(KEY!)}`);
    } catch (e) {
      shareResult = { ok: false, text: (e as Error).message };
    }
    render();
  }

  const sendInvite = () =>
    run("share", async () => {
      const email = (texts.share ?? "").trim();
      if (!email) return;
      shareResult = null;
      const res = await api<{ link: string; emailed: boolean; emailError?: string }>("/api/widget/invites", {
        method: "POST",
        body: JSON.stringify({ key: KEY, email, url: location.href }),
      });
      texts.share = "";
      shareResult = res.emailed
        ? { ok: true, text: `Invite emailed to ${email}.` }
        : { ok: true, text: `Invite created for ${email}, but email isn't set up on this Fixes server. Send them this link:`, link: res.link };
      autofocusKey = "share";
      await loadAccess();
    });

  const setLinkSharing = (on: boolean, reset = false) =>
    run("join", async () => {
      const res = await api<{ join: NonNullable<Access["join"]> }>("/api/widget/invites", {
        method: "PATCH",
        body: JSON.stringify({ key: KEY, linkSharing: on, reset }),
      });
      if (access) access.join = res.join;
      // The General access card already shows the new state; only a reset needs spelling out.
      shareResult = reset ? { ok: true, text: "New link created. The old link no longer works." } : null;
    });

  const resendInvite = (email: string) =>
    run(`resend:${email}`, async () => {
      shareResult = null;
      const res = await api<{ link: string; emailed: boolean }>("/api/widget/invites", {
        method: "POST",
        body: JSON.stringify({ key: KEY, email, url: location.href }),
      });
      shareResult = res.emailed
        ? { ok: true, text: `Invite sent again to ${email}.` }
        : { ok: true, text: `Email isn't set up on this Fixes server. Send ${email} this link:`, link: res.link };
      await loadAccess();
    }).then(() => {
      if (errors[`resend:${email}`]) {
        shareResult = { ok: false, text: errors[`resend:${email}`] };
        render();
      }
    });

  const revokeInvite = (id: string, email: string) =>
    run(`revoke:${id}`, async () => {
      await api(`/api/widget/invites?key=${encodeURIComponent(KEY!)}&id=${encodeURIComponent(id)}`, { method: "DELETE" });
      shareResult = { ok: true, text: `Invite for ${email} revoked.` };
      await loadAccess();
    });

  function shareView(): Child[] {
    const input = h("input", {
      className: "share-input",
      type: "text",
      inputmode: "email",
      autocomplete: "email",
      placeholder: "Add people by email",
      "data-key": "share",
      "aria-label": "Email address to invite",
      value: texts.share ?? "",
    });
    input.addEventListener("input", () => {
      texts.share = input.value;
      inviteBtn.disabled = !input.value.trim() || !!busy.share;
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        sendInvite();
      }
    });
    const inviteBtn = h(
      "button",
      { className: "share-send", disabled: !(texts.share ?? "").trim() || !!busy.share, onclick: sendInvite },
      busy.share ? h("span", { className: "spin" }) : "",
      busy.share ? "Inviting" : "Invite",
    );
    const pageWith = (k: string, v: string) => {
      const u = new URL(location.href);
      for (const p of [...u.searchParams.keys()]) if (p.startsWith("fixes_")) u.searchParams.delete(p);
      u.searchParams.set(k, v);
      u.hash = "";
      return u.toString();
    };
    const pageLink = pageWith("fixes_invite", "1");
    const join = access?.join;
    const joinLink = join?.enabled && join.token ? pageWith("fixes_join", join.token) : "";
    const expires = (iso: string) => {
      const d = Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400_000));
      return d <= 1 ? "expires today" : `expires in ${d} days`;
    };
    const people = (access?.members.length ?? 0) + (access?.invites.length ?? 0);
    const close = () => ((accountMenu = false), (menuView = "actions"), render());

    const general = join
      ? h(
          "div",
          { className: `share-access ${join.enabled ? "on" : ""}` },
          h(
            "div",
            { className: "share-access-row" },
            h("span", { className: "share-access-ic" }, icon(join.enabled ? "globe" : "lock")),
            h(
              "div",
              { className: "grow" },
              h("b", {}, join.enabled ? "Anyone with the link" : "Restricted"),
              h(
                "span",
                {},
                join.enabled
                  ? "Can join and comment after Google sign-in"
                  : join.canManage
                    ? "Only people you invite can comment"
                    : "Only invited people · owners can change this",
              ),
            ),
            join.canManage &&
              h(
                "button",
                {
                  className: `switch ${join.enabled ? "on" : ""}`,
                  role: "switch",
                  "aria-checked": join.enabled ? "true" : "false",
                  "aria-label": "Anyone with the link can join",
                  title: join.enabled ? "Turn off link sharing" : "Let anyone with the link join",
                  disabled: !!busy.join,
                  onclick: () => setLinkSharing(!join.enabled),
                },
                h("span", { className: "knob" }),
              ),
          ),
          joinLink &&
            h(
              "div",
              { className: "share-link" },
              h("span", { className: "mono", title: joinLink }, joinLink.replace(/^https?:\/\//, "")),
              join.canManage && h("button", { className: "link", title: "Make a new link; the current one stops working", onclick: () => setLinkSharing(true, true) }, "Reset"),
            ),
        )
      : h("div", { className: "share-access skeleton" });

    return [
      h(
        "div",
        { className: "cmd-head share-head" },
        h(
          "button",
          { className: "icon-btn", title: "Back (Esc)", "aria-label": "Back", onclick: () => ((menuView = "actions"), (autofocusKey = "menu"), render()) },
          icon("back"),
        ),
        h("div", { className: "share-title" }, h("b", {}, `Share ${project?.name ?? "this site"}`), h("span", {}, location.host)),
      ),
      h(
        "div",
        { className: "cmd-body share-body" },
        h("label", { className: "share-invite" }, icon("mail"), input, inviteBtn),
        errors.share
          ? h("div", { className: "share-msg bad" }, errors.share)
          : shareResult
            ? h(
                "div",
                { className: `share-msg ${shareResult.ok ? "ok" : "bad"}` },
                h("div", { className: "share-msg-text" }, shareResult.ok && icon("check"), h("span", {}, shareResult.text)),
                shareResult.link &&
                  h(
                    "div",
                    { className: "share-link" },
                    h("span", { className: "mono" }, shareResult.link),
                    copyBtn("share-result", "link", "Copy invite link", () => navigator.clipboard.writeText(shareResult!.link!)),
                  ),
              )
            : h("p", { className: "share-hint" }, "They sign in with Google using this address, then can comment on any page."),

        h("div", { className: "share-sec" }, h("span", {}, "People with access"), access && h("span", { className: "share-n" }, String(people))),
        !access &&
          h(
            "div",
            { className: "share-people", "aria-busy": "true", "aria-label": "Loading people with access" },
            ...[62, 48, 56].map((w) =>
              h(
                "div",
                { className: "share-person sk-row", "aria-hidden": "true" },
                h("span", { className: "sk sk-av" }),
                h("div", { className: "grow" }, h("span", { className: "sk sk-line", style: `width:${w}%` }), h("span", { className: "sk sk-line sm", style: `width:${w + 18}%` })),
                h("span", { className: "sk sk-role" }),
              ),
            ),
          ),
        access &&
          h(
            "div",
            { className: "share-people" },
            ...access.members.map((m) =>
              h(
                "div",
                { className: "share-person" },
                avatar(m.name, 32, m.avatarUrl),
                h("div", { className: "grow" }, h("b", {}, m.name, me && m.id === me.id ? h("span", { className: "you" }, "You") : ""), h("span", {}, m.email)),
                h("span", { className: `role ${m.role}` }, m.role === "owner" ? "Owner" : "Member"),
              ),
            ),
            ...access.invites.map((i) =>
              h(
                "div",
                { className: "share-person pending" },
                h("span", { className: "avatar ghost" }, icon("mail")),
                h("div", { className: "grow" }, h("b", {}, i.email), h("span", {}, `Invite sent · ${expires(i.expiresAt)}`)),
                h("span", { className: "role pending" }, "Pending"),
                h(
                  "button",
                  {
                    className: "share-resend",
                    title: `Email ${i.email} a new invite (the old link stops working)`,
                    disabled: !!busy[`resend:${i.email}`],
                    onclick: () => resendInvite(i.email),
                  },
                  busy[`resend:${i.email}`] ? "Sending…" : "Resend",
                ),
                i.canRevoke && iconBtn("trash", `Revoke invite for ${i.email}`, () => revokeInvite(i.id, i.email), "danger revoke"),
              ),
            ),
          ),

        h("div", { className: "share-sec" }, h("span", {}, "General access")),
        general,
        errors.join && h("div", { className: "share-msg bad" }, errors.join),
      ),
      h(
        "div",
        { className: "share-foot" },
        h(
          "button",
          {
            className: `share-copy ${copiedKey === "share-foot" ? "copied" : ""}`,
            title: joinLink ? "Anyone with this link can join" : "Opens this page; works for people who have access",
            onclick: () => copyText(joinLink || pageLink, "share-foot", "Link"),
          },
          icon(copiedKey === "share-foot" ? "check" : "link"),
          copiedKey === "share-foot" ? "Copied" : joinLink ? "Copy join link" : "Copy page link",
        ),
        h("button", { className: "share-done", onclick: close }, "Done"),
      ),
    ];
  }

  const kbdCaps = (k?: string) => k && h("span", { className: "kbds" }, ...k.split(" ").map((c) => h("span", { className: "kbd" }, c)));

  /** Signed out: what Fixes is, one button to sign in, and the tools that work without an account. */
  function welcomePanel() {
    const joining = !!store.get(JOIN_KEY);
    const items: MenuItem[] = [
      { id: "inbox", label: "Read comments", icon: "inbox", kbd: "I", run: () => ((accountMenu = false), (inbox = true), render()) },
      { id: "inspect", label: "Inspect CSS", icon: "inspect", kbd: "X", run: () => ((accountMenu = false), toggleInspect()) },
      { id: "size", label: "Window size", icon: "resize", kbd: "W", run: () => ((accountMenu = false), toggleSize()) },
      themeItem(),
      hideItem(),
    ];
    const feats: [IconName, string][] = [
      ["comment", "Comments"],
      ["inbox", "Inbox"],
      ["at", "Mentions"],
      ["inspect", "Inspect CSS"],
      ["userPlus", "Share access"],
      ["moon", "Light & dark"],
    ];
    const feat = ([n, t]: [IconName, string]) => h("span", { className: "wl-feat", "aria-label": t }, icon(n));
    return h(
      "div",
      { "data-fx": "menu", className: `cmd dk welcome${enter("menu")}`, role: "dialog", "aria-label": "Fixes" },
      h(
        "div",
        { className: "wl-hero" },
        h("div", { className: "wl-icons", "aria-hidden": "true" }, ...feats.slice(0, 3).map(feat), h("span", { className: "wl-logo" }, icon("logo")), ...feats.slice(3).map(feat)),
        h("b", { className: "wl-title" }, "Fixes"),
        h("span", { className: "wl-sub" }, joining ? "You've been given a link to join this site." : "Sign in to comment. Everything else works without an account."),
        h(
          "button",
          {
            className: "wl-cta",
            disabled: signingIn,
            "data-key": "menu",
            onclick: () => signIn(),
          },
          signingIn ? h("span", { className: "spin" }) : icon("google"),
          signingIn ? "Waiting for Google…" : "Continue with Google",
        ),
        signingIn
          ? h("button", { className: "link wl-cancel", onclick: () => (stopSignIn(), render()) }, "Cancel")
          : h("span", { className: "wl-fine" }, joining ? "You'll join as a member and can comment right away." : "Only people with access can comment."),
      ),
      h(
        "div",
        { className: "wl-list" },
        ...items.map((i) =>
          h(
            "button",
            { className: "cmd-item", onclick: i.run },
            icon(i.icon),
            h("span", { className: "label" }, i.label),
            themeValue(i),
            kbdCaps(i.kbd),
            i.ext && h("span", { className: "ext" }, icon("external")),
          ),
        ),
      ),
    );
  }

  function menuPanel() {
    if (!me && menuView === "size")
      return h("div", { "data-fx": "menu", className: `cmd dk share settings size${enter("menu")}`, role: "dialog", "aria-label": "Window size" }, ...sizeView());
    if (!me) return welcomePanel();
    const q = menuQuery.trim().toLowerCase();
    const groups = menuGroups()
      .map((g) => ({ ...g, items: g.items.filter((i) => !q || i.label.toLowerCase().includes(q) || g.title.toLowerCase().includes(q)) }))
      .filter((g) => g.items.length);
    const flat = groups.flatMap((g) => g.items);
    menuIndex = Math.min(menuIndex, Math.max(0, flat.length - 1));

    const input = h("input", { className: "cmd-input", placeholder: "What do you need?", "data-key": "menu", "aria-label": "Search actions", value: menuQuery });
    input.addEventListener("input", () => {
      menuQuery = input.value;
      menuIndex = 0;
      render();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!flat.length) return;
        menuIndex = (menuIndex + (e.key === "ArrowDown" ? 1 : flat.length - 1)) % flat.length;
        render();
      } else if (e.key === "Enter") {
        e.preventDefault();
        flat[menuIndex]?.run();
      }
    });

    // Which site you're on: a lettered tile with a live dot, the name, and where on the site you are.
    const siteName = project?.name ?? "Fixes";
    const tileHue = [...siteName].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);
    const path = pathOf(location.href);
    const extra = members.length - 3;
    const status = h(
      "div",
      { className: "cmd-status v2" },
      h(
        "span",
        { className: "site-tile", style: `--th:${tileHue}`, "aria-hidden": "true" },
        siteName.trim().charAt(0).toUpperCase() || "F",
        h("span", { className: "live", title: "Connected" }),
      ),
      h(
        "div",
        { className: "meta" },
        h("b", {}, siteName),
        h("span", { title: location.href }, h("span", { className: "host" }, location.host), path !== "/" && h("span", { className: "path" }, path)),
      ),
      h(
        "button",
        { className: "stack v2", title: members.length ? `${members.length} with access · Share` : "Share access", "aria-label": "Share access", onclick: openShare },
        ...members.slice(0, 3).map((m) => avatar(m.name, 22, m.avatarUrl)),
        extra > 0 && h("span", { className: "more" }, `+${extra}`),
        h("span", { className: "add" }, icon("userPlus")),
      ),
    );

    if (menuView === "share")
      return h("div", { "data-fx": "menu", className: `cmd dk share${enter("menu")}`, role: "dialog", "aria-label": "Share access" }, ...shareView());
    if (menuView === "settings")
      return h("div", { "data-fx": "menu", className: `cmd dk share settings${enter("menu")}`, role: "dialog", "aria-label": "Settings" }, ...settingsView());
    if (menuView === "size")
      return h("div", { "data-fx": "menu", className: `cmd dk share settings size${enter("menu")}`, role: "dialog", "aria-label": "Window size" }, ...sizeView());

    let n = -1;
    return h(
      "div",
      { "data-fx": "menu", className: `cmd dk${enter("menu")}`, role: "dialog", "aria-label": "Fixes toolbar" },
      h("div", { className: "cmd-head" }, h("span", { className: "cmd-chip" }, "Fixes"), h("div", { className: "cmd-search" }, input, h("span", { className: "kbd" }, "Esc"))),
      h(
        "div",
        { className: "cmd-body" },
        status,
        ...groups.map((g) =>
          h(
            "div",
            { className: "cmd-group" },
            h("div", { className: "cmd-title" }, g.title),
            ...g.items.map((i) => {
              const idx = ++n;
              const btn = h(
                "button",
                {
                  className: `cmd-item ${idx === menuIndex ? "sel" : ""} ${i.danger ? "danger" : ""}`,
                  onmouseenter: () => {
                    if (menuIndex === idx) return;
                    menuIndex = idx;
                    root.querySelectorAll(".cmd-item").forEach((b, j) => b.classList.toggle("sel", j === idx));
                  },
                  onclick: i.run,
                },
                icon(i.icon),
                h("span", { className: "label" }, i.label),
                i.badge && h("span", { className: "count" }, i.badge),
                i.isNew && h("span", { className: "new-badge" }, "New"),
                themeValue(i),
                kbdCaps(i.kbd),
                i.ext && h("span", { className: "ext" }, icon("external")),
                pinnable(i.id) &&
                  h(
                    "span",
                    {
                      className: `pin-tg ${pinned().includes(i.id) ? "on" : ""}`,
                      role: "button",
                      tabindex: "-1",
                      title: pinned().includes(i.id) ? "Unpin from toolbar" : "Pin to toolbar",
                      "aria-label": pinned().includes(i.id) ? `Unpin ${i.label} from toolbar` : `Pin ${i.label} to toolbar`,
                      onclick: (e: Event) => {
                        e.stopPropagation();
                        togglePinned(i.id);
                      },
                    },
                    icon("pin"),
                  ),
              );
              return btn;
            }),
          ),
        ),
        !flat.length && h("div", { className: "cmd-empty" }, `Nothing matches “${menuQuery}”`),
      ),
    );
  }

  /** Latest unread comments, beside the pill. Hidden while another panel is open or after dismissing. */
  function unreadPeek() {
    if (!me || inbox || draft || commenting || inspecting || activeId) return null;
    const latest = (t: Thread) => {
      const msgs: (Thread | Reply)[] = [t, ...t.replies].filter((m) => m.authorId !== me!.id);
      return msgs[msgs.length - 1] ?? t;
    };
    const unread = all
      .filter(isUnread)
      .map((t) => ({ t, m: latest(t), at: lastActivity(t).at }))
      .sort((a, b) => (a.at < b.at ? 1 : -1));
    if (!unread.length || unread[0].at <= peekHidden) return null;
    const dismiss = () => {
      peekHidden = unread[0].at;
      store.set(`fb_peek:${KEY}`, peekHidden);
      render();
    };
    return h(
      "div",
      { "data-fx": "peek", className: `peek dk${enter("peek")}`, role: "region", "aria-label": "Unread comments" },
      closeBtn("Hide for now", dismiss),
      h(
        "div",
        { className: "peek-head" },
        h("span", { className: "udot" }),
        h("b", {}, `${unread.length} unread`),
        h("span", { className: "grow" }),
        h("button", { className: "link", onclick: () => (markSeen(...unread.map((u) => u.t)), render()) }, "Mark all read"),

      ),
      ...unread.slice(0, 3).map(({ t, m }) =>
        h(
          "button",
          { className: "peek-item", onclick: () => focusThread(t), title: "Open this comment" },
          avatar(m.authorName, 28, m.authorAvatarUrl),
          h(
            "span",
            { className: "peek-text" },
            h(
              "span",
              { className: "peek-meta" },
              h("b", {}, m.authorName),
              h("span", { className: "mono" }, project ? `${project.prefix}-${t.number}` : `#${t.number}`),
              m !== t && h("span", { className: "tag" }, "replied"),
              h("span", {}, ago(m.createdAt)),
            ),
            h("span", { className: "peek-body" }, m.body),
            t.pageUrl !== normalisePage(location.href) && h("span", { className: "peek-page mono" }, pathOf(t.fullUrl)),
          ),
        ),
      ),
      unread.length > 3 && h("button", { className: "peek-more", onclick: () => ((inbox = true), render()) }, `View all ${unread.length} in Inbox`),
    );
  }

  function toolbar() {
    const unread = all.filter(isUnread).length;
    const tb = h("div", {
      className: `toolbar dock dk${horizontal() ? " hz" : ""}`,
      role: "toolbar",
      "aria-label": "Fixes",
      "aria-orientation": horizontal() ? "horizontal" : "vertical",
    });
    tb.addEventListener("pointerdown", onDragStart);
    tb.addEventListener(
      "click",
      (e) => {
        if (!suppressClick) return;
        e.preventDefault();
        e.stopPropagation();
      },
      true,
    );
    // No visible handle: the whole pill drags. Double-click its edge to put it back.
    tb.addEventListener("dblclick", (e) => {
      if (e.composedPath()[0] === tb) resetPos();
    });
    toolbarEl = tb;

    const btn = (name: IconName, title: string, on: boolean, onclick: () => void, extra?: Child) =>
      h("button", { className: `tb ${on ? "on" : ""}`, title, "aria-label": title, "aria-pressed": on ? "true" : "false", onclick }, icon(name), extra);
    // A pill button whose panel is open turns into that panel's close button.
    const panelBtn = (name: IconName, title: string, panel: string, open: boolean, onclick: () => void, extra?: Child) =>
      open
        ? h(
            "button",
            { className: "tb on closer", title: `Close ${panel} (Esc)`, "aria-label": `Close ${panel}`, "aria-expanded": "true", onclick },
            icon("x"),
          )
        : h("button", { className: "tb", title, "aria-label": title, "aria-expanded": "false", onclick }, icon(name), extra);
    const toolbarBtn = panelBtn("menu", "Toolbar", menuView === "share" ? "Share access" : menuView === "settings" ? "Settings" : menuView === "size" ? "Window size" : "Toolbar", accountMenu, () => {
      accountMenu = !accountMenu;
      menuView = "actions";
      if (accountMenu) {
        inbox = false;
        agentOpen = false;
        inspecting = false;
        inspected = null;
      }
      menuQuery = "";
      menuIndex = 0;
      if (accountMenu) autofocusKey = "menu";
      render();
    });
    // Signed out, the same toolbar works: reading comments, inspecting, window size and the rest need no account.
    // Only commenting (and the account features: quick edit, commit, share, settings) open the Google sign-in panel.
    {
      // The items people pinned, in their order (Settings → Toolbar items, or the pin on any menu row).
      const item = (id: string): Child => {
        const inMenu = (view: typeof menuView) => accountMenu && menuView === view;
        switch (id) {
          case "comment":
            return btn("comment", commenting ? "Stop commenting (C)" : "Comment (C)", commenting, toggleCommenting);
          case "edit":
            return btn("pencil", quickEdit ? "Stop quick edit (E)" : "Quick edit: change text or remove an element (E)", quickEdit, toggleQuickEdit);
          case "inbox":
            return panelBtn(
              "inbox",
              unread ? `Comments: ${unread} unread (I)` : "Comments (I)",
              "Comments",
              inbox,
              () => ((inbox = !inbox), (inboxSearch = null), (inboxMenu = false), (accountMenu = false), (agentOpen = false), (inspecting = false), (inspected = null), render()),
              unread > 0 && h("span", { className: "ucount" }, unread > 99 ? "99+" : String(unread)),
            );
          case "inspect":
            return panelBtn("inspect", "Inspect CSS (X)", "inspector", inspecting, toggleInspect);
          case "commit":
            return panelBtn(
              "gitCommit",
              "Commit & push with your AI assistant",
              "Commit",
              agentOpen,
              toggleAgent,
              agentRequests?.some((r) => r.status === "pending" || r.status === "in_progress") && h("span", { className: "bdot" }),
            );
          case "size":
            return btn("resize", "Window size (W)", inMenu("size"), toggleSize);
          case "share":
            return btn("userPlus", "Share access", inMenu("share"), () => (inMenu("share") ? ((accountMenu = false), render()) : openShare()));
          case "settings":
            return btn("settings", "Settings", inMenu("settings"), () => (inMenu("settings") ? ((accountMenu = false), render()) : openSettings()));
          case "pins":
            return btn(showPins ? "eyeOff" : "eye", showPins ? "Hide comments on page (H)" : "Show comments on page (H)", false, togglePins);
          case "resolved":
            return btn("checkCircle", showResolvedPins ? "Hide resolved comments" : "Show resolved comments", showResolvedPins, () => ((showResolvedPins = !showResolvedPins), render()));
          case "theme": {
            const i = THEMES.findIndex(([t]) => t === theme);
            return btn(THEMES[i][2], `Theme: ${THEMES[i][1]} (click to switch)`, false, () => setTheme(THEMES[(i + 1) % THEMES.length][0]));
          }
          case "hide":
            return btn("eyeOff", "Hide toolbar (Ctrl .)", false, () => setHidden(true));
          default: {
            const l = linkFor(id);
            return l ? h("button", { className: "tb", title: `${l.label} (opens in a new tab)`, "aria-label": l.label, onclick: () => openTab(l.url) }, icon("link")) : "";
          }
        }
      };
      tb.append(...pinned().map(item).filter((x): x is Node | string => !!x), toolbarBtn);
    }
    // An AI assistant is watching comments live (watch_feedback over MCP).
    if (me && agentLive())
      tb.append(
        h(
          "div",
          { className: "live-ai", title: agentWorking() ? `${agent!.name} is working on comments` : `${agent!.name} is watching comments live`, role: "status" },
          icon("sparkle"),
          h("span", { className: "live-dot" }),
        ),
      );
    // The open panel (menu, inbox or inspector) grows out of the pill itself: same surface, the pill's
    // buttons stay where they are on its edge. Dragging its header moves the pill and panel together.
    const panelKey = accountMenu ? "menu" : inbox ? "inbox" : inspecting ? "inspector" : me && agentOpen ? "agent" : null;
    if (panelKey) {
      tb.append(panelKey === "menu" ? menuPanel() : panelKey === "inbox" ? inboxPanel() : panelKey === "agent" ? agentPanel() : inspectorPanel());
      tb.classList.add("expanded");
    } else {
      const p = unreadPeek();
      if (p) tb.append(p);
    }
    if (toast) tb.append(h("div", { className: "toast", role: "status" }, toast));
    return tb;
  }

  // ---------- Commit / push: requests to the team's AI coding assistant ----------
  // The assistant (Claude Code, Cursor, …) is connected to Fixes over MCP. It can't be called from
  // here, so the request is queued; the assistant picks it up with list_agent_requests and reports
  // back with complete_agent_request. While the panel is open, the list refreshes until it's settled.
  const AGENT_LABEL: Record<AgentAction, string> = { commit: "Commit", push: "Push", commit_push: "Commit & push" };
  const AGENT_STATUS: Record<AgentRequest["status"], string> = { pending: "Waiting for assistant", in_progress: "Working…", done: "Done", failed: "Failed" };
  const agentBusy = () => !!agentRequests?.some((r) => r.status === "pending" || r.status === "in_progress");

  async function loadAgent() {
    if (!agentOpen || !me) {
      clearInterval(agentTimer);
      agentTimer = 0;
      return;
    }
    try {
      const { requests } = await api<{ requests: AgentRequest[] }>(`/api/widget/agent?key=${encodeURIComponent(KEY!)}`);
      agentRequests = requests;
      errors.agent = "";
    } catch (e) {
      errors.agent = (e as Error).message;
    }
    if (!agentBusy()) {
      clearInterval(agentTimer);
      agentTimer = 0;
    }
    render();
  }
  function pollAgent() {
    if (!agentTimer) agentTimer = window.setInterval(loadAgent, 5000);
  }
  function toggleAgent() {
    if (!me) return askSignIn();
    agentOpen = !agentOpen;
    if (agentOpen) {
      accountMenu = inbox = inspecting = false;
      inspected = null;
      autofocusKey = "agent";
      loadAgent().then(() => agentBusy() && pollAgent());
    }
    render();
  }
  const sendAgent = (action: AgentAction) =>
    run("agent", async () => {
      const { request } = await api<{ request: AgentRequest }>("/api/widget/agent", {
        method: "POST",
        body: JSON.stringify({ key: KEY, action, message: (texts.agent ?? "").trim() }),
      });
      agentRequests = [request, ...(agentRequests ?? [])].slice(0, 8);
      texts.agent = "";
      flash(`${AGENT_LABEL[action]} request sent to your assistant`);
      pollAgent();
    });

  function agentPanel() {
    const msg = h("textarea", {
      className: "ag-msg",
      placeholder: "Commit message or note for the assistant (optional)",
      "data-key": "agent",
      rows: 2,
    }) as HTMLTextAreaElement;
    msg.value = texts.agent ?? "";
    msg.addEventListener("input", () => (texts.agent = msg.value));
    msg.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        sendAgent("commit");
      }
    });
    const action = (a: AgentAction, primary = false) =>
      h("button", { className: `ag-btn ${primary ? "primary" : ""}`, disabled: !!busy.agent, onclick: () => sendAgent(a) }, AGENT_LABEL[a]);
    const list = agentRequests ?? [];
    return h(
      "div",
      { "data-fx": "agent", className: `cmd agent dk${enter("agent")}`, role: "dialog", "aria-label": "Commit and push" },
      h(
        "div",
        { className: "ag-head" },
        h("b", {}, "Commit & push"),
        h("span", {}, "Sends a request to the AI coding assistant connected to this project. It commits or pushes the work in its repository and reports back here."),
      ),
      h("div", { className: "ag-body" }, msg, h("div", { className: "ag-actions" }, action("commit", true), action("push"), action("commit_push"))),
      errors.agent && h("div", { className: "err ag-err" }, errors.agent),
      h("div", { className: "share-sec ag-sec" }, h("span", {}, "Recent requests")),
      agentRequests === null
        ? h("div", { className: "ag-empty" }, "Loading…")
        : !list.length
          ? h("div", { className: "ag-empty" }, "Nothing yet. Requests show up here until the assistant picks them up and reports back.")
          : h(
              "div",
              { className: "ag-list" },
              ...list.map((r) =>
                h(
                  "div",
                  { className: "ag-item" },
                  h(
                    "div",
                    { className: "ag-row" },
                    h("b", {}, AGENT_LABEL[r.action]),
                    h("span", { className: `ag-status ${r.status}` }, AGENT_STATUS[r.status]),
                    h("span", { className: "ag-when", title: new Date(r.createdAt).toLocaleString() }, `${r.authorName.split(" ")[0]} · ${ago(r.createdAt)}`),
                  ),
                  r.message && h("div", { className: "ag-note" }, r.message),
                  r.result && h("div", { className: `ag-result mono ${r.status}` }, r.result),
                ),
              ),
            ),
    );
  }

  // ---------- CSS inspector ----------
  const hex = (c: string) => {
    const m = c.match(/rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\)/);
    if (!m) return c;
    const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    if (a === 0) return "transparent";
    const hx = [m[1], m[2], m[3]].map((v) => Math.round(+v).toString(16).padStart(2, "0")).join("");
    return a < 1 ? `#${hx} · ${Math.round(a * 100)}%` : `#${hx}`;
  };
  const px = (v: string) => (v.endsWith("px") ? `${Math.round(parseFloat(v) * 10) / 10}` : v);
  const sides = (cs: CSSStyleDeclaration, p: string) => {
    const [t, r, b, l] = ["top", "right", "bottom", "left"].map((s) => px(cs.getPropertyValue(`${p}-${s}${p === "border" ? "-width" : ""}`)));
    return { t, r, b, l, text: t === r && r === b && b === l ? `${t}px` : `${t} ${r} ${b} ${l}` };
  };

  let lastInspected: Element | null = null;
  // What each row showed last render, so switching elements only animates the values that changed.
  let insVals = new Map<string, string>();
  function inspectorPanel() {
    const el = inspected?.isConnected ? inspected : null;
    // Element → element: the layout stays, only changed values animate. Empty ↔ element: fade the details in.
    const switched = !!el && !!lastInspected && el !== lastInspected;
    const swap = el !== lastInspected && !switched ? " ins-swap" : "";
    lastInspected = el;
    const prevVals = insVals;
    insVals = new Map();
    const chg = (key: string, v: Child) => {
      const raw = typeof v === "string" ? v : v instanceof Node ? (v.textContent ?? "") : "";
      insVals.set(key, raw);
      return switched && prevVals.get(key) !== raw ? " chg" : "";
    };
    const panel = h(
      "div",
      { "data-fx": "inspector", className: `inspector dk${enter("inspector")}`, role: "dialog", "aria-label": "CSS inspector" },
    );
    const head = h(
      "div",
      { className: "ins-head" },
      icon("inspect"),
      h("b", {}, "Inspect"),
      h("span", { className: "kbd" }, "X"),
      h("span", { className: "grow" }),

    );
    if (!el) {
      panel.append(
        head,
        h("div", { className: `ins-empty${swap}` }, h("span", { className: "empty-ic" }, icon("inspect")), h("b", {}, "Pick an element"), "Hover anything on the page, then click it to see its styles."),
      );
      return panel;
    }
    const cs = getComputedStyle(el);
    const d = describe(el);
    const color = (v: string) => h("span", { className: "sw-row" }, h("span", { className: "sw", style: `background:${v}` }), hex(v));
    let sec = "";
    const row = (k: string, v: Child) =>
      h("div", { className: `ins-row${chg(`${sec}:${k}`, v)}` }, h("span", { className: "k" }, k), h("span", { className: "v" }, v));
    // A section that wasn't there for the previous element (e.g. Typography) fades in.
    const section = (title: string, ...rows: Child[]) =>
      h("div", { className: `ins-sec${switched && !prevVals.has(`sec:${title}`) ? " ins-swap" : ""}` }, h("div", { className: "ins-title" }, title), ...rows);
    const open = (title: string) => (insVals.set(`sec:${title}`, ""), (sec = title));
    const edges = (cls: string, label: string, e: { t: string; r: string; b: string; l: string }, inner: Child) =>
      h(
        "div",
        { className: `bm ${cls}` },
        h("span", { className: "lbl" }, label),
        ...(["t", "r", "b", "l"] as const).map((s) => h("span", { className: `${s}${chg(`bm:${cls}:${s}`, e[s])}` }, e[s])),
        inner,
      );

    const m = sides(cs, "margin");
    const b = sides(cs, "border");
    const pd = sides(cs, "padding");
    const r = el.getBoundingClientRect();
    const size = `${Math.round(r.width)} × ${Math.round(r.height)}`;
    const box = edges("m", "margin", m, edges("bd", "border", b, edges("p", "padding", pd, h("div", { className: `bm c${chg("bm:size", size)}` }, size))));

    const hasText = !!(el.textContent ?? "").trim();
    const isFlex = /flex|grid/.test(cs.display);
    const css = [
      `/* ${d.label} */`,
      `font: ${cs.fontWeight} ${cs.fontSize}/${cs.lineHeight} ${cs.fontFamily};`,
      `color: ${hex(cs.color)};`,
      `background: ${hex(cs.backgroundColor)};`,
      `margin: ${m.text};`,
      `padding: ${pd.text};`,
      b.text !== "0px" && `border: ${b.text} ${cs.borderTopStyle} ${hex(cs.borderTopColor)};`,
      cs.borderRadius !== "0px" && `border-radius: ${cs.borderRadius};`,
      `display: ${cs.display};`,
      isFlex && cs.gap !== "normal" && `gap: ${cs.gap};`,
    ]
      .filter(Boolean)
      .join("\n");

    panel.append(
      head,
      h(
        "div",
        { className: `ins-el${swap}` },
        h("div", { className: `mono name${chg("el:name", d.label)}`, title: selectorFor(el) }, d.label),
        h("div", { className: `dim${chg("el:size", size)}` }, size),
      ),
      h(
        "div",
        { className: `ins-body${swap}` },
        (open("Box model"), section("Box model", box)),
        hasText &&
          open("Typography") &&
          section(
            "Typography",
            row("Font", cs.fontFamily.split(",")[0].replace(/["']/g, "")),
            row("Size", `${px(cs.fontSize)}px / ${cs.lineHeight === "normal" ? "normal" : `${px(cs.lineHeight)}px`}`),
            row("Weight", cs.fontWeight),
            cs.letterSpacing !== "normal" && row("Tracking", cs.letterSpacing),
            row("Color", color(cs.color)),
            row("Align", cs.textAlign),
          ),
        open("Fill & border") &&
        section(
          "Fill & border",
          row("Background", color(cs.backgroundColor)),
          b.text !== "0px" &&
            row("Border", h("span", { className: "sw-row" }, h("span", { className: "sw", style: `background:${cs.borderTopColor}` }), `${b.text} ${cs.borderTopStyle}`)),
          cs.borderRadius !== "0px" && row("Radius", cs.borderRadius),
          cs.boxShadow !== "none" && row("Shadow", h("span", { className: "clip", title: cs.boxShadow }, cs.boxShadow)),
          cs.opacity !== "1" && row("Opacity", cs.opacity),
        ),
        open("Layout") &&
        section(
          "Layout",
          row("Display", cs.display),
          isFlex && row("Direction", cs.flexDirection),
          isFlex && cs.gap !== "normal" && row("Gap", cs.gap),
          isFlex && row("Justify", cs.justifyContent),
          isFlex && row("Align", cs.alignItems),
          cs.position !== "static" && row("Position", cs.position),
          cs.zIndex !== "auto" && row("Z-index", cs.zIndex),
          cs.overflow !== "visible" && row("Overflow", cs.overflow),
        ),
      ),
      h(
        "div",
        { className: "ins-foot" },
        h(
          "button",
          {
            className: `btn outline sm ${copiedKey === "css" ? "copied" : ""}`,
            onclick: () => copyText(css, "css", "CSS"),
          },
          copiedKey === "css" && icon("check"),
          copiedKey === "css" ? "Copied" : "Copy CSS",
        ),
        h(
          "button",
          {
            className: "btn sm",
            onclick: () => {
              if (!me) return signIn();
              const rr = el.getBoundingClientRect();
              inspecting = false;
              inspected = null;
              showPins = true;
              startDraft(el, rr.left + rr.width / 2, rr.top + Math.min(rr.height / 2, 40), rr);
            },
          },
          icon("comment"),
          "Comment on this",
        ),
      ),
    );
    return panel;
  }

  // ---------- open animations ----------
  // render() rebuilds the DOM, so only add the "enter" class on the render where a panel first appears.
  let listToTop = false;
  let wasOpen = new Set<string>();
  let nowOpen = new Set<string>();
  const enter = (key: string) => {
    nowOpen.add(key);
    return wasOpen.has(key) ? "" : " enter";
  };

  // ---------- close animations ----------
  // A panel that was open on the previous render but isn't now gets put back for one last
  // animation (the open animation in reverse), then removed.
  type Leaving = { el: HTMLElement; docked: boolean; inToolbar: boolean };
  const reducedMotion = () => matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const DOCKED = ":scope > :is(.cmd, .inbox, .inspector):not(.leave)";

  function collectOpenPanels(): Map<string, Leaving> {
    const out = new Map<string, Leaving>();
    root.querySelectorAll<HTMLElement>("[data-fx]:not(.leave)").forEach((el) => {
      const parent = el.parentElement;
      const inToolbar = !!parent?.classList.contains("toolbar");
      out.set(el.dataset.fx!, { el, inToolbar, docked: inToolbar && parent!.classList.contains("expanded") && !el.classList.contains("peek") });
    });
    return out;
  }

  function playLeave(key: string, l: Leaving) {
    if (reducedMotion()) return;
    const el = l.el;
    // Switching straight to another panel/thread: the new one takes the spot, no overlap.
    if (l.docked && toolbarEl?.querySelector(DOCKED)) return;
    if ((key.startsWith("card:") || key === "composer") && root.querySelector(":scope > .card:not(.leave)")) return;
    el.classList.remove("enter", "dragging");
    el.classList.add("leave");
    el.removeAttribute("data-key");
    el.querySelectorAll("[data-key]").forEach((n) => n.removeAttribute("data-key")); // never refocus a dying box
    el.setAttribute("aria-hidden", "true");
    el.dataset.leaveStart = String(performance.now());
    el.dataset.leaveIn = l.inToolbar ? (l.docked ? "dock" : "toolbar") : "root";
    attachLeaving(el);

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      const parent = el.parentElement;
      el.remove();
      // The toolbar only looked "expanded" for this animation: give the pill its own look back.
      if (el.dataset.leaveIn === "dock" && parent?.classList.contains("toolbar") && !parent.querySelector(DOCKED))
        parent.classList.remove("expanded");
    };
    el.addEventListener("animationend", (e) => e.target === el && finish());
    setTimeout(finish, 700); // safety net (tab hidden, animation interrupted…)
  }

  // Put a closing panel into the current DOM. render() rebuilds everything, so a panel that is
  // still closing gets re-attached, resuming its animation where it was (negative delay).
  function attachLeaving(el: HTMLElement) {
    const elapsed = performance.now() - Number(el.dataset.leaveStart ?? performance.now());
    el.style.setProperty("--ld", `${-Math.round(elapsed)}ms`);
    const tb = toolbarEl;
    if (el.dataset.leaveIn !== "root" && tb) {
      if (el.dataset.leaveIn === "dock") tb.classList.add("expanded");
      tb.append(el);
    } else root.append(el);
  }

  // ---------- tooltips ----------
  // Styled tooltips instead of the browser's: any element with a title gets one. The title moves to
  // data-tip so the native tooltip never shows; "Label (K)" renders the shortcut as a key cap.
  const tip = h("div", { className: "tip", role: "tooltip" });
  let tipFor: HTMLElement | null = null;
  let tipTimer = 0;
  let tipWarmUntil = 0; // moving between buttons right after a tooltip shows them instantly

  function hideTip() {
    clearTimeout(tipTimer);
    if (tipFor) tipWarmUntil = Date.now() + 400;
    tipFor = null;
    tip.remove();
  }

  function showTip(el: HTMLElement) {
    const text = el.dataset.tip;
    // No tooltip over a button whose own menu is open (it would cover the menu).
    if (!text || !el.isConnected || el.getAttribute("aria-expanded") === "true") return;
    const m = /^([\s\S]*?)\s*\(([^()]{1,12})\)$/.exec(text);
    tip.replaceChildren(h("span", {}, m ? m[1] : text));
    if (m) tip.append(h("span", { className: "kbd" }, m[2]));
    tip.className = "tip";
    root.append(tip);
    const r = el.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    const gap = 8;
    // Toolbar buttons: beside the pill, towards the middle of the screen. Everything else: above.
    const tb = el.closest(".toolbar");
    let x: number;
    let y: number;
    if (tb && el.closest(".tb, .grip") && tb.classList.contains("hz")) {
      // Horizontal pill: above it, or below when it sits near the top.
      const below = tb.classList.contains("top");
      x = r.left + r.width / 2 - t.width / 2;
      y = below ? r.bottom + gap : r.top - gap - t.height;
      tip.classList.add(below ? "below" : "above");
    } else if (tb && el.closest(".tb, .grip")) {
      const leftSide = tb.classList.contains("left");
      x = leftSide ? r.right + gap : r.left - gap - t.width;
      y = r.top + r.height / 2 - t.height / 2;
      tip.classList.add(leftSide ? "right" : "left");
    } else {
      x = r.left + r.width / 2 - t.width / 2;
      y = r.top - gap - t.height;
      if (y < 6) {
        y = r.bottom + gap;
        tip.classList.add("below");
      } else tip.classList.add("above");
    }
    tip.style.left = `${Math.round(Math.min(Math.max(6, x), innerWidth - t.width - 6))}px`;
    tip.style.top = `${Math.round(Math.min(Math.max(6, y), innerHeight - t.height - 6))}px`;
    tip.classList.add("show");
  }

  root.addEventListener("pointerover", (e) => {
    const el = (e.target as Element).closest?.<HTMLElement>("[title], [data-tip]");
    if (!el || !root.contains(el) || el === tip) return;
    if (el.hasAttribute("title")) {
      el.dataset.tip = el.getAttribute("title") ?? "";
      el.removeAttribute("title");
    }
    if (el === tipFor) return;
    hideTip();
    if (drag || pinDragged) return;
    tipFor = el;
    tipTimer = window.setTimeout(() => tipFor === el && showTip(el), Date.now() < tipWarmUntil ? 0 : 450);
  });
  root.addEventListener("pointerout", (e) => {
    if (tipFor && !tipFor.contains(e.relatedTarget as Node | null)) hideTip();
  });
  root.addEventListener("pointerdown", hideTip, true);
  // A click anywhere else in the widget closes the Comments show/sort menu.
  root.addEventListener("click", (e) => {
    if (inboxMenu && !(e.target as Element).closest?.(".inbox-pick")) {
      inboxMenu = false;
      render();
    }
  });
  root.addEventListener("focusin", (e) => {
    const el = (e.target as Element).closest?.<HTMLElement>("[data-tip], [title]");
    if (!el || !(el as HTMLElement).matches(":focus-visible")) return;
    if (el.hasAttribute("title")) {
      el.dataset.tip = el.getAttribute("title") ?? "";
      el.removeAttribute("title");
    }
    hideTip();
    tipFor = el;
    showTip(el);
  });
  root.addEventListener("focusout", hideTip);
  addEventListener("scroll", hideTip, { passive: true, capture: true });

  // ---------- render ----------
  let pinEls: { el: HTMLElement; c: Anchor }[] = [];
  let cardEl: { el: HTMLElement; c: Anchor } | null = null;
  let autofocusKey: string | null = null;

  function render() {
    // Keep focus and caret in whichever box was being typed in.
    const active = shadow.activeElement as HTMLTextAreaElement | null;
    const focusKey = active?.dataset?.key ?? null;
    const caret = focusKey ? [active!.selectionStart, active!.selectionEnd] : null;
    const listScroll = root.querySelector(".list")?.scrollTop ?? 0;
    const bodyScroll = root.querySelector(".card-body")?.scrollTop ?? null;
    const insScroll = root.querySelector(".inspector:not(.leave) .ins-body")?.scrollTop ?? 0;
    // The menu's views (Settings is long) and the AI requests list: live refreshes re-render them every few
    // seconds, which used to jump them back to the top. A different menu view still opens at the top.
    const menuScroll = root.querySelector(".cmd:not(.leave) .cmd-body")?.scrollTop ?? 0;
    const menuViewWas = scrolledMenuView;
    const agScroll = root.querySelector(".ag-list")?.scrollTop ?? 0;

    const before = collectOpenPanels();
    const stillLeaving = Array.from(root.querySelectorAll<HTMLElement>(".leave"));
    hideTip();
    // First, so pins, cards and the toolbar sit above the click-catching layer and the outlined area.
    if (qeRestore && draft !== qeRestore.d) {
      qeRestore.undo(); // its comment was sent or dropped: the page goes back to how it was
      qeRestore = null;
    }
    root.replaceChildren(...(commenting || inspecting || (quickEdit && qe?.phase !== "text") ? [catcher, areaBox] : [areaBox]));
    nowOpen = new Set();
    pinEls = [];
    cardEl = null;
    if (tbHidden) {
      // Hidden with Ctrl+.: nothing on the page except a short confirmation.
      if (toast) root.append(h("div", { className: "toast solo", role: "status" }, toast));
      document.documentElement.style.cursor = "";
      wasOpen = nowOpen;
      return;
    }

    if (showPins) {
      const visible = pageThreads().filter((t) => showResolvedPins || t.status === "open" || t.id === activeId);
      for (const t of visible) {
        const el = h(
          "button",
          {
            className: `pin ${t.status === "resolved" ? "resolved" : ""} ${activeId === t.id ? "active" : ""} ${canMove(t) ? "movable" : ""} ${t.agentStatus === "working" && t.status === "open" ? "ai" : ""}`,
            title: `${label(t)} · ${t.authorName}: ${summary(t).slice(0, 80)}${canMove(t) ? "\nDrag to move it to another element" : ""}`,
            onpointerdown: (e: PointerEvent) => onPinDown(e, t, el),
            onclick: (e: Event) => {
              e.stopPropagation();
              if (pinDragged) return;
              draft = null;
              editing = reactFor = null;
              if (activeId === t.id) activeId = null;
              else {
                activeId = t.id;
                markSeen(t);
              }
              render();
            },
          },
          avatar(t.authorName, 26, t.authorAvatarUrl),
          isUnread(t) && h("span", { className: "dot" }),
        );
        pinEls.push({ el, c: t });
        root.append(el);
      }
      if (draft) {
        const el = h(
          "div",
          { className: "pin draft active" },
          h("span", { className: "plus" }, icon("plus")),
          me && h("span", { className: "me" }, avatar(me.name, 22, me.avatarUrl)),
        );
        pinEls.push({ el, c: draft });
        root.append(el);
        const card = composer(draft);
        const dr = draft;
        card.addEventListener("pointerdown", (e) => onBoxDown(e, { kind: "draft", d: dr }, card));
        cardEl = { el: card, c: draft };
        root.append(card);
      } else {
        const t = findThread(activeId);
        if (t && t.pageUrl === normalisePage(location.href)) {
          const card = thread(t);
          card.classList.add("movable");
          card.addEventListener("pointerdown", (e) => onBoxDown(e, { kind: "thread", t }, card));
          cardEl = { el: card, c: t };
          root.append(card);
        }
      }
    }
    if (inspecting) {
      root.append(highlight, hlLabel, inspectHL);
      if (!inspected) root.append(h("div", { className: "hint" }, "Click an element to inspect it", h("span", { className: "kbd" }, "Esc"), "to stop"));
    }
    qeBarEl = null;
    if (quickEdit && !qe) {
      root.append(highlight, hlLabel);
      root.append(h("div", { className: "hint" }, "Click an element to change its text or remove it", h("span", { className: "kbd" }, "Esc"), "to stop"));
    }
    if (qe) {
      qeBarEl = quickEditBar();
      root.append(highlight, qeBarEl);
    }
    if (commenting && !draft) {
      root.append(highlight, hlLabel);
      root.append(h("div", { className: "hint" }, "Click or drag an area to comment", h("span", { className: "kbd" }, "Esc"), "to cancel"));
    }
    if (selBubble && me && !commenting && !draft) {
      const b = h(
        "button",
        {
          className: "btn sel-bubble",
          onmousedown: (e: Event) => e.preventDefault(),
          onclick: commentOnSelection,
        },
        icon("comment"),
        "Comment",
      );
      b.style.left = `${selBubble.rect.left + selBubble.rect.width / 2}px`;
      b.style.top = `${Math.max(44, selBubble.rect.top)}px`;
      root.append(b);
    }
    root.append(toolbar());

    document.documentElement.style.cursor = (commenting && !draft) || inspecting ? "crosshair" : "";
    wasOpen = nowOpen;
    reposition();
    for (const el of stillLeaving) attachLeaving(el);
    for (const [k, l] of before) if (!nowOpen.has(k)) playLeave(k, l);

    const list = root.querySelector(".list");
    if (list) list.scrollTop = listToTop ? 0 : listScroll;
    listToTop = false;
    const body = root.querySelector(".card-body");
    if (body && bodyScroll !== null) body.scrollTop = bodyScroll;
    // Picking another element keeps the details where they were scrolled to.
    const insBody = root.querySelector(".inspector:not(.leave) .ins-body");
    if (insBody) insBody.scrollTop = insScroll;
    const menuBody = root.querySelector(".cmd:not(.leave) .cmd-body");
    if (menuBody && menuViewWas === menuView) menuBody.scrollTop = menuScroll;
    scrolledMenuView = menuBody ? menuView : null;
    const agList = root.querySelector(".ag-list");
    if (agList) agList.scrollTop = agScroll;

    const key = autofocusKey ?? focusKey;
    autofocusKey = null;
    if (key) {
      const ta = root.querySelector<HTMLTextAreaElement>(`[data-key="${key}"]`);
      if (ta) {
        ta.focus({ preventScroll: true });
        // Buttons can take focus too (the sign-in panel's Continue button); only text boxes have a caret.
        if (!(ta instanceof HTMLInputElement || ta instanceof HTMLTextAreaElement)) return;
        if (caret && key === focusKey) ta.setSelectionRange(caret[0] ?? ta.value.length, caret[1] ?? ta.value.length);
        else ta.setSelectionRange(ta.value.length, ta.value.length);
      }
    }
  }

  let hlFor: Element | null = null; // element the pinned inspect outline is on
  const areaOf = (c: Anchor): Area | undefined => ("meta" in c ? (c as Thread).meta?.area : (c as Draft).area);
  function reposition() {
    placeToolbar();
    placePanels();
    placeQuickEdit();
    if (inspecting && inspected?.isConnected) {
      const r = inspected.getBoundingClientRect();
      const from = hlFor && hlFor !== inspected && inspectHL.style.display !== "none" ? inspectHL.getBoundingClientRect() : null;
      hlFor = inspected;
      Object.assign(inspectHL.style, { display: "block", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      // A newly picked element: the outline glides over from the previous one. (Scrolling stays instant.)
      if (from && !reducedMotion())
        inspectHL.animate(
          [
            { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` },
            { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` },
          ],
          { duration: 200, easing: "cubic-bezier(.2,.9,.25,1)" },
        );
    } else {
      inspectHL.style.display = "none";
      hlFor = null;
    }
    if (cardEl && !toolbarEl?.isConnected) toolbarEl = null;
    for (const { el, c } of pinEls) {
      if (pinDrag?.moved && pinDrag.el === el) continue;
      const p = pinPoint(c);
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
      el.style.display = p.y < -30 || p.y > innerHeight + 30 ? "none" : "";
    }
    if (boxPos && boxPos.anchor !== cardEl?.c) boxPos = null;
    if (cardEl && !(boxDrag?.moved && boxDrag.card === cardEl.el)) {
      if (boxPos) {
        const r = cardEl.el.getBoundingClientRect();
        cardEl.el.style.left = `${clamp(boxPos.left, 8, innerWidth - r.width - 8)}px`;
        const shift = offscreenBy(pinPoint(cardEl.c).y); // a box dragged aside still leaves with its pin
        cardEl.el.style.top = `${clamp(boxPos.top, 8, innerHeight - Math.min(r.height, 120) - 8) + shift}px`;
      } else {
        const p = pinPoint(cardEl.c);
        placeCard(cardEl.el, p.x, p.y, areaOf(cardEl.c)?.w ?? 0);
      }
    }
    // The open comment's (or new comment's) area is outlined on the page.
    if (!areaDrag?.moved) {
      const area = cardEl ? areaOf(cardEl.c) : undefined;
      if (cardEl && area) {
        const p = pinPoint(cardEl.c);
        showAreaBox(p.x, p.y, area.w, area.h);
      } else areaBox.style.display = "none";
    }
    if (selBubble) {
      const r = selBubble.range.getBoundingClientRect();
      if (r.width || r.height) selBubble.rect = r;
    }
  }

  let raf = 0;
  const schedule = () => {
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        reposition();
      });
  };

  // ---------- wiring ----------
  // On the window, capturing, so these run before any of the page's own handlers.
  addEventListener("mousemove", onMove, true);
  addEventListener("click", onClick, true);
  addEventListener("mousedown", onAreaDown, true);
  addEventListener("mousedown", swallow, true);
  addEventListener("mouseup", onAreaUp, true);
  addEventListener("mouseup", swallow, true);
  addEventListener("pointerdown", isolate, true);
  addEventListener("pointerup", isolate, true);
  document.addEventListener("mouseup", onMouseUp);
  document.addEventListener("selectionchange", onSelectionChange);
  document.addEventListener("keydown", onKey, true);
  addEventListener("pointermove", onDragMove, { passive: false });
  addEventListener("pointermove", onPinMove, { passive: false });
  addEventListener("pointerup", onPinUp);
  addEventListener("pointermove", onBoxMove, { passive: false });
  addEventListener("pointerup", onBoxUp);
  shadow.addEventListener("pointerdown", (e) => onPanelDown(e as PointerEvent), true);
  addEventListener("pointerup", onDragEnd);
  addEventListener("pointercancel", onDragEnd);
  addEventListener("scroll", schedule, { passive: true, capture: true });
  addEventListener("resize", schedule);

  // SPA navigation + periodic refresh.
  setInterval(() => {
    if (location.href !== lastUrl) {
      const samePage = normalisePage(location.href) === normalisePage(lastUrl);
      lastUrl = location.href;
      if (!samePage) {
        draft = null;
        activeId = editing = null;
        commenting = false;
      }
      load();
    }
    schedule();
  }, 1000);
  // Pull new comments; text being typed is preserved across re-renders.
  const typing = () => {
    const a = shadow.activeElement as HTMLTextAreaElement | HTMLInputElement | null;
    return !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !!a.value;
  };
  // Every 20s normally; every 4s while an AI assistant is watching or working, so its replies,
  // progress notes and resolves show up live.
  setInterval(() => {
    if (!me || document.hidden || busy.new || typing()) return;
    if (Date.now() - lastLoad >= (agentLive() || agentWorking() ? 4000 : 20000)) load();
  }, 2000);

  load();
})();
