"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Check, Code2, Keyboard, Monitor, Moon, Sun, UserPlus } from "lucide-react";
import { checkSlug, createFirstProject, createWorkspace, finishOnboarding, saveEmailPrefs, type SiteState, type WorkspaceState } from "@/app/onboarding-actions";
import { createInvites, type InviteBatchState } from "@/app/actions";
import { readTheme, setThemePreference, subscribeTheme, type Theme } from "@/app/theme-toggle";
import { COMPANY_SIZES, JOB_ROLES, ONBOARDING_STEPS, slugify, type StepId } from "@/lib/onboarding";
import { Logo } from "./auth-form";
import { CopyButton } from "./settings-forms";
import { input } from "./styles";

// ---------- shared pieces ----------

const primary =
  "inline-flex h-11 w-full max-w-[360px] items-center justify-center gap-2 rounded-lg bg-primary px-4 text-[14px] font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50";
const quiet = "text-[14px] text-muted-foreground transition-colors hover:text-foreground";
const card = "w-full rounded-xl border border-border bg-card shadow-sm";
const label = "mb-1.5 block text-[13px] font-medium";
const field = `${input} h-10 rounded-lg`;

function Heading({ title, sub }: { title: string; sub?: React.ReactNode }) {
  return (
    <div className="text-center">
      <h1 className="text-[24px] font-medium tracking-tight">{title}</h1>
      {sub && <p className="mx-auto mt-2 max-w-[520px] text-[14px] leading-relaxed text-muted-foreground">{sub}</p>}
    </div>
  );
}

function Kbd({ children, big = false }: { children: React.ReactNode; big?: boolean }) {
  return big ? (
    <span className="inline-flex h-16 min-w-16 items-center justify-center rounded-xl border border-border bg-background px-4 text-[28px] font-medium shadow-[0_3px_0_var(--border)]">
      {children}
    </span>
  ) : (
    <kbd className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-muted px-1 font-mono text-[11px] text-foreground">
      {children}
    </kbd>
  );
}

function Toggle({ on, onChange, label: aria }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={aria}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-10 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${on ? "bg-primary" : "bg-input"}`}
    >
      <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-background shadow-sm transition-transform ${on ? "translate-x-4" : ""}`} />
    </button>
  );
}

// ---------- create workspace ----------

export function WorkspaceForm({ host }: { host: string }) {
  const [state, action, pending] = useActionState<WorkspaceState, FormData>(createWorkspace, undefined);
  const [name, setName] = useState(state?.fields?.name ?? "");
  const [slug, setSlug] = useState(state?.fields?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(!!state?.fields?.slug);
  // Result of the last availability check, and which URL it was for.
  const [checked, setChecked] = useState<{ slug: string; ok: boolean; message?: string } | null>(null);
  const [touched, setTouched] = useState(false);
  const shownSlug = slugEdited ? slug : slugify(name);
  const slugCheck = checked?.slug === shownSlug ? checked : null;

  // Check the URL is free a moment after typing stops.
  useEffect(() => {
    if (!shownSlug) return;
    let live = true;
    const t = setTimeout(() => checkSlug(shownSlug).then((r) => live && setChecked({ slug: shownSlug, ...r })), 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [shownSlug]);

  const nameError = state?.fieldErrors?.name ?? (touched && !name.trim() ? "Required" : undefined);
  const slugError = state?.fieldErrors?.slug ?? (slugCheck && !slugCheck.ok ? slugCheck.message : undefined);

  return (
    <div className="ob-in w-full max-w-[520px]">
      <Heading title="Create a new workspace" sub="Workspaces are shared spaces where your team collects feedback on your sites and works through it together." />
      <form action={action} className="mt-8" onSubmit={() => setTouched(true)}>
        <div className={`${card} space-y-5 p-6`}>
          <div>
            <label htmlFor="ws-name" className={label}>
              Workspace name
            </label>
            <input
              id="ws-name"
              name="name"
              autoFocus
              autoComplete="organization"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouched(true)}
              aria-invalid={!!nameError}
              className={`${field} ${nameError ? "border-destructive" : ""}`}
            />
            {nameError && <p className="mt-1.5 text-[12px] text-destructive">{nameError}</p>}
          </div>

          <div>
            <label htmlFor="ws-slug" className={label}>
              Workspace URL
            </label>
            <div
              className={`flex h-10 items-center rounded-lg border bg-transparent px-3 text-sm shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30 ${slugError ? "border-destructive" : "border-input"}`}
            >
              <span className="shrink-0 text-muted-foreground">{host}/</span>
              <input
                id="ws-slug"
                name="slug"
                value={shownSlug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                }}
                spellCheck={false}
                aria-invalid={!!slugError}
                className="h-full min-w-0 flex-1 bg-transparent font-medium outline-none"
              />
              {slugCheck?.ok && <Check size={15} className="shrink-0 text-emerald-500" aria-label="Available" />}
            </div>
            {slugError && <p className="mt-1.5 text-[12px] text-destructive">{slugError}</p>}
          </div>

          <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="ws-size" className={label}>
                How large is your company?
              </label>
              <select id="ws-size" name="companySize" defaultValue={state?.fields?.companySize ?? ""} className={`${field} pr-8`}>
                <option value="">Choose…</option>
                {COMPANY_SIZES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ws-role" className={label}>
                What is your role?
              </label>
              <select id="ws-role" name="jobRole" defaultValue={state?.fields?.jobRole ?? ""} className={`${field} pr-8`}>
                <option value="">Choose…</option>
                {JOB_ROLES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {state?.error && (
          <p role="alert" className="mt-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
            {state.error}
          </p>
        )}
        <div className="mt-6 flex justify-center">
          <button disabled={pending} className={primary}>
            {pending ? "Creating workspace…" : "Create workspace"}
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------- welcome steps ----------

type Project = { id: string; name: string; publicKey: string };

export function OnboardingStep({
  step,
  workspaceName,
  widgetSrc,
  project: initialProject,
  prefs,
}: {
  step: StepId;
  workspaceName: string;
  widgetSrc: string;
  project: Project | null;
  prefs: { changelog: boolean; tips: boolean };
}) {
  const router = useRouter();
  const index = ONBOARDING_STEPS.indexOf(step);
  const go = (to: StepId) => router.push(`/onboarding/${to}`);
  const next = () => go(ONBOARDING_STEPS[Math.min(index + 1, ONBOARDING_STEPS.length - 1)]);
  const [project, setProject] = useState(initialProject);

  // Prefetch the next step so moving forward is instant.
  useEffect(() => {
    if (index < ONBOARDING_STEPS.length - 1) router.prefetch(`/onboarding/${ONBOARDING_STEPS[index + 1]}`);
  }, [index, router]);

  const body = {
    welcome: <Welcome workspaceName={workspaceName} onNext={next} />,
    theme: <ThemeStep onNext={next} />,
    shortcuts: <ShortcutsStep onNext={next} />,
    install: <InstallStep project={project} widgetSrc={widgetSrc} onCreated={setProject} onNext={next} />,
    invite: <InviteStep project={project} onNext={next} />,
    updates: <UpdatesStep prefs={prefs} onNext={next} />,
    done: <DoneStep project={project} />,
  }[step];

  return (
    <>
      <div key={step} className="ob-in flex w-full flex-col items-center">
        {body}
      </div>
      <nav aria-label="Onboarding progress" className="absolute bottom-8 left-1/2 flex -translate-x-1/2 items-center gap-2.5">
        {ONBOARDING_STEPS.map((s, i) => (
          <button
            key={s}
            type="button"
            disabled={i >= index}
            onClick={() => go(s)}
            aria-label={`Step ${i + 1} of ${ONBOARDING_STEPS.length}`}
            aria-current={i === index ? "step" : undefined}
            className={`h-1.5 rounded-full transition-all duration-300 ${i === index ? "w-5 bg-foreground/70" : i < index ? "w-1.5 bg-foreground/30 hover:bg-foreground/50" : "w-1.5 bg-foreground/15"}`}
          />
        ))}
      </nav>
    </>
  );
}

function Welcome({ workspaceName, onNext }: { workspaceName: string; onNext: () => void }) {
  return (
    <>
      <Logo size={72} />
      <h1 className="mt-8 text-center text-[40px] font-semibold tracking-tight">Welcome to Fixes</h1>
      <p className="mt-3 max-w-[460px] text-center text-[15px] leading-relaxed text-muted-foreground">
        Collect feedback right on your sites. Pin comments to any element, then work through them with your team in{" "}
        <span className="font-medium text-foreground">{workspaceName}</span>.
      </p>
      <button autoFocus onClick={onNext} className={`${primary} mt-8`}>
        Get started
      </button>
    </>
  );
}

function ThemeStep({ onNext }: { onNext: () => void }) {
  const theme = useSyncExternalStore<Theme>(subscribeTheme, readTheme, () => "dark");
  const pick = (t: Theme) => setThemePreference(t);
  const options: { id: Theme; name: string; Icon: typeof Sun }[] = [
    { id: "light", name: "Light", Icon: Sun },
    { id: "dark", name: "Dark", Icon: Moon },
    { id: "system", name: "System", Icon: Monitor },
  ];
  return (
    <>
      <Heading title="Choose your style" sub="Change it any time from the bottom of the sidebar." />
      <div role="radiogroup" aria-label="Theme" className={`${card} mt-8 grid max-w-[720px] grid-cols-3 overflow-hidden p-0 shadow-none`}>
        {options.map(({ id, name, Icon }, i) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={theme === id}
            onClick={() => pick(id)}
            className={`flex flex-col items-center gap-3 px-4 py-6 transition-colors ${i ? "border-l border-border" : ""} ${theme === id ? "bg-accent" : "hover:bg-accent/50"}`}
          >
            <ThemePreview kind={id} selected={theme === id} />
            <span className="flex items-center gap-1.5 text-[14px] font-medium">
              <Icon size={14} className="text-muted-foreground" />
              {name}
            </span>
          </button>
        ))}
      </div>
      <button onClick={onNext} className={`${primary} mt-8`}>
        Continue
      </button>
    </>
  );
}

/** A tiny drawing of the app in that theme. */
function ThemePreview({ kind, selected }: { kind: Theme; selected: boolean }) {
  const pane = (dark: boolean) => (
    <div className={`flex h-full w-full ${dark ? "bg-zinc-900" : "bg-white"}`}>
      <div className={`w-1/4 space-y-1 p-1.5 ${dark ? "bg-zinc-950" : "bg-zinc-100"}`}>
        <div className="h-1.5 w-3 rounded-sm bg-indigo-400" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-1 rounded-sm ${dark ? "bg-zinc-700" : "bg-zinc-300"}`} />
        ))}
      </div>
      <div className="flex-1 space-y-1.5 p-2">
        {[80, 65, 72, 50, 60].map((w, i) => (
          <div key={i} className={`h-1 rounded-sm ${dark ? "bg-zinc-700" : "bg-zinc-200"}`} style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
  return (
    <div
      className={`flex h-[84px] w-[132px] overflow-hidden rounded-md border-2 shadow-sm transition-colors sm:h-[96px] sm:w-[150px] ${selected ? "border-indigo-400" : "border-border"}`}
    >
      {kind === "system" ? (
        <>
          <div className="w-1/2 overflow-hidden">{pane(false)}</div>
          <div className="w-1/2 overflow-hidden">{pane(true)}</div>
        </>
      ) : (
        pane(kind === "dark")
      )}
    </div>
  );
}

function ShortcutsStep({ onNext }: { onNext: () => void }) {
  const [tried, setTried] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey && !e.altKey) setTried(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (tried)
    return (
      <div className="ob-in flex flex-col items-center">
        <Heading
          title="That was easy!"
          sub={
            <>
              On your site, <Kbd>C</Kbd> drops a comment wherever you click. <Kbd>X</Kbd> inspects an element&apos;s styles, and{" "}
              <Kbd>Ctrl</Kbd>
              <Kbd>.</Kbd> hides the toolbar.
            </>
          }
        />
        <button autoFocus onClick={onNext} className={`${primary} mt-8`}>
          Continue
        </button>
      </div>
    );

  return (
    <>
      <Heading title="Comment from your keyboard" sub="Once Fixes is on your site, one key starts a comment anywhere on the page." />
      <div className={`${card} mt-8 flex max-w-[600px] flex-col items-center px-6 py-8 shadow-none`}>
        <p className="text-[14px] font-medium">Try pressing:</p>
        <div className="mt-5 flex gap-3">
          <Kbd big>C</Kbd>
        </div>
      </div>
      <button onClick={onNext} className={`${quiet} mt-8`}>
        Continue
      </button>
    </>
  );
}

function InstallStep({
  project,
  widgetSrc,
  onCreated,
  onNext,
}: {
  project: Project | null;
  widgetSrc: string;
  onCreated: (p: Project) => void;
  onNext: () => void;
}) {
  const [state, action, pending] = useActionState<SiteState, FormData>(createFirstProject, undefined);
  useEffect(() => {
    if (state?.project) onCreated(state.project);
  }, [state, onCreated]);

  if (project) {
    const tag = `<script src="${widgetSrc}" data-key="${project.publicKey}" async></script>`;
    return (
      <>
        <Heading
          title={`Add Fixes to ${project.name}`}
          sub={
            <>
              Paste this before <code className="font-mono text-[13px]">&lt;/body&gt;</code> on every page. You can find it later in the project&apos;s Settings.
            </>
          }
        />
        <div className={`${card} mt-8 max-w-[640px] p-4`}>
          <div className="flex items-start gap-3 rounded-lg bg-muted p-3">
            <code className="min-w-0 flex-1 font-mono text-[12.5px] leading-relaxed break-all">{tag}</code>
            <CopyButton text={tag} />
          </div>
          <ul className="mt-4 space-y-2.5 px-1 text-[13.5px]">
            {["The toolbar appears in the corner of your site.", "Teammates sign in with Google to comment.", "Comments show up in your Fixes inbox."].map((t) => (
              <li key={t} className="flex items-start gap-2.5">
                <Check size={15} className="mt-0.5 shrink-0 text-indigo-400" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <button autoFocus onClick={onNext} className={`${primary} mt-8`}>
          Continue
        </button>
      </>
    );
  }

  return (
    <>
      <span className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <Code2 size={22} />
      </span>
      <Heading title="Add your first site" sub="Fixes lives on your site as a small toolbar. Tell us which site you'd like feedback on." />
      <form action={action} className={`${card} mt-8 max-w-[480px] space-y-4 p-6`}>
        <div>
          <label htmlFor="site-name" className={label}>
            Name
          </label>
          <input id="site-name" name="name" required autoFocus placeholder="Marketing site" className={field} />
        </div>
        <div>
          <label htmlFor="site-url" className={label}>
            Site address <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input id="site-url" name="url" inputMode="url" placeholder="https://example.com" className={field} />
          <p className="mt-1.5 text-[12px] text-muted-foreground">Only this site can post comments. Localhost always works.</p>
        </div>
        {state?.error && <p className="text-[13px] text-destructive">{state.error}</p>}
        <button disabled={pending} className={`${primary} max-w-none`}>
          {pending ? "Adding…" : "Add site"}
        </button>
      </form>
      <button onClick={onNext} className={`${quiet} mt-8`}>
        I&apos;ll do this later
      </button>
    </>
  );
}

function InviteStep({ project, onNext }: { project: Project | null; onNext: () => void }) {
  const [state, action, pending] = useActionState<InviteBatchState, FormData>(createInvites, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const sent = state?.results?.filter((r) => r.link) ?? [];
  const failed = state?.results?.filter((r) => r.error) ?? [];
  useEffect(() => {
    if (sent.length && !failed.length) formRef.current?.reset();
  }, [state, sent.length, failed.length]);

  return (
    <>
      <Heading title="Invite co-workers to your team" sub="Fixes works best with your team. Invite a few people to review your site with you." />
      {project ? (
        <form ref={formRef} action={action} className={`${card} mt-8 max-w-[600px] p-6`}>
          <input type="hidden" name="projectId" value={project.id} />
          <label htmlFor="invite-emails" className={label}>
            Email
          </label>
          <textarea
            id="invite-emails"
            name="email"
            rows={3}
            autoFocus
            placeholder="email@example.com, email2@example.com…"
            className={`${input} h-auto resize-none rounded-lg py-2.5`}
          />
          {state?.error && <p className="mt-2 text-[13px] text-destructive">{state.error}</p>}
          {sent.length > 0 && (
            <p role="status" className="mt-2 flex items-center gap-1.5 text-[13px] text-emerald-600 dark:text-emerald-400">
              <Check size={14} />
              Invited {sent.map((r) => r.email).join(", ")} to {project.name}.
            </p>
          )}
          {failed.map((r) => (
            <p key={r.email} className="mt-1 text-[13px] text-destructive">
              {r.email}: {r.error}
            </p>
          ))}
          <div className="mt-4 flex justify-end">
            <button disabled={pending} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-[13px] font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              <UserPlus size={14} />
              {pending ? "Sending…" : "Send invites"}
            </button>
          </div>
        </form>
      ) : (
        <div className={`${card} mt-8 max-w-[520px] p-6 text-center text-[14px] text-muted-foreground shadow-none`}>
          People are invited to a site. Once you&apos;ve added one, invite them from its <span className="font-medium text-foreground">Share</span> menu.
        </div>
      )}
      <button onClick={onNext} className={`mt-8 ${sent.length ? primary : quiet}`}>
        Continue
      </button>
      {!sent.length && project && (
        <button onClick={onNext} className={`${quiet} mt-6 text-[13px] opacity-70`}>
          I&apos;ll do this later
        </button>
      )}
    </>
  );
}

function UpdatesStep({ prefs, onNext }: { prefs: { changelog: boolean; tips: boolean }; onNext: () => void }) {
  const [changelog, setChangelog] = useState(prefs.changelog);
  const [tips, setTips] = useState(prefs.tips);
  const [saving, start] = useTransition();
  const changed = changelog !== prefs.changelog || tips !== prefs.tips;
  const save = () =>
    start(async () => {
      if (changed) await saveEmailPrefs({ changelog, tips });
      onNext();
    });
  const rows = [
    { title: "Product updates", sub: "An email every couple of weeks about new features and improvements", on: changelog, set: setChangelog },
    { title: "Tips and onboarding emails", sub: "Occasional messages to help you get the most out of Fixes", on: tips, set: setTips },
  ];
  return (
    <>
      <Heading title="Subscribe to updates" sub="Fixes keeps improving. Choose what you'd like to hear about." />
      <div className={`${card} mt-8 max-w-[600px] divide-y divide-border px-6`}>
        {rows.map((r) => (
          <div key={r.title} className="flex items-center justify-between gap-6 py-5">
            <div>
              <div className="text-[14px] font-medium">{r.title}</div>
              <div className="mt-0.5 text-[13px] text-muted-foreground">{r.sub}</div>
            </div>
            <Toggle on={r.on} onChange={r.set} label={r.title} />
          </div>
        ))}
      </div>
      <button onClick={save} disabled={saving} className={`mt-8 ${changelog || tips ? primary : quiet}`}>
        {saving ? "Saving…" : "Continue"}
      </button>
    </>
  );
}

function DoneStep({ project }: { project: Project | null }) {
  const [pending, start] = useTransition();
  const cards = [
    {
      Icon: UserPlus,
      title: "Tell your team",
      body: "Invite people from a site's Share menu, or from Members in the sidebar.",
    },
    {
      Icon: Code2,
      title: "Install on your site",
      body: project ? `Paste the script tag into ${project.name} to see the toolbar.` : "Add a site, then paste one script tag to see the toolbar.",
    },
    {
      Icon: Keyboard,
      title: "Keyboard shortcuts",
      body: (
        <>
          On your site, press <Kbd>C</Kbd> to comment and <Kbd>X</Kbd> to inspect.
        </>
      ),
    },
  ];
  return (
    <>
      <Heading title="You're good to go" sub="Head into Fixes and look around. New comments from your sites land in your inbox." />
      <div className={`${card} mt-8 grid max-w-[880px] overflow-hidden shadow-none sm:grid-cols-3`}>
        {cards.map(({ Icon, title, body }, i) => (
          <div key={title} className={`p-6 ${i ? "border-t border-border sm:border-t-0 sm:border-l" : ""}`}>
            <Icon size={20} className="text-muted-foreground" />
            <div className="mt-4 text-[14px] font-medium">{title}</div>
            <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">{body}</p>
          </div>
        ))}
      </div>
      <form action={(fd) => start(() => finishOnboarding(fd))} className="mt-8 flex w-full justify-center">
        {project && <input type="hidden" name="projectId" value={project.id} />}
        <button autoFocus disabled={pending} className={primary}>
          {pending ? "Opening…" : "Open Fixes"}
        </button>
      </form>
      <p className="mt-6 text-[13px] text-muted-foreground">
        Need help?{" "}
        <Link href="/demo.html" target="_blank" className="font-medium text-foreground underline-offset-4 hover:underline">
          See how Fixes works
        </Link>
      </p>
    </>
  );
}
