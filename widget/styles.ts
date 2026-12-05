// Mirrors the Fixes dashboard (shadcn "zinc" tokens, Geist, 10px radius), light + dark.
export const CSS = `
:host { all: initial; }
.root {
  --radius: 10px;
  --background: #ffffff;
  --foreground: #09090b;
  --card: #ffffff;
  --primary: #18181b;
  --primary-foreground: #fafafa;
  --muted: #f4f4f5;
  --muted-foreground: #71717a;
  --accent: #f4f4f5;
  --border: #e4e4e7;
  --input: #e4e4e7;
  --ring: #a1a1aa;
  --destructive: #dc2626;
  --success: #16a34a;
  --info: #2563eb;
  --shadow: 0 1px 2px rgba(0,0,0,.04), 0 8px 24px rgba(0,0,0,.08);
  --shadow-lg: 0 2px 4px rgba(0,0,0,.04), 0 16px 48px rgba(0,0,0,.14);
  position: fixed; inset: 0; pointer-events: none; z-index: 2147483000;
  color: var(--foreground); font-size: 13px; line-height: 1.45;
  -webkit-font-smoothing: antialiased;
}
@media (prefers-color-scheme: dark) {
  .root:not(.light) {
    --background: #09090b;
    --foreground: #fafafa;
    --card: #18181b;
    --primary: #e4e4e7;
    --primary-foreground: #18181b;
    --muted: #27272a;
    --muted-foreground: #a1a1aa;
    --accent: #27272a;
    --border: rgba(255,255,255,.1);
    --input: rgba(255,255,255,.15);
    --ring: #71717a;
    --destructive: #f87171;
    --success: #4ade80;
    --info: #60a5fa;
    --shadow: 0 1px 2px rgba(0,0,0,.3), 0 8px 24px rgba(0,0,0,.4);
    --shadow-lg: 0 2px 4px rgba(0,0,0,.3), 0 16px 48px rgba(0,0,0,.5);
  }
}
.root.dark {
    --background: #09090b;
    --foreground: #fafafa;
    --card: #18181b;
    --primary: #e4e4e7;
    --primary-foreground: #18181b;
    --muted: #27272a;
    --muted-foreground: #a1a1aa;
    --accent: #27272a;
    --border: rgba(255,255,255,.1);
    --input: rgba(255,255,255,.15);
    --ring: #71717a;
    --destructive: #f87171;
    --success: #4ade80;
    --info: #60a5fa;
    --shadow: 0 1px 2px rgba(0,0,0,.3), 0 8px 24px rgba(0,0,0,.4);
    --shadow-lg: 0 2px 4px rgba(0,0,0,.3), 0 16px 48px rgba(0,0,0,.5);
}
/* chrome surfaces: dark by default (Auto and Dark), light when the viewer picks Light */
.root {
  --dk-bg: #0a0a0a; --dk-bg2: #121214; --dk-raise: #18181b; --dk-hover: #1f1f23; --dk-hover2: #27272a;
  --dk-fg: #fafafa; --dk-fg2: #d4d4d8; --dk-mfg: #a1a1aa; --dk-ink: 255 255 255;
}
.root.light {
  --dk-bg: #ffffff; --dk-bg2: #ffffff; --dk-raise: #f4f4f5; --dk-hover: #f4f4f5; --dk-hover2: #e4e4e7;
  --dk-fg: #18181b; --dk-fg2: #3f3f46; --dk-mfg: #71717a; --dk-ink: 9 9 11;
}
* { box-sizing: border-box; font-family: Geist, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.root > * { pointer-events: auto; }
button { font: inherit; color: inherit; }
svg { display: block; flex-shrink: 0; }
.mono { font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }

/* ---------- buttons (dashboard: h-8, rounded-md, 13px) ---------- */
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 12px;
  border-radius: calc(var(--radius) - 2px); border: 1px solid transparent; background: var(--primary); color: var(--primary-foreground);
  font-size: 13px; font-weight: 500; cursor: pointer; white-space: nowrap; }
.btn:hover { opacity: .9; }
.btn:disabled { opacity: .5; cursor: default; }
.btn.outline { background: var(--background); color: var(--foreground); border-color: var(--border); box-shadow: 0 1px 2px rgba(0,0,0,.04); }
.btn.outline:hover { background: var(--accent); opacity: 1; }
.btn.ghost { background: transparent; color: var(--muted-foreground); padding: 0 10px; }
.btn.ghost:hover { background: var(--accent); color: var(--foreground); opacity: 1; }
.btn.sm { height: 28px; padding: 0 10px; font-size: 12px; }
.icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border: 0; padding: 0;
  border-radius: calc(var(--radius) - 4px); background: transparent; color: var(--muted-foreground); cursor: pointer; }
.icon-btn:hover { background: var(--accent); color: var(--foreground); }
.icon-btn.on { color: var(--success); }
.icon-btn.danger:hover { color: var(--destructive); background: color-mix(in srgb, var(--destructive) 10%, transparent); }

/* ---------- toolbar ---------- */
.toolbar { position: fixed; display: flex; align-items: center; gap: 2px; padding: 4px; border-radius: 999px;
  background: var(--card); border: 1px solid var(--border); box-shadow: var(--shadow-lg);
  user-select: none; -webkit-user-select: none; touch-action: none; cursor: default; }
.toolbar.dragging, .toolbar.dragging * { cursor: default !important; }
.tb { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; min-width: 34px;
  padding: 0 9px; border: 0; border-radius: 999px; background: transparent; color: var(--muted-foreground); cursor: pointer; font-size: 13px; font-weight: 500; }
.tb:hover { background: var(--accent); color: var(--foreground); }
.tb.on { background: var(--primary); color: var(--primary-foreground); }
.tb.primary { background: var(--primary); color: var(--primary-foreground); padding: 0 14px; }
.tb.primary:hover { opacity: .9; }
.tb .count { min-width: 18px; height: 18px; padding: 0 5px; margin-left: -1px; border-radius: 999px;
  background: var(--info); color: #fff; font-size: 11px; font-weight: 600; line-height: 18px; text-align: center; }
.sep { width: 1px; height: 20px; background: var(--border); margin: 0 4px; }
.toast { position: absolute; left: 50%; bottom: calc(100% + 10px); transform: translateX(-50%); width: max-content; max-width: 300px;
  background: var(--primary); color: var(--primary-foreground); padding: 7px 12px; border-radius: calc(var(--radius) - 2px);
  font-size: 12px; box-shadow: var(--shadow); pointer-events: none; }
.toolbar.top .toast { bottom: auto; top: calc(100% + 10px); }
.menu { position: absolute; right: 0; bottom: calc(100% + 10px); min-width: 220px; padding: 4px; background: var(--card);
  border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow-lg); }
.toolbar.top .menu { bottom: auto; top: calc(100% + 10px); }
.menu .who { padding: 8px 8px 6px; border-bottom: 1px solid var(--border); margin-bottom: 4px; }
.menu .who b { display: block; font-weight: 500; font-size: 13px; }
.menu .who span { color: var(--muted-foreground); font-size: 12px; }
.mi { display: flex; width: 100%; align-items: center; gap: 8px; height: 32px; padding: 0 8px; border: 0; background: none; text-align: left;
  border-radius: calc(var(--radius) - 4px); color: var(--foreground); font-size: 13px; cursor: pointer; }
.mi:hover { background: var(--accent); }
.mi svg { color: var(--muted-foreground); }
.mi.danger { color: var(--destructive); }
.mi.danger svg { color: var(--destructive); }
.mi .kbd { margin-left: auto; }
.kbd { font-family: "Geist Mono", ui-monospace, monospace; font-size: 11px; color: var(--muted-foreground); border: 1px solid var(--border);
  border-radius: 4px; padding: 0 5px; line-height: 18px; }

/* ---------- picking ---------- */
.highlight { position: fixed; pointer-events: none; outline: 2px solid var(--info); outline-offset: 1px; border-radius: 3px;
  background: color-mix(in srgb, var(--info) 8%, transparent); transition: all 60ms linear; }
.hl-label { position: fixed; pointer-events: none; display: flex; gap: 6px; align-items: center; max-width: 360px; padding: 2px 7px;
  border-radius: 5px; background: var(--info); color: #fff; font-size: 11px; line-height: 18px; white-space: nowrap; overflow: hidden; }
.hl-label .dim { opacity: .75; }
.catcher { position: fixed; inset: 0; background: transparent; cursor: crosshair; }
.area-box { position: fixed; display: none; pointer-events: none; border: 2px dashed var(--info); border-radius: 4px;
  background: color-mix(in srgb, var(--info) 10%, transparent); }
.hint { position: fixed; top: 14px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; align-items: center;
  background: var(--primary); color: var(--primary-foreground); padding: 6px 12px; border-radius: 999px; font-size: 12px;
  pointer-events: none; box-shadow: var(--shadow); }
.hint .kbd { color: inherit; border-color: color-mix(in srgb, var(--primary-foreground) 30%, transparent); }
.sel-bubble { position: fixed; transform: translate(-50%, calc(-100% - 8px)); }

/* ---------- pins ---------- */
.pin { position: fixed; width: 30px; height: 30px; margin: -32px 0 0 -2px; padding: 2px; border-radius: 15px 15px 15px 3px;
  background: var(--card); box-shadow: 0 2px 8px rgba(0,0,0,.25); cursor: pointer; border: 0; transition: transform 120ms; }
.pin:hover, .pin.active { transform: scale(1.12); transform-origin: bottom left; }
.pin.active { box-shadow: 0 0 0 2px var(--info), 0 2px 8px rgba(0,0,0,.25); }
.pin .avatar { width: 26px; height: 26px; font-size: 11px; border-radius: 13px 13px 13px 2px; }
.pin.resolved { opacity: .55; }
.pin.draft .avatar { background: var(--primary); color: var(--primary-foreground); font-size: 16px; }
.pin .dot { position: absolute; top: -2px; right: -2px; width: 10px; height: 10px; border-radius: 50%; background: var(--info); border: 2px solid var(--card); }

/* ---------- avatars ---------- */
.avatar { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 50%;
  color: #fff; font-size: 10px; font-weight: 600; flex-shrink: 0; letter-spacing: .02em; position: relative; overflow: hidden; }
.avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }

/* ---------- cards (thread / composer) ---------- */
.card { position: fixed; width: 340px; max-height: min(560px, calc(100vh - 24px)); display: flex; flex-direction: column;
  background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow-lg); overflow: hidden; }
.card-head { display: flex; align-items: center; gap: 4px; padding: 8px 8px 8px 14px; border-bottom: 1px solid var(--border); }
.card-head .title { font-weight: 500; font-size: 13px; margin-right: auto; display: flex; align-items: center; gap: 8px; min-width: 0; }
.card-head .author { display: inline-flex; flex-shrink: 0; }
.card-head .author .avatar { width: 20px; height: 20px; font-size: 9px; }
.card-body { overflow-y: auto; padding: 4px 0; flex: 1; min-height: 0; }
.card-foot { border-top: 1px solid var(--border); padding: 10px; }
.badge { display: inline-flex; align-items: center; height: 20px; padding: 0 7px; border-radius: 999px; font-size: 11px; font-weight: 500;
  border: 1px solid var(--border); color: var(--muted-foreground); white-space: nowrap; }
.badge.resolved { color: var(--success); border-color: color-mix(in srgb, var(--success) 35%, transparent); background: color-mix(in srgb, var(--success) 8%, transparent); }

.details { margin: 10px 12px 2px; border: 1px solid var(--border); border-radius: calc(var(--radius) - 2px); background: var(--muted); overflow: hidden; }
.details .rows { padding: 8px 10px; display: grid; grid-template-columns: auto 1fr; gap: 3px 10px; font-size: 12px; }
.details .k { color: var(--muted-foreground); }
.details .v { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.details .shot { display: block; width: 100%; max-height: 170px; object-fit: cover; object-position: top; border-top: 1px solid var(--border); background: var(--background); }
.details .shot-wait { padding: 14px; text-align: center; color: var(--muted-foreground); font-size: 12px; border-top: 1px solid var(--border); }
.quote { margin: 8px 12px 2px; padding: 6px 10px; border-left: 3px solid var(--info); background: var(--muted); border-radius: 0 6px 6px 0;
  color: var(--muted-foreground); font-size: 12px; white-space: pre-wrap; word-wrap: break-word; max-height: 90px; overflow: auto; }
.el-chip { display: inline-flex; max-width: 100%; margin: 8px 12px 0; padding: 1px 7px; border-radius: 5px; background: var(--muted);
  color: var(--muted-foreground); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.msg { position: relative; display: flex; gap: 10px; padding: 10px 14px; }
.msg:hover { background: color-mix(in srgb, var(--accent) 50%, transparent); }
.msg-main { flex: 1; min-width: 0; }
.msg-meta { display: flex; align-items: baseline; gap: 6px; font-size: 13px; }
.msg-meta b { font-weight: 500; }
.msg-meta span { color: var(--muted-foreground); font-size: 12px; }
.msg-text { margin-top: 2px; white-space: pre-wrap; word-wrap: break-word; }
.msg-text strong { font-weight: 600; }
.msg-text code { font-family: "Geist Mono", ui-monospace, monospace; font-size: 12px; background: var(--muted); padding: 1px 4px; border-radius: 4px; }
.msg-text a { color: var(--info); text-decoration: underline; text-underline-offset: 2px; }
.mention { color: var(--info); font-weight: 500; background: color-mix(in srgb, var(--info) 10%, transparent); border-radius: 4px; padding: 0 2px; }
.msg-actions { position: absolute; top: 6px; right: 8px; display: flex; gap: 1px; padding: 2px; background: var(--card);
  border: 1px solid var(--border); border-radius: 8px; box-shadow: var(--shadow); opacity: 0; pointer-events: none; }
.msg:hover .msg-actions, .msg-actions.open { opacity: 1; pointer-events: auto; }
.msg-actions .icon-btn { width: 24px; height: 24px; }
.reactions { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
.rx { display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 7px; border-radius: 999px; border: 1px solid var(--border);
  background: var(--background); font-size: 12px; cursor: pointer; color: var(--foreground); }
.rx:hover { background: var(--accent); }
.rx.mine { border-color: color-mix(in srgb, var(--info) 50%, transparent); background: color-mix(in srgb, var(--info) 10%, transparent); }
.palette { display: flex; gap: 2px; padding: 4px; margin-top: 6px; width: max-content; background: var(--card); border: 1px solid var(--border);
  border-radius: 999px; box-shadow: var(--shadow); }
.palette button { width: 28px; height: 28px; border: 0; background: none; border-radius: 50%; font-size: 15px; cursor: pointer; }
.palette button:hover { background: var(--accent); }

/* ---------- inputs ---------- */
.box { position: relative; display: flex; align-items: flex-end; gap: 6px; border: 1px solid var(--input); border-radius: calc(var(--radius) - 2px);
  background: var(--background); padding: 6px 6px 6px 10px; }
.box:focus-within { border-color: var(--ring); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ring) 35%, transparent); }
textarea { flex: 1; min-width: 0; border: 0; outline: none; resize: none; background: transparent; color: var(--foreground);
  font-size: 13px; line-height: 20px; padding: 2px 0; min-height: 24px; max-height: 160px; }
textarea::placeholder { color: var(--muted-foreground); }
.send { width: 28px; height: 28px; border-radius: 50%; border: 0; background: var(--primary); color: var(--primary-foreground);
  display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
.send:disabled { opacity: .35; cursor: default; }
/* ---------- commit & push (requests to the AI assistant) ---------- */
.agent { display: flex; flex-direction: column; }
.ag-head { display: flex; flex-direction: column; gap: 3px; padding: 14px 14px 10px; border-bottom: 1px solid var(--border); }
.ag-head b { font-size: 13px; font-weight: 600; }
.ag-head span { color: var(--muted-foreground); font-size: 12px; line-height: 1.4; }
.ag-body { padding: 10px 14px; display: flex; flex-direction: column; gap: 8px; }
.ag-msg { width: 100%; box-sizing: border-box; min-height: 52px; padding: 7px 9px; border: 1px solid var(--input); border-radius: 8px;
  background: rgb(var(--dk-ink) / .03); }
.ag-msg:focus { border-color: var(--ring); }
.ag-actions { display: flex; gap: 6px; }
.ag-btn { flex: 1; height: 30px; padding: 0 10px; border: 1px solid rgb(var(--dk-ink) / .14); border-radius: 7px; background: transparent;
  color: var(--foreground); font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer; white-space: nowrap; }
.ag-btn:hover { background: rgb(var(--dk-ink) / .06); }
.ag-btn.primary { background: var(--dk-fg); color: var(--dk-bg); border-color: transparent; }
.ag-btn.primary:hover { opacity: .9; }
.ag-btn:disabled { opacity: .5; cursor: default; }
.ag-err { padding: 0 14px; }
.ag-sec { padding: 4px 14px 0; }
.ag-empty { padding: 8px 14px 14px; color: var(--muted-foreground); font-size: 12px; }
.ag-list { overflow-y: auto; max-height: 240px; padding: 4px 8px 10px; }
.ag-item { padding: 7px 6px; border-radius: 8px; }
.ag-item + .ag-item { border-top: 1px solid rgb(var(--dk-ink) / .06); }
.ag-row { display: flex; align-items: center; gap: 8px; font-size: 12.5px; }
.ag-when { margin-left: auto; color: var(--muted-foreground); font-size: 11.5px; white-space: nowrap; }
.ag-status { padding: 0 7px; border-radius: 999px; font-size: 11px; line-height: 18px; background: rgb(var(--dk-ink) / .08); color: var(--muted-foreground); }
.ag-status.in_progress { color: #3b82f6; background: color-mix(in srgb, #3b82f6 15%, transparent); animation: fx-pulse 1.2s ease-in-out infinite; }
.ag-status.done { color: var(--success); background: color-mix(in srgb, var(--success) 15%, transparent); }
.ag-status.failed { color: var(--destructive); background: color-mix(in srgb, var(--destructive) 15%, transparent); }
.ag-note { margin-top: 3px; color: var(--muted-foreground); font-size: 12px; white-space: pre-wrap; word-wrap: break-word; }
.ag-result { margin-top: 4px; font-size: 11.5px; white-space: pre-wrap; word-wrap: break-word; }
.ag-result.failed { color: var(--destructive); }
/* ---------- window size ---------- */
/* .root prefix: beats container rules like ".share-title span" (grey 12px text) that would otherwise restyle it */
.root .new-badge { display: inline-flex; align-items: center; flex-shrink: 0; height: 16px; padding: 0 6px; margin-left: 6px; border-radius: 999px;
  background: #3b82f6; color: #fff; font-size: 10px; font-weight: 600; letter-spacing: .02em; line-height: 1; vertical-align: middle;
  overflow: visible; white-space: nowrap; }
.root .cmd-item .new-badge { margin-left: auto; }
.size-now { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 2px 2px 4px; font-size: 12px; color: var(--muted-foreground); }
.size-now b { color: var(--foreground); font-weight: 500; }
.size-list { padding: 4px; }
.size-opt { display: flex; align-items: center; gap: 10px; width: 100%; height: 32px; padding: 0 10px; border: 0; border-radius: 7px;
  background: transparent; color: var(--foreground); font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; }
.size-opt:hover { background: rgb(var(--dk-ink) / .06); }
.size-opt.on { background: rgb(var(--dk-ink) / .08); }
.size-opt .dim, .size-custom .dim { color: var(--muted-foreground); font-size: 12px; }
.size-opt svg { width: 14px; height: 14px; color: var(--success); }
.size-custom { display: flex; align-items: center; gap: 8px; padding: 8px; }
.size-input { width: 0; flex: 1; height: 30px; padding: 0 8px; border: 1px solid var(--input); border-radius: 7px; background: rgb(var(--dk-ink) / .03);
  color: var(--foreground); font-size: 12.5px; outline: none; }
.size-input:focus { border-color: var(--ring); }
.size-custom .ag-btn { flex: 0 0 auto; }
.size-note { margin: 8px 2px 2px; color: var(--muted-foreground); font-size: 11.5px; line-height: 1.4; }
/* ---------- customizable toolbar ---------- */
.cmd-item .pin-tg { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; margin-left: 4px; border-radius: 6px;
  color: var(--muted-foreground); opacity: 0; flex-shrink: 0; cursor: pointer; }
.cmd-item:hover .pin-tg, .cmd-item.sel .pin-tg, .cmd-item .pin-tg.on { opacity: 1; }
.cmd-item .pin-tg.on { color: #3b82f6; }
.cmd-item .pin-tg:hover { background: rgb(var(--dk-ink) / .1); color: var(--foreground); }
.cmd-item .pin-tg svg { width: 13px; height: 13px; }
.tl-list { padding: 4px; }
.tl-row { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 0 4px 0 6px; border-radius: 7px; font-size: 12.5px; }
.tl-row:hover { background: rgb(var(--dk-ink) / .05); }
.tl-row.dragging { opacity: .45; }
.tl-row.drop-before { box-shadow: inset 0 2px 0 #3b82f6; }
.tl-row.drop-after { box-shadow: inset 0 -2px 0 #3b82f6; }
.tl-grip { display: inline-flex; color: var(--muted-foreground); cursor: grab; }
.tl-grip svg, .tl-ic svg { width: 14px; height: 14px; }
.tl-ic { display: inline-flex; color: var(--muted-foreground); }
.tl-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tl-row .icon-btn { width: 24px; height: 24px; }
.tl-row .icon-btn svg { width: 13px; height: 13px; }
.tl-row .icon-btn.dim { opacity: .3; pointer-events: none; }
.tl-row .set-btn { display: inline-flex; align-items: center; gap: 4px; }
.tl-row .set-btn svg { width: 12px; height: 12px; }
.tl-empty { padding: 10px; color: var(--muted-foreground); font-size: 12px; }
.tl-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; color: var(--muted-foreground); font-size: 11.5px; }

/* ---------- quick edit ---------- */
.qe-bar { position: fixed; display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 10px; background: var(--dk-bg);
  border: 1px solid rgb(var(--dk-ink) / .14); box-shadow: 0 12px 32px rgba(0,0,0,.35); color: var(--foreground); white-space: nowrap; z-index: 5; }
.qe-label { display: inline-flex; align-items: center; gap: 6px; max-width: 180px; overflow: hidden; text-overflow: ellipsis; padding: 0 6px;
  color: var(--muted-foreground); font-size: 11.5px; }
.qe-btn { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 9px; border: 0; border-radius: 7px; background: transparent;
  color: var(--foreground); font: inherit; font-size: 12.5px; cursor: pointer; }
.qe-btn svg { width: 14px; height: 14px; }
.qe-btn:hover { background: rgb(var(--dk-ink) / .08); }
.qe-btn.danger { color: var(--destructive); }
.qe-btn.primary { background: var(--dk-fg); color: var(--dk-bg); }
.qe-btn:disabled { opacity: .4; cursor: default; }
.qc { margin: 6px 0; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; font-size: 12.5px; }
.qc-k { display: flex; align-items: center; gap: 6px; padding: 5px 8px; color: var(--muted-foreground); font-size: 11.5px; border-bottom: 1px solid var(--border); }
.qc-k svg { width: 12px; height: 12px; }
.qc-before, .qc-after { padding: 5px 8px; white-space: pre-wrap; word-wrap: break-word; max-height: 120px; overflow: auto; }
/* the old text: dimmed and struck through, so the new text below stands out */
.qc-before { background: color-mix(in srgb, #ef4444 7%, transparent); color: var(--muted-foreground); text-decoration: line-through;
  text-decoration-color: color-mix(in srgb, var(--muted-foreground) 70%, transparent); }
.qc-after { background: color-mix(in srgb, #22c55e 12%, transparent); }
.qc.del .qc-before { text-decoration: none; color: var(--muted-foreground); }
.c-change { padding: 10px 14px 0; }
.c-change .qc { margin: 0; }

/* ---------- AI assistant live ---------- */
.live-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #22c55e; flex-shrink: 0;
  box-shadow: 0 0 0 0 rgb(34 197 94 / .6); animation: fx-live 1.6s ease-out infinite; }
@keyframes fx-live { 70% { box-shadow: 0 0 0 6px rgb(34 197 94 / 0); } 100% { box-shadow: 0 0 0 0 rgb(34 197 94 / 0); } }
.live-ai { position: relative; display: flex; align-items: center; justify-content: center; width: 36px; height: 28px; color: #a78bfa; }
.live-ai svg { width: 16px; height: 16px; }
.live-ai .live-dot { position: absolute; top: 3px; right: 6px; width: 6px; height: 6px; }
.pin.ai { box-shadow: 0 0 0 2px #a78bfa, 0 2px 8px rgba(0,0,0,.25); animation: fx-ai-pin 1.6s ease-in-out infinite; }
@keyframes fx-ai-pin { 50% { box-shadow: 0 0 0 5px rgb(167 139 250 / .35), 0 2px 8px rgba(0,0,0,.25); } }
.ai-banner { display: flex; gap: 8px; align-items: flex-start; margin-bottom: 8px; padding: 7px 9px; border-radius: 8px;
  background: color-mix(in srgb, #a78bfa 14%, transparent); font-size: 12px; }
.ai-banner .live-dot { margin-top: 5px; }
.ai-banner b { display: block; font-weight: 600; }
.ai-banner span:not(.live-dot) { color: var(--muted-foreground); }
.ai-chip { padding: 0 6px; border-radius: 999px; background: color-mix(in srgb, #a78bfa 18%, transparent); color: #8b5cf6; font-size: 10.5px; line-height: 16px; white-space: nowrap; }

/* ---------- attachments ---------- */
.box .icon-btn.attach { flex-shrink: 0; }
.att-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.att-list.draft { margin: 0 0 6px; }
.composer .att-list.draft { margin: 0; padding: 10px 14px 0; }
.att { position: relative; display: inline-flex; align-items: center; gap: 6px; max-width: 220px; height: 32px; padding: 3px 8px 3px 3px;
  border: 1px solid var(--border); border-radius: 8px; background: var(--muted); color: var(--foreground); font: inherit; font-size: 12px;
  text-align: left; cursor: pointer; }
.att-list.draft .att { cursor: default; padding-right: 26px; }
.att img { width: 24px; height: 24px; border-radius: 5px; object-fit: cover; flex-shrink: 0; }
.att-ext { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 5px; flex-shrink: 0;
  background: var(--background); color: var(--muted-foreground); font-size: 8px; font-weight: 600; overflow: hidden; }
.att-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.att-size { color: var(--muted-foreground); white-space: nowrap; flex-shrink: 0; }
.att.busy .att-size { animation: fx-pulse 1.2s ease-in-out infinite; }
.att.failed { border-color: color-mix(in srgb, var(--destructive) 50%, transparent); }
.att.failed .att-size { color: var(--destructive); }
.att .att-x { position: absolute; right: 2px; top: 50%; width: 20px; height: 20px; transform: translateY(-50%); }
.att .att-x svg { width: 12px; height: 12px; }
.att-img { display: block; width: 72px; height: 72px; padding: 0; border: 1px solid var(--border); border-radius: 8px; overflow: hidden;
  background: var(--muted); cursor: zoom-in; }
.att-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
.att-wait { display: block; width: 100%; height: 100%; animation: fx-pulse 1.2s ease-in-out infinite; background: var(--accent); }
@keyframes fx-pulse { 50% { opacity: .5; } }
.foot-hint { display: flex; justify-content: space-between; gap: 8px; margin-top: 6px; font-size: 11px; color: var(--muted-foreground); }
.err { color: var(--destructive); font-size: 12px; margin-top: 6px; }
.edit-actions { display: flex; justify-content: flex-end; gap: 6px; margin-top: 6px; }
.mentions { position: absolute; left: 0; right: 0; bottom: calc(100% + 6px); padding: 4px; background: var(--card); border: 1px solid var(--border);
  border-radius: var(--radius); box-shadow: var(--shadow-lg); z-index: 2; }
.mentions .mi { height: 36px; }
.mentions .mi.sel { background: var(--accent); }
.mentions .mi small { color: var(--muted-foreground); font-size: 11px; margin-left: auto; overflow: hidden; text-overflow: ellipsis; }

/* ---------- inbox ---------- */
.inbox { position: fixed; top: 12px; right: 12px; bottom: 12px; width: 380px; max-width: calc(100vw - 24px); display: flex; flex-direction: column;
  background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow-lg); overflow: hidden; }
.inbox-head { padding: 12px 10px 10px 16px; border-bottom: 1px solid var(--border); }
.inbox-head .row1 { display: flex; align-items: center; gap: 4px; }
.inbox-head h3 { margin: 0 auto 0 0; font-size: 14px; font-weight: 600; }
.seg { display: inline-flex; padding: 3px; gap: 2px; background: var(--muted); border-radius: calc(var(--radius) - 2px); margin-top: 10px; }
.seg button { height: 26px; padding: 0 10px; border: 0; border-radius: calc(var(--radius) - 4px); background: none; color: var(--muted-foreground);
  font-size: 12px; font-weight: 500; cursor: pointer; }
.seg button.on { background: var(--card); color: var(--foreground); box-shadow: 0 1px 2px rgba(0,0,0,.08); }
.filters { display: flex; align-items: center; gap: 6px; margin-top: 8px; }
.chip { height: 26px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--border); background: none; color: var(--muted-foreground);
  font-size: 12px; cursor: pointer; }
.chip.on { background: var(--primary); color: var(--primary-foreground); border-color: var(--primary); }
.filters .btn { margin-left: auto; }
.list { flex: 1; overflow-y: auto; }
.item { display: flex; gap: 10px; width: 100%; padding: 12px 16px; border: 0; border-bottom: 1px solid var(--border); background: none;
  text-align: left; cursor: pointer; color: var(--foreground); }
.item:hover { background: color-mix(in srgb, var(--accent) 60%, transparent); }
.item.active { background: var(--accent); }
.item-wrap { position: relative; }
.item-wrap .item-tab { position: absolute; top: 8px; right: 10px; opacity: 0; background: var(--card); box-shadow: 0 0 0 1px var(--border); transition: opacity .12s; }
.item-wrap:hover .item-tab, .item-wrap .item-tab:focus-visible { opacity: 1; }
.item-main { flex: 1; min-width: 0; }
.item-top { display: flex; align-items: baseline; gap: 6px; }
.item-top b { font-weight: 500; }
.item-top span { color: var(--muted-foreground); font-size: 12px; }
.item-top .udot { width: 8px; height: 8px; border-radius: 50%; background: var(--info); margin-left: auto; align-self: center; flex-shrink: 0; }
.item-body { margin-top: 2px; color: var(--muted-foreground); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.item.unread .item-body { color: var(--foreground); }
.item-meta { display: flex; align-items: center; gap: 8px; margin-top: 6px; font-size: 11px; color: var(--muted-foreground); min-width: 0; }
.item-meta .path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.empty { padding: 48px 24px; text-align: center; color: var(--muted-foreground); }
.empty b { display: block; color: var(--foreground); font-weight: 500; margin-bottom: 4px; }

/* ---------- setup notice ---------- */
.setup { position: fixed; right: 16px; bottom: 16px; width: 340px; max-width: calc(100vw - 32px); background: #fffbeb; color: #78350f;
  border: 1px solid #fcd34d; border-radius: var(--radius); padding: 10px 30px 10px 12px; box-shadow: var(--shadow); font-size: 12px; }
.setup strong { display: block; font-size: 13px; margin-bottom: 2px; }
.setup p { margin: 0; }
.setup .close { position: absolute; top: 6px; right: 6px; border: 0; background: none; color: #b45309; cursor: pointer; font-size: 16px; }

@media (max-width: 480px) {
  .card { width: calc(100vw - 16px); }
  .inbox { top: auto; height: 70vh; left: 8px; right: 8px; bottom: 8px; width: auto; }
}

/* ---------- dark surfaces (pill, menu, composer, inspector) ---------- */
.dk { --background: var(--dk-bg); --foreground: var(--dk-fg); --card: var(--dk-bg); --primary: var(--dk-fg); --primary-foreground: var(--dk-bg);
  --muted: var(--dk-raise); --muted-foreground: var(--dk-mfg); --accent: var(--dk-hover); --border: rgb(var(--dk-ink) / .12); --input: rgb(var(--dk-ink) / .14);
  --ring: #71717a; color: var(--foreground); }

/* docked pill */
.toolbar.dock { flex-direction: column; gap: 4px; padding: 5px; border-radius: 999px; background: var(--dk-bg);
  border: 1px solid rgb(var(--dk-ink) / .14); box-shadow: 0 0 0 1px rgba(0,0,0,.4), 0 12px 32px rgba(0,0,0,.35); }
.toolbar.dock .tb { width: 36px; height: 36px; min-width: 36px; padding: 0; color: var(--dk-fg2); }
.toolbar.dock .tb:hover { background: var(--dk-hover); color: var(--dk-fg); }
.toolbar.dock .tb.on { background: var(--dk-fg); color: var(--dk-bg); }
.toolbar.dock .tb svg { width: 18px; height: 18px; }
.bdot { position: absolute; top: 7px; right: 7px; width: 8px; height: 8px; border-radius: 50%; background: #3b82f6; box-shadow: 0 0 0 2px var(--dk-bg); }
/* toasts sit above the pill, clear of the panels and the unread preview beside it */
.toolbar.dock .toast { left: auto; right: 0; top: auto; bottom: calc(100% + 10px); transform: none; z-index: 3; }
.toolbar.dock.left .toast { right: auto; left: 0; }
.toolbar.dock.top .toast { bottom: auto; top: calc(100% + 10px); }

/* menu (command panel) */
.cmd { position: absolute; right: calc(100% + 12px); top: 0; width: 360px; max-width: calc(100vw - 90px);
  max-height: min(520px, calc(100vh - 24px)); display: flex; flex-direction: column; overflow: hidden; cursor: default;
  background: linear-gradient(180deg, var(--dk-bg2), var(--dk-bg)); border: 1px solid rgb(var(--dk-ink) / .12); border-radius: 14px;
  box-shadow: 0 24px 64px rgba(0,0,0,.45); }
.toolbar.dock.left .cmd { right: auto; left: calc(100% + 12px); }
.cmd-head { padding: 12px 12px 10px; border-bottom: 1px solid var(--border); }
.cmd-chip { display: inline-block; font-size: 11px; font-weight: 500; color: var(--muted-foreground); border: 1px solid var(--border);
  border-radius: 6px; padding: 1px 7px; background: rgb(var(--dk-ink) / .04); }
.cmd-search { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
.cmd-input { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; color: var(--foreground); font: inherit; font-size: 16px; padding: 2px 0; }
.cmd-input::placeholder { color: #71717a; }
.cmd-body { overflow-y: auto; padding: 8px; min-height: 0; }
.cmd-status { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 10px; background: rgb(var(--dk-ink) / .06); margin-bottom: 6px; }
.cmd-status .live { width: 8px; height: 8px; border-radius: 50%; background: #34d399; box-shadow: 0 0 0 3px rgba(52,211,153,.18); flex-shrink: 0; }
.cmd-status .live.off { background: #71717a; box-shadow: none; }
.cmd-status .meta { min-width: 0; flex: 1; display: flex; flex-direction: column; }
.cmd-status .meta b { font-weight: 500; font-size: 13px; }
.cmd-status .meta span { color: var(--muted-foreground); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.stack { display: flex; }
.stack .avatar { box-shadow: 0 0 0 2px var(--dk-raise); }
.stack .avatar + .avatar { margin-left: -7px; }
.cmd-title { padding: 10px 10px 4px; font-size: 12px; color: var(--muted-foreground); }
.cmd-item { display: flex; width: 100%; align-items: center; gap: 10px; height: 38px; padding: 0 10px; border: 0; border-radius: 8px;
  background: none; color: var(--foreground); font-size: 13.5px; text-align: left; cursor: pointer; }
.cmd-item svg { color: var(--muted-foreground); }
.cmd-item.sel { background: rgb(var(--dk-ink) / .08); }
.cmd-item.sel svg { color: var(--foreground); }
.cmd-item .label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cmd-item .count { min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: #3b82f6; color: #fff; font-size: 11px; font-weight: 600; line-height: 18px; text-align: center; }
.cmd-item.danger, .cmd-item.danger svg { color: #dc2626; }
.cmd-item.danger.sel { background: rgba(220,38,38,.12); }
.cmd-empty { padding: 18px 10px; text-align: center; color: var(--muted-foreground); font-size: 13px; }

/* composer (new comment) */
.card.composer { width: 340px; padding: 0; border-radius: 14px; background: var(--dk-bg); border: 1px solid rgb(var(--dk-ink) / .12);
  box-shadow: 0 16px 48px rgba(0,0,0,.4); overflow: visible; }
.composer .box { border: 0; background: transparent; padding: 12px 14px 4px; box-shadow: none; }
.composer .box:focus-within { box-shadow: none; }
.composer textarea { font-size: 14px; }
.composer .err { margin: 0 14px 6px; }
.c-quote { margin: 12px 14px 0; padding-left: 8px; border-left: 2px solid var(--border); color: var(--muted-foreground); font-size: 12px; font-style: italic; }
.c-tools { display: flex; align-items: center; gap: 2px; padding: 4px 8px 8px; }
.c-tools .icon-btn.off { color: #52525b; }
.c-tools .icon-btn.on { color: var(--foreground); }
.c-sep { width: 1px; height: 16px; background: var(--border); margin: 0 4px; }
.c-status { flex: 1; min-width: 0; padding: 0 6px; font-size: 11px; color: #71717a; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.c-send { width: 30px; height: 30px; border-radius: 50%; border: 0; background: var(--dk-fg); color: var(--dk-bg); display: inline-flex;
  align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
.c-send:disabled { background: var(--dk-hover2); color: #71717a; cursor: default; }
.c-details { margin: 4px 12px 6px; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--muted); }
.c-details .rows { padding: 8px 10px; display: grid; grid-template-columns: auto 1fr; gap: 3px 10px; font-size: 12px; }
.c-details .k { color: var(--muted-foreground); }
.c-details .v { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.c-details .shot { display: block; width: 100%; max-height: 150px; object-fit: cover; object-position: top; border-top: 1px solid var(--border); }
.c-details .shot-wait { padding: 12px; text-align: center; color: var(--muted-foreground); font-size: 12px; border-top: 1px solid var(--border); }

/* draft pin: blue + with your avatar */
.pin.draft { width: auto; height: auto; padding: 0; background: none; box-shadow: none; display: flex; align-items: center; border-radius: 0; margin: -16px 0 0 -16px; }
.pin.draft .plus { width: 32px; height: 32px; border-radius: 50%; background: #3b82f6; color: #fff; display: inline-flex; align-items: center;
  justify-content: center; box-shadow: 0 0 0 3px var(--dk-bg), 0 4px 14px rgba(59,130,246,.5); }
.pin.draft .me { margin-left: -8px; border-radius: 50%; box-shadow: 0 0 0 2px #ec4899; }
.pin.draft.active { transform: none; box-shadow: none; }

/* CSS inspector */
.highlight.pinned { outline-color: #f59e0b; background: color-mix(in srgb, #f59e0b 10%, transparent); transition: none; }
.inspector { position: fixed; top: 12px; width: 300px; max-height: calc(100vh - 24px); display: flex; flex-direction: column;
  background: var(--dk-bg); border: 1px solid rgb(var(--dk-ink) / .12); border-radius: 14px; box-shadow: 0 24px 64px rgba(0,0,0,.45); overflow: hidden; }
.ins-head { display: flex; align-items: center; gap: 8px; padding: 8px 8px 8px 14px; border-bottom: 1px solid var(--border); }
.ins-head svg { color: var(--muted-foreground); }
.ins-head b { font-weight: 500; }
.ins-head .grow { flex: 1; }
.ins-empty { padding: 28px 18px; text-align: center; color: var(--muted-foreground); font-size: 12.5px; display: flex; flex-direction: column; gap: 4px; }
.ins-empty b { color: var(--foreground); font-weight: 500; font-size: 13px; }
.ins-el { padding: 10px 14px; border-bottom: 1px solid var(--border); }
.ins-el .name { color: #fbbf24; font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ins-el .dim { color: var(--muted-foreground); font-size: 12px; margin-top: 2px; }
.ins-body { overflow-y: auto; min-height: 0; padding: 4px 0 8px; }
.ins-sec { padding: 8px 14px; }
.ins-title { font-size: 11px; font-weight: 500; text-transform: uppercase; letter-spacing: .04em; color: #71717a; margin-bottom: 6px; }
.ins-row { display: grid; grid-template-columns: 84px 1fr; gap: 8px; padding: 3px 0; font-size: 12.5px; }
.ins-row .k { color: var(--muted-foreground); }
.ins-row .v { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: "Geist Mono", ui-monospace, monospace; font-size: 12px; }
.sw-row { display: inline-flex; align-items: center; gap: 6px; }
.sw { width: 12px; height: 12px; border-radius: 3px; box-shadow: inset 0 0 0 1px rgb(var(--dk-ink) / .25); flex-shrink: 0; }
.clip { display: block; overflow: hidden; text-overflow: ellipsis; }
.ins-foot { display: flex; justify-content: flex-end; gap: 6px; padding: 10px 12px; border-top: 1px solid var(--border); }
/* One fixed height whatever is picked: no jump between the empty state and elements with more or fewer
   sections. The sections scroll; the element name and the buttons stay put. */
.inspector { height: min(540px, calc(100vh - 24px)); }
.toolbar.dock.expanded > .inspector { height: min(540px, calc(100vh - 24px)); }
.ins-head, .ins-el, .ins-foot { flex-shrink: 0; }
.ins-body { flex: 1; overscroll-behavior: contain; }
.ins-empty { flex: 1; justify-content: center; padding-bottom: 48px; }
.ins-empty .empty-ic { margin-bottom: 8px; }
.ins-foot { margin-top: auto; }
.ins-swap { animation: fx-ins-swap .18s ease-out both; }
@keyframes fx-ins-swap { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: none; } }
/* switching elements: only the values that changed refresh, the rest of the panel holds still */
.ins-row.chg .v, .ins-el .chg { animation: fx-ins-chg .22s ease-out both; }
@keyframes fx-ins-chg { from { opacity: .2; transform: translateY(2px); } to { opacity: 1; transform: none; } }
/* box-model numbers are centred with transform, so they only fade */
.bm .chg { animation: fx-ins-fade .22s ease-out both; }
@keyframes fx-ins-fade { from { opacity: .2; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .ins-swap, .ins-row.chg .v, .ins-el .chg, .bm .chg { animation: none; } }
.bm { position: relative; display: flex; align-items: center; justify-content: center; padding: 18px 26px; border-radius: 4px;
  font-family: "Geist Mono", ui-monospace, monospace; font-size: 10.5px; }
.bm.m { background: rgba(251,146,60,.14); border: 1px dashed rgba(251,146,60,.5); }
.bm.bd { background: rgba(250,204,21,.12); border: 1px solid rgba(250,204,21,.45); width: 100%; }
.bm.p { background: rgba(74,222,128,.12); border: 1px dashed rgba(74,222,128,.45); width: 100%; }
.bm.c { background: rgba(96,165,250,.18); border: 1px solid rgba(96,165,250,.5); padding: 8px 6px; width: 100%; color: #bfdbfe; }
.bm > .lbl { position: absolute; top: 2px; left: 5px; font-size: 9px; color: #a1a1aa; }
.bm > .t, .bm > .b, .bm > .l, .bm > .r { position: absolute; color: var(--dk-fg2); }
.bm > .t { top: 2px; left: 50%; transform: translateX(-50%); }
.bm > .b { bottom: 2px; left: 50%; transform: translateX(-50%); }
.bm > .l { left: 6px; top: 50%; transform: translateY(-50%); }
.bm > .r { right: 6px; top: 50%; transform: translateY(-50%); }

/* unread count on the pill + preview card */
.ucount { position: absolute; top: -3px; right: -3px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px;
  background: #3b82f6; color: #fff; font-size: 10.5px; font-weight: 600; line-height: 18px; text-align: center; box-shadow: 0 0 0 2px var(--dk-bg); }
.peek { position: absolute; right: calc(100% + 12px); top: 0; width: 320px; max-width: calc(100vw - 90px); cursor: default;
  background: var(--dk-bg); border: 1px solid rgb(var(--dk-ink) / .12); border-radius: 14px; box-shadow: 0 16px 48px rgba(0,0,0,.4); overflow: hidden; }
.toolbar.dock.left .peek { right: auto; left: calc(100% + 12px); }
.peek-head { display: flex; align-items: center; gap: 8px; padding: 8px 6px 8px 14px; border-bottom: 1px solid var(--border); font-size: 13px; }
.peek-head b { font-weight: 500; }
.peek-head .grow { flex: 1; }
.udot { width: 8px; height: 8px; border-radius: 50%; background: #3b82f6; box-shadow: 0 0 0 3px rgba(59,130,246,.2); }
.link { border: 0; background: none; padding: 4px 6px; border-radius: 6px; color: var(--muted-foreground); font-size: 12px; cursor: pointer; }
.link:hover { color: var(--foreground); background: var(--accent); }
.peek-item { display: flex; gap: 10px; width: 100%; padding: 10px 14px; border: 0; background: none; text-align: left; cursor: pointer; color: var(--foreground); }
.peek-item + .peek-item { border-top: 1px solid rgb(var(--dk-ink) / .06); }
.peek-item:hover { background: rgb(var(--dk-ink) / .05); }
.peek-text { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
.peek-meta { display: flex; align-items: baseline; gap: 6px; font-size: 12px; color: var(--muted-foreground); }
.peek-meta b { color: var(--foreground); font-weight: 500; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.peek-body { font-size: 13px; line-height: 1.4; color: var(--dk-fg2); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.peek-page { font-size: 11px; color: #71717a; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.peek-more { display: block; width: 100%; padding: 9px 14px; border: 0; border-top: 1px solid var(--border); background: none;
  color: var(--muted-foreground); font-size: 12px; text-align: left; cursor: pointer; }
.peek-more:hover { color: var(--foreground); background: rgb(var(--dk-ink) / .04); }
.peek-meta .tag { font-size: 10.5px; padding: 0 5px; border-radius: 4px; background: rgb(var(--dk-ink) / .08); color: #a1a1aa; }

/* resolve: a check inside a circle; filled green once resolved */
.icon-btn.resolve svg { width: 17px; height: 17px; }
.icon-btn.resolve:hover { color: var(--success); }
.icon-btn.resolve.done { color: var(--success); }
.icon-btn.resolve.done svg circle { fill: var(--success); stroke: var(--success); }
.icon-btn.resolve.done svg path { stroke: #fff; }

/* movable pins */
.pin, .pin.movable { cursor: default; }
.pin.movable { touch-action: none; }
.pin.dragging { transform: scale(1.15); transform-origin: bottom left; z-index: 2; box-shadow: 0 8px 24px rgba(0,0,0,.35); transition: none; }

/* open animations: panels grow out of the pill */
@keyframes fx-grow-left { from { opacity: 0; transform: translateX(14px) scale(.92); clip-path: inset(30% 0 30% 70% round 999px); }
  to { opacity: 1; transform: none; clip-path: inset(0 0 0 0 round 14px); } }
@keyframes fx-grow-right { from { opacity: 0; transform: translateX(-14px) scale(.92); clip-path: inset(30% 70% 30% 0 round 999px); }
  to { opacity: 1; transform: none; clip-path: inset(0 0 0 0 round 14px); } }
@keyframes fx-pop { from { opacity: 0; transform: translateY(6px) scale(.97); } to { opacity: 1; transform: none; } }
.cmd.enter, .peek.enter { transform-origin: right center; animation: fx-grow-left .26s cubic-bezier(.2,.9,.25,1) both; }
.toolbar.dock.left .cmd.enter, .toolbar.dock.left .peek.enter { transform-origin: left center; animation-name: fx-grow-right; }
.inspector.enter { animation: fx-grow-left .26s cubic-bezier(.2,.9,.25,1) both; }
.card.enter, .inbox.enter { animation: fx-pop .18s cubic-bezier(.2,.9,.25,1) both; }
@media (prefers-reduced-motion: reduce) { .enter { animation: none !important; } }

/* inbox tabs: fixed-height filter row so switching never shifts the list */
.inbox .filters { min-height: 28px; align-items: center; }
.inbox .mark-all { margin-left: auto; }
.inbox .mark-all.hidden { visibility: hidden; pointer-events: none; }
.inbox .seg button, .inbox .chip { transition: background-color .12s, color .12s; }

/* draggable comment boxes */
.card.composer textarea, .card.composer button { cursor: auto; }
.card.composer button { cursor: pointer; }
.card.dragging { opacity: .92; box-shadow: 0 24px 60px rgba(0,0,0,.45); transition: none; user-select: none; }

/* draggable panels keep the normal cursor */
.cmd.dragging, .peek.dragging, .inbox.dragging, .inspector.dragging { opacity: .95; transition: none; user-select: none; box-shadow: 0 28px 70px rgba(0,0,0,.5); }

/* copy confirmation on the button itself */
button.copied { position: relative; color: #22c55e !important; }
button.btn.copied { border-color: rgba(34,197,94,.5) !important; }
.copied-tip { position: absolute; bottom: calc(100% + 6px); left: 50%; transform: translateX(-50%); padding: 3px 8px; border-radius: 6px;
  background: #22c55e; color: #052e16; font-size: 11px; font-weight: 600; white-space: nowrap; pointer-events: none;
  box-shadow: 0 4px 12px rgba(0,0,0,.25); animation: fx-tip .16s ease-out both; }
@keyframes fx-tip { from { opacity: 0; transform: translate(-50%, 4px); } to { opacity: 1; transform: translate(-50%, 0); } }
.card-head .copied-tip { bottom: auto; top: calc(100% + 6px); z-index: 3; }

/* ---------- the pill expands into the open panel ---------- */
.toolbar.dock.expanded { background: transparent; border-color: transparent; box-shadow: none; }
.toolbar.dock .tb { position: relative; z-index: 2; }
.toolbar.dock.expanded > .cmd, .toolbar.dock.expanded > .inbox, .toolbar.dock.expanded > .inspector {
  position: absolute; left: auto; right: -1px; bottom: auto; z-index: 1; box-sizing: border-box; padding-right: 50px;
  background: var(--dk-bg); border: 1px solid rgb(var(--dk-ink) / .14); border-radius: 22px; box-shadow: 0 24px 64px rgba(0,0,0,.45); }
.toolbar.dock.expanded.left > .cmd, .toolbar.dock.expanded.left > .inbox, .toolbar.dock.expanded.left > .inspector {
  right: auto; left: -1px; padding-right: 0; padding-left: 50px; }
.toolbar.dock.expanded > .cmd { width: 410px; }
/* inbox hugs its content: only as tall as the list, scrolling once it's long */
.toolbar.dock.expanded > .inbox { width: 390px; height: auto; max-height: min(520px, calc(100vh - 24px)); top: 0; }
.toolbar.dock.expanded > .inbox .list { flex: 0 1 auto; min-height: 0; }
.toolbar.dock.expanded > .inspector { width: 350px; }
/* the content area gets a divider from the pill's button column */
.toolbar.dock.expanded > .cmd::after, .toolbar.dock.expanded > .inbox::after, .toolbar.dock.expanded > .inspector::after {
  content: ""; position: absolute; top: 14px; bottom: 14px; right: 49px; width: 1px; background: rgb(var(--dk-ink) / .08); pointer-events: none; }
.toolbar.dock.expanded.left > .cmd::after, .toolbar.dock.expanded.left > .inbox::after, .toolbar.dock.expanded.left > .inspector::after { right: auto; left: 49px; }
/* floating (dragged-away) inbox/inspector keep their own card look */
.toolbar.dock > .inbox, .toolbar.dock > .inspector { position: absolute; }

/* grow animation: starts as the pill's own shape and opens out to the panel */
/* 1) the pill stretches sideways at its own height, 2) then opens up/down to the full panel */
@keyframes fx-expand {
  0% { clip-path: inset(var(--pt, 40%) 0 var(--pb, 40%) calc(100% - 50px) round 24px); animation-timing-function: cubic-bezier(.5,0,.3,1); }
  50% { clip-path: inset(var(--pt, 40%) 0 var(--pb, 40%) 0 round 24px); animation-timing-function: cubic-bezier(.4,0,.2,1); }
  100% { clip-path: inset(0 0 0 0 round 22px); } }
@keyframes fx-expand-left {
  0% { clip-path: inset(var(--pt, 40%) calc(100% - 50px) var(--pb, 40%) 0 round 24px); animation-timing-function: cubic-bezier(.5,0,.3,1); }
  50% { clip-path: inset(var(--pt, 40%) 0 var(--pb, 40%) 0 round 24px); animation-timing-function: cubic-bezier(.4,0,.2,1); }
  100% { clip-path: inset(0 0 0 0 round 22px); } }
.toolbar.dock.expanded > .enter { animation: fx-expand .5s linear both !important; transform: none; opacity: 1; }
.toolbar.dock.expanded.left > .enter { animation-name: fx-expand-left !important; }
/* the shape grows first (empty, just the pill's black surface); the content fades in once it's open */
.toolbar.dock.expanded > .enter > * { animation: fx-content .2s ease-out .42s both; }
@keyframes fx-content { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .toolbar.dock.expanded > .enter, .toolbar.dock.expanded > .enter > * { animation: none !important; } }

/* ---------- share access (view inside the menu panel) ---------- */
.share-head { display: flex; align-items: center; gap: 8px; }
.share-head b { font-weight: 600; font-size: 14px; margin-right: auto; }
.share-form { display: flex; gap: 6px; padding: 4px 2px 0; }
.share-input { flex: 1; min-width: 0; height: 32px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--input);
  background: rgb(var(--dk-ink) / .04); color: var(--foreground); font: inherit; font-size: 13px; outline: none; }
.share-input:focus { border-color: var(--ring); box-shadow: 0 0 0 3px rgb(var(--dk-ink) / .08); }
.share-input::placeholder { color: var(--muted-foreground); }
.share-hint { margin: 6px 2px 10px; font-size: 12px; color: var(--muted-foreground); }
.share-msg { margin: 0 2px 10px; padding: 8px 10px; border-radius: 8px; font-size: 12.5px; display: flex; flex-direction: column; gap: 6px;
  background: rgb(var(--dk-ink) / .05); border: 1px solid var(--border); }
.share-msg.ok { border-color: rgba(34,197,94,.35); }
.share-msg.bad { border-color: rgba(248,113,113,.45); color: #f87171; }
.share-link { display: flex; align-items: center; gap: 6px; padding: 4px 4px 4px 8px; border-radius: 6px; background: rgb(var(--dk-ink) / .06); }
.share-link .mono { flex: 1; min-width: 0; font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.share-row, .share-person { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 8px; }
.share-row { background: rgb(var(--dk-ink) / .05); margin: 0 2px 4px; }
.share-row > span svg, .share-row svg { color: var(--muted-foreground); }
.share-row .grow, .share-person .grow { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.share-row b, .share-person b { font-weight: 500; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.share-row .grow span, .share-person .grow > span { color: var(--muted-foreground); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.share-person .you { color: var(--muted-foreground); font-weight: 400; }
.share-person .role { font-size: 12px; color: var(--muted-foreground); }
.avatar.ghost { width: 28px; height: 28px; background: rgb(var(--dk-ink) / .08); color: var(--muted-foreground); }
.avatar.ghost svg { width: 14px; height: 14px; }
button.stack { border: 0; background: none; padding: 2px 4px; border-radius: 999px; cursor: pointer; align-items: center; color: var(--muted-foreground); }
button.stack:hover { background: rgb(var(--dk-ink) / .08); color: var(--foreground); }
button.stack > span:last-child svg { margin-left: 6px; width: 15px; height: 15px; }


/* ---------- tooltips ---------- */
.tip { position: fixed; z-index: 10; display: flex; align-items: center; gap: 6px; max-width: 280px; padding: 5px 8px;
  border-radius: 7px; background: var(--dk-fg); color: var(--dk-bg); font-size: 12px; font-weight: 500; line-height: 16px;
  white-space: pre-line; pointer-events: none; box-shadow: 0 6px 20px rgba(0,0,0,.28); opacity: 0; }
.tip .kbd { color: inherit; opacity: .7; border-color: currentColor; padding: 0 4px; line-height: 15px; font-size: 10.5px; }
.tip.show { animation: fx-tip-in .12s cubic-bezier(.2,.9,.25,1) both; }
.tip.above { --tx: 0; --ty: 3px; }
.tip.below { --tx: 0; --ty: -3px; }
.tip.left { --tx: 3px; --ty: 0; }
.tip.right { --tx: -3px; --ty: 0; }
@keyframes fx-tip-in { from { opacity: 0; transform: translate(var(--tx, 0), var(--ty, 3px)); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .tip.show { animation: none; opacity: 1; } }

/* ---------- close animations: the open ones in reverse ---------- */
.leave { pointer-events: none !important; }
/* docked panel: content fades out, the panel closes to the pill's height, then folds into the pill */
@keyframes fx-collapse {
  0% { clip-path: inset(0 0 0 0 round 22px); animation-timing-function: cubic-bezier(.6,0,.8,.4); }
  12% { clip-path: inset(0 0 0 0 round 22px); animation-timing-function: cubic-bezier(.5,0,.3,1); }
  55% { clip-path: inset(var(--pt, 40%) 0 var(--pb, 40%) 0 round 24px); animation-timing-function: cubic-bezier(.6,0,.4,1); }
  100% { clip-path: inset(var(--pt, 40%) 0 var(--pb, 40%) calc(100% - 50px) round 24px); } }
@keyframes fx-collapse-left {
  0% { clip-path: inset(0 0 0 0 round 22px); animation-timing-function: cubic-bezier(.6,0,.8,.4); }
  12% { clip-path: inset(0 0 0 0 round 22px); animation-timing-function: cubic-bezier(.5,0,.3,1); }
  55% { clip-path: inset(var(--pt, 40%) 0 var(--pb, 40%) 0 round 24px); animation-timing-function: cubic-bezier(.6,0,.4,1); }
  100% { clip-path: inset(var(--pt, 40%) calc(100% - 50px) var(--pb, 40%) 0 round 24px); } }
@keyframes fx-content-out { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateY(4px); } }
.toolbar.dock.expanded > .leave { animation: fx-collapse .42s linear both !important; transform: none; opacity: 1; }
.toolbar.dock.expanded.left > .leave { animation-name: fx-collapse-left !important; }
.toolbar.dock.expanded > .leave > * { animation: fx-content-out .1s ease-in both !important; }
/* peek and floating panels/cards */
@keyframes fx-shrink-left { from { opacity: 1; transform: none; clip-path: inset(0 0 0 0 round 14px); }
  to { opacity: 0; transform: translateX(14px) scale(.92); clip-path: inset(30% 0 30% 70% round 999px); } }
@keyframes fx-shrink-right { from { opacity: 1; transform: none; clip-path: inset(0 0 0 0 round 14px); }
  to { opacity: 0; transform: translateX(-14px) scale(.92); clip-path: inset(30% 70% 30% 0 round 999px); } }
@keyframes fx-pop-out { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateY(6px) scale(.97); } }
.peek.leave { transform-origin: right center; animation: fx-shrink-left .2s cubic-bezier(.4,0,.6,1) both; }
.toolbar.dock.left .peek.leave { transform-origin: left center; animation-name: fx-shrink-right; }
.card.leave, .inbox.leave, .inspector.leave, .cmd.leave { animation: fx-pop-out .14s cubic-bezier(.4,0,1,1) both; }
/* resume point when a closing panel is re-attached after a re-render */
.leave, .leave > * { animation-delay: var(--ld, 0ms) !important; }
@media (prefers-reduced-motion: reduce) { .leave, .leave > * { animation: none !important; } }
/* ---------- comments panel (v2) ---------- */
.inbox-head.v2 { padding: 10px 8px 0 14px; }
.inbox-head.v2 .row1 { display: flex; align-items: center; gap: 2px; min-height: 32px; }
.inbox-head.v2 h3 { margin: 0; font-size: 14px; font-weight: 600; letter-spacing: -.01em; }
.head-count { margin-left: 7px; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: var(--muted); color: var(--muted-foreground);
  font-size: 11.5px; font-weight: 600; line-height: 20px; text-align: center; font-variant-numeric: tabular-nums; }
.inbox-head.v2 .grow { flex: 1; }
.search-wrap { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: 32px; padding: 0 10px; margin-right: 2px; border-radius: 8px;
  background: var(--muted); color: var(--muted-foreground); cursor: text; }
.search-wrap:focus-within { box-shadow: 0 0 0 2px color-mix(in srgb, var(--ring, #3b82f6) 45%, transparent); }
.inbox-search { flex: 1; min-width: 0; border: 0; outline: none; background: none; color: var(--foreground); font: inherit; font-size: 13px; padding: 0; }
.inbox-search::-webkit-search-cancel-button { display: none; }
.inbox-pick { position: relative; display: flex; }
.filter-btn { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 9px; border: 0; border-radius: 8px; background: none;
  color: var(--muted-foreground); font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer; }
.filter-btn:hover, .filter-btn.on { background: var(--accent); color: var(--foreground); }
.inbox-menu { position: absolute; top: calc(100% + 6px); right: 0; z-index: 5; min-width: 190px; padding: 4px; background: var(--card);
  color: var(--foreground); border: 1px solid var(--border); border-radius: 10px; box-shadow: var(--shadow-lg); animation: fx-pop .14s ease-out both; }
.inbox-menu .mi { height: 30px; font-size: 13px; font-weight: 400; font-family: inherit; }
.inbox-menu .mi.sel { background: var(--accent); }
.inbox-menu .kbd-check { margin-left: auto; color: var(--muted-foreground); }
.inbox-menu .menu-title { padding: 6px 8px 4px; font-size: 11px; font-weight: 500; color: var(--muted-foreground); }
.inbox-menu .menu-sep { height: 1px; margin: 4px -4px; background: var(--border); }
.tabs { display: flex; align-items: center; gap: 16px; margin-top: 4px; padding-right: 6px; }
.tab { position: relative; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 1px; border: 0; background: none;
  color: var(--muted-foreground); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; transition: color .12s; }
.tab:hover { color: var(--foreground); }
.tab.on { color: var(--foreground); }
.tab.on::after { content: ""; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; border-radius: 2px; background: var(--foreground); }
.tab-n { font-size: 11px; font-weight: 600; color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
.tabs .mark-all { font-size: 12px; }
.inbox-head.v2 .tabs .grow { flex: 1; }

.item.v2 { position: relative; padding: 12px 14px; }
.item.v2.is-resolved { opacity: .62; }
.item.v2 .item-top b { font-weight: 600; font-size: 13px; }
.item.v2 .item-top .when { font-size: 11.5px; }
.item.v2 .item-body { margin-top: 3px; font-size: 13px; line-height: 1.45; color: var(--foreground); opacity: .82; }
.item.v2.unread .item-body { opacity: 1; font-weight: 500; }
.item-reply { display: flex; align-items: flex-start; gap: 6px; margin-top: 7px; padding: 6px 8px; border-radius: 8px; background: var(--muted);
  font-size: 12px; line-height: 1.4; color: var(--muted-foreground); min-width: 0; }
.item-reply > span:last-child { display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.item-reply b { color: var(--foreground); font-weight: 500; }
.item.v2 .item-meta { margin-top: 8px; gap: 8px; }
.item-meta .replies { display: inline-flex; align-items: center; gap: 3px; }
.item-meta .replies svg { width: 12px; height: 12px; }
.inbox.v2 .item-wrap .item-tab { top: auto; bottom: 8px; right: 10px; }
.empty-ic { display: flex; width: 40px; height: 40px; margin: 0 auto 12px; align-items: center; justify-content: center; border-radius: 12px;
  background: var(--muted); color: var(--muted-foreground); }

/* ---------- close button: comment threads and the unread preview ----------
   28px button, 8px from the panel's top and right edges (outside the pill's 50px column when docked).
   Header rows are 44px tall so the close lines up with the title and the other header buttons.
   (Panels that open from the pill — Toolbar, Share, Comments, Inspect — close from their pill button instead.) */
.panel-x { position: absolute; top: 8px; right: 8px; z-index: 4; }
/* keep header content clear of it */
.card-head, .peek-head { min-height: 44px; box-sizing: border-box; padding-right: 44px; }
.card-head { position: relative; }
.card-head::after { content: ""; position: absolute; right: 39px; top: 14px; bottom: 14px; width: 1px; background: var(--border); }
.inbox-head.v2 { padding-top: 6px; }

.cmd-head.share-head { padding-top: 8px; padding-bottom: 8px; min-height: 44px; box-sizing: border-box; }
.cmd-head .cmd-chip { vertical-align: middle; }
/* pill button standing in as a panel's close */
.tb.closer svg { animation: fx-closer .2s cubic-bezier(.2,.9,.3,1.2) both; }
@keyframes fx-closer { from { transform: rotate(-90deg) scale(.6); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .tb.closer svg { animation: none; } }

/* ---------- share access v2 ---------- */
.cmd.share { display: flex; flex-direction: column; max-height: min(640px, calc(100vh - 24px)); }
.share-title { display: flex; flex-direction: column; min-width: 0; margin-right: auto; }
.share-title b { font-size: 14px; font-weight: 600; letter-spacing: -.01em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.share-title span { font-size: 12px; color: var(--muted-foreground); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.share-body { padding: 12px; }
.share-invite { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 4px 0 12px; border-radius: 10px; cursor: text;
  border: 1px solid var(--input); background: rgb(var(--dk-ink) / .03); color: var(--muted-foreground); transition: border-color .12s, box-shadow .12s; }
.share-invite:focus-within { border-color: rgb(var(--dk-ink) / .35); box-shadow: 0 0 0 3px rgb(var(--dk-ink) / .08); }
.share-invite .share-input { flex: 1; height: 100%; padding: 0; border: 0; background: none; box-shadow: none; outline: none; color: var(--foreground); font: inherit; font-size: 13.5px; }
.share-invite .share-input:focus { box-shadow: none; }
.share-send { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border: 0; border-radius: 7px; cursor: pointer;
  background: var(--dk-fg); color: var(--dk-bg); font: inherit; font-size: 13px; font-weight: 500; transition: opacity .12s; }
.share-resend { height: 24px; padding: 0 8px; border: 1px solid rgb(var(--dk-ink) / .14); border-radius: 6px; background: transparent;
  color: var(--foreground); font: inherit; font-size: 11.5px; cursor: pointer; flex-shrink: 0; }
.share-resend:hover { background: rgb(var(--dk-ink) / .06); }
.share-resend:disabled { opacity: .5; cursor: default; }
.share-send:disabled { background: rgb(var(--dk-ink) / .1); color: var(--muted-foreground); cursor: default; }
.share-send .spin { width: 12px; height: 12px; }
.share-body .share-hint { margin: 8px 2px 0; }
.share-body .share-msg { margin: 8px 0 0; }
.share-msg-text { display: flex; align-items: flex-start; gap: 6px; }
.share-msg.ok .share-msg-text svg { color: #22c55e; flex-shrink: 0; margin-top: 1px; }
.share-sec { display: flex; align-items: center; gap: 6px; margin: 18px 2px 6px; font-size: 12px; font-weight: 500; color: var(--muted-foreground); }
.share-n { min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: rgb(var(--dk-ink) / .08); font-size: 11px; line-height: 18px; text-align: center; }
.share-people { display: flex; flex-direction: column; gap: 2px; margin: 0 -4px; }
.share-body .share-person { padding: 6px 4px 6px 6px; border-radius: 10px; }
.share-body .share-person:hover { background: rgb(var(--dk-ink) / .04); }
.share-person .you { margin-left: 6px; padding: 1px 6px; border-radius: 999px; background: rgb(var(--dk-ink) / .08); color: var(--muted-foreground); font-size: 10.5px; font-weight: 500; vertical-align: 1px; }
.share-person .role { flex-shrink: 0; height: 22px; padding: 0 8px; border-radius: 999px; font-size: 11.5px; line-height: 22px; color: var(--muted-foreground); }
.share-person .role.owner { background: rgb(var(--dk-ink) / .08); color: var(--foreground); }
.share-person .role.pending { border: 1px dashed rgb(var(--dk-ink) / .2); line-height: 20px; }
.share-person .avatar.ghost { width: 32px; height: 32px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
  border: 1px dashed rgb(var(--dk-ink) / .25); color: var(--muted-foreground); background: none; }
.share-person .revoke { opacity: 0; margin-left: -2px; }
.share-person:hover .revoke, .share-person .revoke:focus-visible { opacity: 1; }
.share-access { border: 1px solid var(--border); border-radius: 12px; padding: 10px; transition: border-color .15s, background .15s; }
.share-access.on { border-color: rgba(34,197,94,.35); background: rgba(34,197,94,.05); }
.share-access.skeleton { height: 58px; box-sizing: border-box; }
.sk { display: block; border-radius: 6px; background: linear-gradient(90deg, rgb(var(--dk-ink) / .06) 25%, rgb(var(--dk-ink) / .12) 50%, rgb(var(--dk-ink) / .06) 75%) 0 0 / 300% 100%;
  animation: fx-sk 1.4s ease-in-out infinite; }
.share-body .share-person.sk-row:hover { background: transparent; }
.sk-row .grow { gap: 6px; }
.sk-av { width: 32px; height: 32px; flex-shrink: 0; border-radius: 999px; }
.sk-line { height: 10px; max-width: 100%; }
.sk-line.sm { height: 8px; opacity: .8; }
.sk-role { width: 52px; height: 22px; flex-shrink: 0; border-radius: 999px; }
@keyframes fx-sk { from { background-position: 100% 0; } to { background-position: 0 0; } }
@media (prefers-reduced-motion: reduce) { .sk { animation: none; } }
.share-access-row { display: flex; align-items: center; gap: 10px; }
.share-access-ic { display: flex; align-items: center; justify-content: center; width: 34px; height: 34px; border-radius: 50%; flex-shrink: 0;
  background: rgb(var(--dk-ink) / .08); color: var(--muted-foreground); }
.share-access.on .share-access-ic { background: rgba(34,197,94,.16); color: #22c55e; }
.share-access .grow { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.share-access b { font-size: 13px; font-weight: 500; }
.share-access .grow span { font-size: 12px; color: var(--muted-foreground); }
.share-access .share-link { margin-top: 10px; }
.share-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; border-top: 1px solid var(--border); flex-shrink: 0; }
.share-copy { display: inline-flex; align-items: center; gap: 7px; height: 32px; padding: 0 12px; border-radius: 8px; cursor: pointer;
  border: 1px solid var(--border); background: none; color: var(--foreground); font: inherit; font-size: 13px; font-weight: 500; }
.share-copy:hover { background: rgb(var(--dk-ink) / .06); }
.share-copy.copied svg { color: #22c55e; }
.share-done { height: 32px; padding: 0 16px; border: 0; border-radius: 8px; cursor: pointer; background: var(--dk-fg); color: var(--dk-bg);
  font: inherit; font-size: 13px; font-weight: 500; }
.share-done:hover { opacity: .9; }

/* ---------- signed-out welcome panel ---------- */
.cmd.welcome { width: 340px; }
.wl-hero { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 22px 18px 16px; border-bottom: 1px solid var(--border); }
.wl-icons { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; color: var(--muted-foreground); }
.wl-feat { display: flex; opacity: .8; }
.wl-feat svg { width: 18px; height: 18px; }
.wl-logo { display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; margin: 0 4px; border-radius: 11px;
  background: var(--dk-fg); color: var(--dk-bg); box-shadow: 0 0 0 6px rgb(var(--dk-ink) / .06); }
.wl-logo svg { width: 27px; height: 27px; color: var(--dk-bg) !important; }
.wl-title { font-size: 16px; font-weight: 600; color: var(--foreground); letter-spacing: -.01em; }
.wl-sub { margin-top: 3px; font-size: 14px; color: var(--muted-foreground); }
.wl-cta { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 38px; margin-top: 16px; border: 0; border-radius: 8px;
  background: var(--dk-fg); color: var(--dk-bg); font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; transition: opacity .15s; }
.wl-cta:hover { opacity: .9; }
.wl-cta:disabled { opacity: .75; cursor: default; }
.wl-cta:focus-visible { outline: 2px solid #3b82f6; outline-offset: 2px; }
.wl-fine { margin-top: 10px; font-size: 12px; color: var(--muted-foreground); }
.wl-cancel { margin-top: 6px; }
.wl-list { padding: 6px; }
.spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; animation: fx-spin .7s linear infinite; }
@keyframes fx-spin { to { transform: rotate(360deg); } }
.kbds { display: inline-flex; gap: 4px; margin-left: auto; }
.cmd-item .ext { margin-left: auto; display: flex; }
/* Theme row: Auto / Light / Dark as three round icon buttons in a pill */
.theme-seg { display: inline-flex; align-items: center; gap: 2px; margin-left: auto; padding: 2px; border-radius: 999px; border: 1px solid rgb(var(--dk-ink) / .14); }
.theme-seg-opt { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 999px;
  background: transparent; color: var(--muted-foreground); cursor: pointer; transition: background-color .12s, color .12s; }
.theme-seg-opt svg { width: 13px; height: 13px; color: inherit !important; }
.theme-seg-opt:hover { color: var(--foreground); }
.theme-seg-opt.on { background: rgb(var(--dk-ink) / .12); color: var(--foreground); box-shadow: inset 0 0 0 1px rgb(var(--dk-ink) / .16); }
.theme-seg-opt:focus-visible { outline: 2px solid rgb(var(--dk-ink) / .4); outline-offset: 1px; }
.cmd-item .ext svg { width: 14px; height: 14px; }
.cmd-item .kbds + .ext { margin-left: 0; }

/* ---------- link sharing switch ---------- */
.switch { position: relative; flex-shrink: 0; width: 34px; height: 20px; padding: 0; border: 0; border-radius: 999px; cursor: pointer;
  background: rgb(var(--dk-ink) / .18); transition: background .15s; }
.switch .knob { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff;
  box-shadow: 0 1px 2px rgba(0,0,0,.3); transition: transform .15s; }
.switch.on { background: #22c55e; }
.switch.on .knob { transform: translateX(14px); }
.switch:disabled { opacity: .6; cursor: default; }
.switch:focus-visible { outline: 2px solid #3b82f6; outline-offset: 2px; }
.share-row.join.on > svg { color: #22c55e; }
.join-link { margin: -2px 2px 8px; }

/* hidden toolbar: confirmation toast on its own */
.toast.solo { position: fixed; left: 50%; right: auto; top: auto; bottom: 24px; transform: translateX(-50%); }

/* ---------- scrollbars: thin rounded thumb, no track, follows the panel's light/dark tokens ---------- */
.root ::-webkit-scrollbar { width: 10px; height: 10px; }
.root ::-webkit-scrollbar-track, .root ::-webkit-scrollbar-corner { background: transparent; }
.root ::-webkit-scrollbar-button { display: none; }
.root ::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--foreground) 16%, transparent); border-radius: 999px;
  border: 3px solid transparent; background-clip: padding-box; min-height: 28px; }
.root ::-webkit-scrollbar-thumb:hover { background-color: color-mix(in srgb, var(--foreground) 30%, transparent); border-width: 2px; }
.root ::-webkit-scrollbar-thumb:active { background-color: color-mix(in srgb, var(--foreground) 40%, transparent); }
@supports not selector(::-webkit-scrollbar) {
  .root * { scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--foreground) 22%, transparent) transparent; }
}

/* ---------- site status card (top of the Toolbar menu) ---------- */
.cmd-status.v2 { gap: 10px; padding: 8px 8px 8px 8px; border: 1px solid var(--border); background: rgb(var(--dk-ink) / .03); border-radius: 12px; margin-bottom: 8px; }
.site-tile { position: relative; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; border-radius: 9px;
  background: hsl(var(--th) 70% 50% / .16); color: hsl(var(--th) 75% 62%); font-size: 14px; font-weight: 600; letter-spacing: -.01em; }
.root.light .site-tile { color: hsl(var(--th) 65% 38%); }
.site-tile .live { position: absolute; right: -2px; bottom: -2px; width: 9px; height: 9px; border-radius: 50%; background: #34d399; box-shadow: 0 0 0 2px var(--dk-bg); }
.cmd-status.v2 .meta { gap: 1px; }
.cmd-status.v2 .meta b { font-size: 13px; font-weight: 600; letter-spacing: -.005em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cmd-status.v2 .meta > span { display: flex; min-width: 0; font-size: 12px; color: var(--muted-foreground); }
.cmd-status.v2 .meta .host { flex-shrink: 0; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cmd-status.v2 .meta .path { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .75; }
button.stack.v2 { display: inline-flex; align-items: center; gap: 0; height: 32px; padding: 0 4px 0 5px; border-radius: 999px; border: 1px solid var(--border); background: var(--dk-bg); }
button.stack.v2:hover { border-color: rgb(var(--dk-ink) / .25); background: rgb(var(--dk-ink) / .06); }
button.stack.v2 .avatar { width: 22px; height: 22px; font-size: 10px; box-shadow: 0 0 0 2px var(--dk-bg); }
button.stack.v2 .avatar + .avatar { margin-left: -6px; }
button.stack.v2 .more { margin-left: 4px; font-size: 11px; font-weight: 500; color: var(--muted-foreground); }
button.stack.v2 .add { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; margin-left: 2px; border-radius: 50%; color: var(--muted-foreground); }
button.stack.v2 .avatar ~ .add { margin-left: 4px; }
button.stack.v2 .add svg { width: 14px; height: 14px; margin: 0; }
button.stack.v2:hover .add { color: var(--foreground); }

/* ---------- settings screen (Toolbar → Settings) ---------- */
.set-body .share-sec.first { margin-top: 2px; }
.set-card { border: 1px solid var(--border); border-radius: 12px; overflow: hidden; }
.set-row { display: flex; align-items: center; gap: 12px; padding: 10px 12px; }
.set-row + .set-row { border-top: 1px solid var(--border); }
.set-row .grow { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.set-row b { font-size: 13px; font-weight: 500; }
.set-row .grow span { font-size: 12px; color: var(--muted-foreground); }
.set-row.stack-row { flex-direction: column; align-items: stretch; gap: 8px; }
.seg { display: flex; gap: 2px; padding: 2px; border-radius: 9px; background: rgb(var(--dk-ink) / .07); }
.seg-opt { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 28px; padding: 0 10px; border: 0; border-radius: 7px; cursor: pointer;
  background: none; color: var(--muted-foreground); font: inherit; font-size: 12.5px; font-weight: 500; transition: background .12s, color .12s; }
.seg-opt:hover { color: var(--foreground); }
.seg-opt.on { background: var(--dk-bg); color: var(--foreground); box-shadow: 0 1px 2px rgb(0 0 0 / .2), 0 0 0 1px rgb(var(--dk-ink) / .08); }
.seg-opt svg { width: 13px; height: 13px; }
.set-btn { height: 28px; padding: 0 12px; border-radius: 7px; border: 1px solid var(--border); background: none; color: var(--foreground); cursor: pointer;
  font: inherit; font-size: 12.5px; font-weight: 500; }
.set-btn:hover:not(:disabled) { background: rgb(var(--dk-ink) / .06); }
.set-btn:disabled { opacity: .45; cursor: default; }
/* ---------- glass: frosted, see-through surfaces with a light-catching edge ---------- */
.root {
  --glass-bg: rgb(10 10 10 / .74); --glass-inset: rgb(255 255 255 / .10);
  --glass-edge-hi: rgb(255 255 255 / .34); --glass-edge-lo: rgb(255 255 255 / .07); --glass-edge-mid: rgb(255 255 255 / .18);
}
.root.light {
  --glass-bg: rgb(255 255 255 / .74); --glass-inset: rgb(255 255 255 / .9);
  --glass-edge-hi: rgb(9 9 11 / .20); --glass-edge-lo: rgb(9 9 11 / .06); --glass-edge-mid: rgb(9 9 11 / .12);
}
/* The pill blurs only while it's on its own: a blurring parent would stop the open panel inside it from seeing the page. */
.toolbar.dock:not(.expanded),
.toolbar.dock.expanded > .cmd, .toolbar.dock.expanded > .inbox, .toolbar.dock.expanded > .inspector,
.cmd, .peek, .inspector, .card.composer {
  border-color: transparent;
}
.toolbar.dock:not(.expanded) { box-shadow: inset 0 1px 0 var(--glass-inset), 0 0 0 1px rgb(0 0 0 / .25), 0 12px 32px rgb(0 0 0 / .35); }
.toolbar.dock.expanded > .cmd, .toolbar.dock.expanded > .inbox, .toolbar.dock.expanded > .inspector,
.cmd, .peek, .inspector, .card.composer {
  box-shadow: inset 0 1px 0 var(--glass-inset), 0 24px 64px rgb(0 0 0 / .45);
}
.toolbar.dock:not(.expanded)::before,
.toolbar.dock.expanded > .cmd::before, .toolbar.dock.expanded > .inbox::before, .toolbar.dock.expanded > .inspector::before,
.cmd::before, .peek::before, .inspector::before, .card.composer::before {
  content: ""; position: absolute; inset: 0; z-index: 3; pointer-events: none; border-radius: inherit; padding: 1px;
  background: linear-gradient(140deg, var(--glass-edge-hi), var(--glass-edge-lo) 35%, var(--glass-edge-lo) 65%, var(--glass-edge-mid));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .toolbar.dock:not(.expanded),
  .toolbar.dock.expanded > .cmd, .toolbar.dock.expanded > .inbox, .toolbar.dock.expanded > .inspector,
  .cmd, .peek, .inspector, .card.composer {
    background: var(--glass-bg);
    -webkit-backdrop-filter: blur(22px) saturate(170%); backdrop-filter: blur(22px) saturate(170%);
  }
}
@media (prefers-reduced-transparency: reduce) {
  .toolbar.dock:not(.expanded),
  .toolbar.dock.expanded > .cmd, .toolbar.dock.expanded > .inbox, .toolbar.dock.expanded > .inspector,
  .cmd, .peek, .inspector, .card.composer {
    background: var(--dk-bg); -webkit-backdrop-filter: none; backdrop-filter: none;
  }
}

/* ---------- horizontal toolbar: buttons in a row, panels open above it (below when it sits near the top) ---------- */
.toolbar.dock.hz { flex-direction: row; }
.toolbar.dock.hz .live-ai { width: 28px; height: 36px; }
.toolbar.dock.hz > .cmd, .toolbar.dock.hz > .peek { right: auto; top: auto; left: 0; bottom: calc(100% + 12px); }
.toolbar.dock.hz.top > .cmd, .toolbar.dock.hz.top > .peek { bottom: auto; top: calc(100% + 12px); }
.toolbar.dock.hz .toast { right: auto; left: 50%; transform: translateX(-50%); }
.toolbar.dock.hz .toast { bottom: calc(100% + 10px); top: auto; }
.toolbar.dock.hz.top .toast { bottom: auto; top: calc(100% + 10px); }
.toolbar.dock.hz.expanded > .cmd, .toolbar.dock.hz.expanded > .inbox, .toolbar.dock.hz.expanded > .inspector {
  right: auto; top: auto; bottom: -1px; padding-right: 0; padding-left: 0; padding-bottom: 50px; }
.toolbar.dock.hz.expanded.top > .cmd, .toolbar.dock.hz.expanded.top > .inbox, .toolbar.dock.hz.expanded.top > .inspector {
  bottom: auto; top: -1px; padding-bottom: 0; padding-top: 50px; }
.toolbar.dock.hz.expanded > .cmd::after, .toolbar.dock.hz.expanded > .inbox::after, .toolbar.dock.hz.expanded > .inspector::after {
  top: auto; bottom: 49px; left: 14px; right: 14px; width: auto; height: 1px; }
.toolbar.dock.hz.expanded.top > .cmd::after, .toolbar.dock.hz.expanded.top > .inbox::after, .toolbar.dock.hz.expanded.top > .inspector::after {
  bottom: auto; top: 49px; }
/* grow: the pill stretches out sideways at its own height, then opens upwards (or downwards) */
@keyframes fx-expand-up {
  0% { clip-path: inset(calc(100% - 50px) var(--pr, 40%) 0 var(--pl, 40%) round 24px); animation-timing-function: cubic-bezier(.5,0,.3,1); }
  50% { clip-path: inset(calc(100% - 50px) 0 0 0 round 24px); animation-timing-function: cubic-bezier(.4,0,.2,1); }
  100% { clip-path: inset(0 0 0 0 round 22px); } }
@keyframes fx-expand-down {
  0% { clip-path: inset(0 var(--pr, 40%) calc(100% - 50px) var(--pl, 40%) round 24px); animation-timing-function: cubic-bezier(.5,0,.3,1); }
  50% { clip-path: inset(0 0 calc(100% - 50px) 0 round 24px); animation-timing-function: cubic-bezier(.4,0,.2,1); }
  100% { clip-path: inset(0 0 0 0 round 22px); } }
@keyframes fx-collapse-up {
  0% { clip-path: inset(0 0 0 0 round 22px); animation-timing-function: cubic-bezier(.6,0,.8,.4); }
  12% { clip-path: inset(0 0 0 0 round 22px); animation-timing-function: cubic-bezier(.5,0,.3,1); }
  55% { clip-path: inset(calc(100% - 50px) 0 0 0 round 24px); animation-timing-function: cubic-bezier(.6,0,.4,1); }
  100% { clip-path: inset(calc(100% - 50px) var(--pr, 40%) 0 var(--pl, 40%) round 24px); } }
@keyframes fx-collapse-down {
  0% { clip-path: inset(0 0 0 0 round 22px); animation-timing-function: cubic-bezier(.6,0,.8,.4); }
  12% { clip-path: inset(0 0 0 0 round 22px); animation-timing-function: cubic-bezier(.5,0,.3,1); }
  55% { clip-path: inset(0 0 calc(100% - 50px) 0 round 24px); animation-timing-function: cubic-bezier(.6,0,.4,1); }
  100% { clip-path: inset(0 var(--pr, 40%) calc(100% - 50px) var(--pl, 40%) round 24px); } }
.toolbar.dock.hz.expanded > .enter { animation-name: fx-expand-up !important; }
.toolbar.dock.hz.expanded.top > .enter { animation-name: fx-expand-down !important; }
.toolbar.dock.hz.expanded > .leave { animation-name: fx-collapse-up !important; }
.toolbar.dock.hz.expanded.top > .leave { animation-name: fx-collapse-down !important; }
.toolbar.dock.hz > .peek.enter, .toolbar.dock.hz > .cmd.enter { transform-origin: center bottom; animation-name: fx-pop; }
.toolbar.dock.hz > .peek.leave { animation: fx-pop-out .14s cubic-bezier(.4,0,1,1) both; }

/* signed out: the reply box becomes a sign-in button */
.btn.sign-reply { width: 100%; justify-content: center; gap: 8px; }
`;
