"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActionState, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { SETTINGS_SECTIONS } from "@/lib/settings-sections";
import { readTheme, setThemePreference } from "@/app/theme-toggle";
import { saveEmailSettings, saveJobRole, savePrefs, updateWorkspace, type WorkspaceSettingsState } from "@/app/settings-actions";
import type { InboxFilterPref, Prefs, ThemePref } from "@/lib/preferences";
import { button, input } from "./styles";


/** Left-hand list of settings sections. A row of tabs on narrow screens. */
export function SettingsNav() {
  const path = usePathname();
  const groups = [...new Set(SETTINGS_SECTIONS.map((s) => s.group))];
  return (
    <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-border px-4 py-2 md:w-56 md:flex-col md:gap-0 md:overflow-visible md:border-r md:border-b-0 md:px-3 md:py-5">
      {groups.map((g) => (
        <div key={g} className="flex gap-1 md:mb-4 md:flex-col md:gap-px">
          <div className="hidden px-2 pb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase md:block">{g}</div>
          {SETTINGS_SECTIONS.filter((s) => s.group === g).map(({ id, label, Icon }) => {
            const active = path === `/settings/${id}`;
            return (
              <Link
                key={id}
                href={`/settings/${id}`}
                aria-current={active ? "page" : undefined}
                className={`flex h-8 shrink-0 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium whitespace-nowrap transition-colors ${
                  active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                }`}
              >
                <Icon size={15} strokeWidth={1.75} />
                {label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** Section heading at the top of a settings page. */
export function SettingsTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {children && <p className="mt-1 text-sm text-muted-foreground">{children}</p>}
    </div>
  );
}

/** A titled card of setting rows. */
export function SettingsCard({ title, description, children, footer }: { title: string; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-5 py-4">
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
      </div>
      <div className="divide-y divide-border">{children}</div>
      {footer && <div className="border-t border-border px-5 py-3 text-xs text-muted-foreground">{footer}</div>}
    </section>
  );
}

/** One setting: label and help on the left, the control on the right. */
export function SettingRow({ label, description, children, htmlFor }: { label: string; description?: React.ReactNode; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="flex items-center justify-between gap-6 px-5 py-4">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="block text-[13px] font-medium">
          {label}
        </label>
        {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; id?: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50 ${
        checked ? "bg-primary" : "bg-input dark:bg-input/80"
      }`}
    >
      <span className={`inline-block h-4 w-4 rounded-full bg-background shadow-sm transition-transform ${checked ? "translate-x-[18px]" : "translate-x-0.5"}`} />
    </button>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-border bg-muted/50 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-7 rounded-[5px] px-3 text-[13px] font-medium transition-colors ${
            value === o.value ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** "Saved" flash shown next to a card title after an auto-saved change. */
function useSaved() {
  const [saved, setSaved] = useState(0);
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(0), 1600);
    return () => clearTimeout(t);
  }, [saved]);
  return [saved > 0, () => setSaved(Date.now())] as const;
}

function SavedBadge({ show }: { show: boolean }) {
  return (
    <span aria-live="polite" className={`inline-flex items-center gap-1 text-xs text-emerald-500 transition-opacity ${show ? "opacity-100" : "opacity-0"}`}>
      <Check size={12} /> Saved
    </span>
  );
}

function subscribeTheme(cb: () => void) {
  window.addEventListener("fixes:theme", cb); // fired by every theme control (see theme-toggle)
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("fixes:theme", cb);
    window.removeEventListener("storage", cb);
  };
}

const THEMES: { value: ThemePref; label: string; Icon: typeof Sun }[] = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
];

/** Theme cards, the widget defaults and shortcuts. Every change saves straight away. */
export function PreferencesForm({ initial }: { initial: Prefs }) {
  const [prefs, setPrefs] = useState(initial);
  // The dashboard's theme lives in this browser (null until mounted). Follows the sidebar toggle too.
  const theme = useSyncExternalStore<ThemePref | null>(subscribeTheme, readTheme, () => null);
  const [, start] = useTransition();
  const [saved, flash] = useSaved();

  const update = (patch: Partial<Prefs>) => {
    setPrefs((p) => ({ ...p, ...patch }));
    start(async () => {
      setPrefs(await savePrefs(patch));
      flash();
    });
  };
  const pickTheme = (t: ThemePref) => {
    setThemePreference(t);
    update({ theme: t });
  };

  return (
    <div className="space-y-5">
      <SettingsCard title="Appearance" description="Applies to the dashboard and to the Fixes toolbar on your sites.">
        <div className="grid grid-cols-3 gap-3 px-5 py-4">
          {THEMES.map(({ value, label, Icon }) => {
            const on = theme === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => pickTheme(value)}
                aria-pressed={on}
                className={`group overflow-hidden rounded-lg border text-left transition-colors ${on ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-foreground/30"}`}
              >
                <ThemePreview kind={value} />
                <span className="flex items-center gap-2 px-3 py-2 text-[13px] font-medium">
                  <Icon size={14} className="text-muted-foreground" />
                  {label}
                  {on && <Check size={14} className="ml-auto text-primary" />}
                </span>
              </button>
            );
          })}
        </div>
      </SettingsCard>

      <SettingsCard
        title="Toolbar on your sites"
        description={
          <span className="flex items-center justify-between gap-3">
            <span>Defaults for the Fixes toolbar on every site you open. Synced to your account.</span>
            <SavedBadge show={saved} />
          </span>
        }
      >
        <SettingRow label="Show comments on the page" description="Pins appear where each comment was left. Press H to hide them for now." htmlFor="pref-pins">
          <Switch id="pref-pins" label="Show comments on the page" checked={prefs.showPins} onChange={(v) => update({ showPins: v })} />
        </SettingRow>
        <SettingRow label="Show resolved comments" description="Keep pins for resolved threads visible, dimmed." htmlFor="pref-resolved">
          <Switch id="pref-resolved" label="Show resolved comments" checked={prefs.showResolved} onChange={(v) => update({ showResolved: v })} />
        </SettingRow>
        <SettingRow label="Comment list opens on" description="Which threads the Comments panel shows first.">
          <Segmented<InboxFilterPref>
            label="Comment list opens on"
            value={prefs.inboxFilter}
            onChange={(v) => update({ inboxFilter: v })}
            options={[
              { value: "open", label: "Open" },
              { value: "resolved", label: "Resolved" },
              { value: "all", label: "All" },
            ]}
          />
        </SettingRow>
      </SettingsCard>

      <SettingsCard title="Keyboard shortcuts" description="Single keys work anywhere on the page except while you're typing.">
        <SettingRow label="Enable shortcuts" description="Esc and Ctrl + . (hide the toolbar) always work." htmlFor="pref-keys">
          <Switch id="pref-keys" label="Enable keyboard shortcuts" checked={prefs.shortcuts} onChange={(v) => update({ shortcuts: v })} />
        </SettingRow>
        <ul className={`grid grid-cols-1 gap-x-8 gap-y-2 px-5 py-4 text-[13px] sm:grid-cols-2 ${prefs.shortcuts ? "" : "opacity-50"}`}>
          {[
            ["C", "Leave a comment"],
            ["E", "Quick edit text"],
            ["I", "Open comments"],
            ["W", "Window size"],
            ["X", "Inspect CSS"],
            ["H", "Show or hide pins"],
            ["Esc", "Close or go back"],
            ["Ctrl .", "Hide the toolbar"],
          ].map(([k, d]) => (
            <li key={k} className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">{d}</span>
              <span className="flex gap-1">
                {k.split(" ").map((c) => (
                  <kbd key={c} className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-muted px-1.5 font-mono text-[11px] text-muted-foreground">
                    {c}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </SettingsCard>
    </div>
  );
}

function ThemePreview({ kind }: { kind: ThemePref }) {
  const pane = (dark: boolean) => (
    <div className={`flex h-full flex-1 gap-1.5 p-2 ${dark ? "bg-neutral-900" : "bg-neutral-100"}`}>
      <div className={`w-1/4 rounded-sm ${dark ? "bg-neutral-800" : "bg-white"}`} />
      <div className="flex flex-1 flex-col gap-1.5">
        <div className={`h-2 w-3/4 rounded-full ${dark ? "bg-neutral-700" : "bg-neutral-300"}`} />
        <div className={`h-2 w-1/2 rounded-full ${dark ? "bg-neutral-700" : "bg-neutral-300"}`} />
        <div className={`mt-auto h-3 w-1/3 self-center rounded-full ${dark ? "bg-neutral-600" : "bg-neutral-800"}`} />
      </div>
    </div>
  );
  return (
    <div className="flex h-20 border-b border-border">
      {kind === "system" ? (
        <>
          {pane(false)}
          {pane(true)}
        </>
      ) : (
        pane(kind === "dark")
      )}
    </div>
  );
}

export function JobRoleSelect({ value, roles }: { value: string | null; roles: readonly string[] }) {
  const [role, setRole] = useState(value ?? "");
  const [, start] = useTransition();
  const [saved, flash] = useSaved();
  return (
    <span className="flex items-center gap-3">
      <SavedBadge show={saved} />
      <select
        id="job-role"
        value={role}
        onChange={(e) => {
          setRole(e.target.value);
          start(async () => {
            await saveJobRole(e.target.value);
            flash();
          });
        }}
        className={`${input} h-8 w-44 text-[13px]`}
      >
        <option value="">Not set</option>
        {roles.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
    </span>
  );
}

export function EmailSettings({ changelog, tips }: { changelog: boolean; tips: boolean }) {
  const [v, setV] = useState({ changelog, tips });
  const [, start] = useTransition();
  const [saved, flash] = useSaved();
  const set = (patch: Partial<typeof v>) => {
    const next = { ...v, ...patch };
    setV(next);
    start(async () => {
      await saveEmailSettings(next);
      flash();
    });
  };
  return (
    <SettingsCard
      title="Email"
      description={
        <span className="flex items-center justify-between gap-3">
          <span>What Fixes sends to your inbox.</span>
          <SavedBadge show={saved} />
        </span>
      }
    >
      <SettingRow label="Invitations" description="When someone invites you to a project. Always on, so you never miss access.">
        <Switch label="Invitation emails" checked disabled onChange={() => {}} />
      </SettingRow>
      <SettingRow label="Product updates" description="New features and improvements, about once a month." htmlFor="email-changelog">
        <Switch id="email-changelog" label="Product update emails" checked={v.changelog} onChange={(c) => set({ changelog: c })} />
      </SettingRow>
      <SettingRow label="Tips" description="Short tips for getting more out of Fixes." htmlFor="email-tips">
        <Switch id="email-tips" label="Tips emails" checked={v.tips} onChange={(c) => set({ tips: c })} />
      </SettingRow>
    </SettingsCard>
  );
}

export function WorkspaceForm({
  name,
  slug,
  companySize,
  sizes,
  canEdit,
}: {
  name: string;
  slug: string;
  companySize: string | null;
  sizes: readonly string[];
  canEdit: boolean;
}) {
  const [state, action, pending] = useActionState<WorkspaceSettingsState, FormData>(updateWorkspace, undefined);
  return (
    <form action={action}>
      <SettingsCard
        title="Workspace"
        description={canEdit ? "Shown to everyone in the workspace." : "Only workspace owners can change these."}
        footer={
          canEdit && (
            <div className="flex items-center justify-end gap-3">
              {state?.error && <span className="text-[13px] text-destructive">{state.error}</span>}
              {state?.ok && <span className="text-[13px] text-emerald-500">✓ Saved</span>}
              <button disabled={pending} className={button.primary}>
                {pending ? "Saving…" : "Save"}
              </button>
            </div>
          )
        }
      >
        <div className="space-y-4 px-5 py-4">
          <label className="block">
            <span className="text-[13px] font-medium">Name</span>
            <input name="name" defaultValue={name} required maxLength={80} disabled={!canEdit} className={`${input} mt-1.5 disabled:opacity-70`} />
            {state?.fieldErrors?.name && <span className="mt-1 block text-xs text-destructive">{state.fieldErrors.name}</span>}
          </label>
          <label className="block">
            <span className="text-[13px] font-medium">URL</span>
            <span className={`mt-1.5 flex h-9 items-center overflow-hidden rounded-md border border-input text-sm shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30 ${canEdit ? "" : "opacity-70"}`}>
              <span className="border-r border-input bg-muted/60 px-3 leading-9 text-muted-foreground">fixes/</span>
              <input name="slug" defaultValue={slug} required maxLength={40} disabled={!canEdit} className="h-full min-w-0 flex-1 bg-transparent px-3 outline-none" />
            </span>
            {state?.fieldErrors?.slug && <span className="mt-1 block text-xs text-destructive">{state.fieldErrors.slug}</span>}
          </label>
          <label className="block">
            <span className="text-[13px] font-medium">Company size</span>
            <select name="companySize" defaultValue={companySize ?? ""} disabled={!canEdit} className={`${input} mt-1.5 disabled:opacity-70`}>
              <option value="">Not set</option>
              {sizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
      </SettingsCard>
    </form>
  );
}
