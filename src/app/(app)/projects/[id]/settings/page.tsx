import Link from "next/link";
import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { ResendInvite } from "@/components/resend-invite";
import { allowBlockedOrigin, deleteProject, removeMember, revokeInvite, setMemberRole } from "@/app/actions";
import { getAccess } from "@/lib/auth";
import { TYPE_META, isProjectType, supportsWidget } from "@/lib/project-types";
import { ago, expiresIn, hue } from "@/lib/ui";
import { Swatch } from "@/components/sidebar-nav";
import { ChevronRightIcon, ExternalLinkIcon, TrashIcon } from "@/components/icons";
import { Avatar, PanelHeader, button } from "@/components/feedback";
import { CopyButton, InviteForm, ProjectSettingsForm } from "@/components/settings-forms";
import { Bookmarklet, CheckAgainButton, InstallTabs } from "@/components/install-tabs";
import { ProjectSettingsNav, type ProjectSection } from "@/components/project-settings-nav";
import { getAppUrl } from "@/lib/app-url";

function Card({
  id,
  title,
  description,
  aside,
  children,
}: {
  id?: string;
  title: string;
  description?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-6 rounded-lg border border-border bg-card">
      <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
        </div>
        {aside}
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

/** A numbered install step on a thin rail; `done` turns its number into a green tick. */
function Step({ n, title, done, last, children }: { n: number; title: string; done?: boolean; last?: boolean; children?: React.ReactNode }) {
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!last && <span aria-hidden className="absolute top-8 bottom-1 left-[13px] w-px bg-border" />}
      <span
        className={`relative z-[1] flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
          done ? "bg-emerald-500 text-white" : "border border-border bg-background text-muted-foreground"
        }`}
      >
        {done ? "✓" : n}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <h3 className="text-[13px] font-medium">{title}</h3>
        {children && <div className="mt-2.5">{children}</div>}
      </div>
    </li>
  );
}

function RoleBadge({ role }: { role: string }) {
  return (
    <span
      className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium ${
        role === "owner" ? "bg-foreground/[0.07] text-foreground" : "text-muted-foreground"
      }`}
    >
      {role === "owner" ? "Owner" : "Member"}
    </span>
  );
}

const hidden = (name: string, value: string) => <input type="hidden" name={name} value={value} />;

const STATUS = {
  live: { dot: "bg-emerald-500", text: "Installed", pill: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  blocked: { dot: "bg-amber-500", text: "Blocked origin", pill: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  waiting: { dot: "border border-current", text: "Not installed", pill: "border-border text-muted-foreground" },
} as const;

export default async function ProjectSettings({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, role, user } = await getAccess(id);
  const isOwner = role === "owner";

  const db = await getDb();
  const members = await db
    .select({
      userId: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      avatarUrl: schema.users.avatarUrl,
      role: schema.projectMembers.role,
      joined: schema.projectMembers.createdAt,
    })
    .from(schema.projectMembers)
    .innerJoin(schema.users, eq(schema.users.id, schema.projectMembers.userId))
    .where(eq(schema.projectMembers.projectId, id))
    .orderBy(asc(schema.projectMembers.createdAt));
  const ownerCount = members.filter((m) => m.role === "owner").length;

  const pending = isOwner
    ? await db
        .select()
        .from(schema.invites)
        .where(and(eq(schema.invites.projectId, id), isNull(schema.invites.acceptedAt), gt(schema.invites.expiresAt, new Date())))
        .orderBy(asc(schema.invites.createdAt))
    : [];

  const app = await getAppUrl();
  const widgetSrc = `${app.url}/widget.js`;
  // Install health: blocked is only "current" if it happened after the last successful check-in.
  const blockedIsLatest =
    !!project.widgetBlockedAt && (!project.widgetSeenAt || project.widgetBlockedAt > project.widgetSeenAt);
  const status: keyof typeof STATUS = blockedIsLatest ? "blocked" : project.widgetSeenAt ? "live" : "waiting";
  const widget = supportsWidget(project.type);
  const pill = STATUS[status];

  const sections: ProjectSection[] = [
    { id: "install", label: "Install", tone: widget ? (status === "live" ? "ok" : status === "blocked" ? "warn" : "idle") : undefined },
    { id: "general", label: "General" },
    { id: "members", label: "Members", hint: String(members.length) },
    ...(isOwner ? [{ id: "danger", label: "Danger zone" } as const] : []),
  ];

  return (
    <>
      <PanelHeader>
        <Swatch name={project.name} hue={hue(project.id)} icon={project.icon} color={project.color} size={16} />
        <Link href={`/projects/${id}`} className="truncate text-[13px] text-muted-foreground hover:text-foreground">
          {project.name}
        </Link>
        <ChevronRightIcon size={13} className="shrink-0 text-muted-foreground" />
        <h1 className="text-[13px] font-medium">Settings</h1>
      </PanelHeader>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <ProjectSettingsNav sections={sections} />
        <div className="min-h-0 flex-1 overflow-y-auto scroll-smooth">
          <div className="mx-auto max-w-2xl space-y-5 px-6 py-10">
            {/* The project at a glance */}
            <div className="mb-8 flex items-center gap-4">
              <Swatch name={project.name} hue={hue(project.id)} icon={project.icon} color={project.color} size={44} />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-xl font-semibold tracking-tight">{project.name}</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex h-6 items-center gap-1 rounded-full border border-border px-2.5">
                    IDs <span className="font-mono text-foreground">{project.prefix}-1</span>
                  </span>
                  <span className="inline-flex h-6 items-center rounded-full border border-border px-2.5">
                    You&apos;re {isOwner ? "an owner" : "a member"}
                  </span>
                  {widget && (
                    <a href="#install" className={`inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 font-medium ${pill.pill}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${pill.dot}`} />
                      {pill.text}
                    </a>
                  )}
                </div>
              </div>
            </div>

            {widget ? (
              <Card
                id="install"
                title="Install the widget"
                description="Add one script to your site. Anyone with access can then pin comments right on the page."
                aside={<CheckAgainButton />}
              >
                {status === "blocked" && (
                  <div className="mb-6 flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[13px]">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        Refused on <span className="font-mono">{project.widgetBlockedOrigin}</span>
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        The widget loaded there {ago(project.widgetBlockedAt!)}, but that site isn&apos;t in{" "}
                        <a href="#general" className="underline underline-offset-4">
                          Allowed origins
                        </a>
                        , so it stays hidden.
                      </p>
                      {isOwner && (
                        <form action={allowBlockedOrigin} className="mt-2.5">
                          {hidden("projectId", id)}
                          <button className={`${button.primary} h-7`}>
                            Allow <span className="font-mono">{project.widgetBlockedOrigin}</span>
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                )}
                {status === "live" && (
                  <div className="mb-6 flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-[13px]">
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/60 motion-reduce:hidden" />
                      <span className="relative h-2 w-2 rounded-full bg-emerald-500" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">Installed and working</p>
                      <p className="mt-0.5 truncate text-muted-foreground">
                        Last seen {ago(project.widgetSeenAt!)} on{" "}
                        <a href={project.widgetSeenUrl ?? "#"} target="_blank" className="font-mono text-foreground underline-offset-4 hover:underline">
                          {project.widgetSeenUrl}
                        </a>
                      </p>
                    </div>
                  </div>
                )}

                {!app.reachable && (
                  <div className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[13px]">
                    <p className="font-medium">This snippet only works on this computer</p>
                    <p className="mt-1 text-muted-foreground">
                      It points at <span className="font-mono text-foreground">{app.url}</span>, which live websites can&apos;t reach.
                      Deploy Fixes to a public HTTPS address and set <code className="font-mono text-xs text-foreground">APP_URL</code> to
                      it; the snippet updates automatically. Until then, use the demo site or the bookmarklet below.
                    </p>
                  </div>
                )}

                <ol>
                  <Step n={1} title="Add the snippet to your site" done={status !== "waiting"}>
                    <InstallTabs src={widgetSrc} publicKey={project.publicKey} />
                  </Step>
                  <Step n={2} title="Open any page on your site" done={status === "live"} last>
                    <p className="text-[13px] text-muted-foreground">
                      {status === "live"
                        ? "The widget checked in, so you're all set. Press C on any page to leave a comment."
                        : status === "blocked"
                          ? "It reached Fixes, but from a site that isn't allowed yet. Allow it above, then reload the page."
                          : "This turns green as soon as the widget loads. Reload your site, then press Check again."}
                    </p>
                  </Step>
                </ol>

                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-border p-4">
                    <h3 className="text-[13px] font-medium">Try it without installing</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Drag to your bookmarks bar, then click it on any allowed page. Some sites block outside scripts.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Bookmarklet src={widgetSrc} publicKey={project.publicKey} />
                      {project.id === "demo" && (
                        <a href="/demo.html" target="_blank" className={button.outline}>
                          <ExternalLinkIcon size={14} /> Demo site
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="rounded-lg border border-border p-4">
                    <h3 className="text-[13px] font-medium">Public key</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Safe to expose. Limit where it works with{" "}
                      <a href="#general" className="underline underline-offset-4">
                        Allowed origins
                      </a>
                      .
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <code className="flex h-7 min-w-0 flex-1 items-center truncate rounded-md border border-border bg-muted/50 px-2.5 font-mono text-xs">
                        {project.publicKey}
                      </code>
                      <CopyButton text={project.publicKey} />
                    </div>
                  </div>
                </div>
              </Card>
            ) : (
              <Card id="install" title={`${isProjectType(project.type) ? TYPE_META[project.type].label : "This"} projects`}>
                <p className="text-[13px] text-muted-foreground">
                  The script-tag widget only runs on web pages, so there&apos;s nothing to install for this project type. Reviewing{" "}
                  {project.type === "mobile" ? "mobile app builds" : project.type === "pdf" ? "uploaded PDFs" : "uploaded images"} isn&apos;t
                  built yet. Change the type to Website or Web app under{" "}
                  <a href="#general" className="underline underline-offset-4">
                    General
                  </a>{" "}
                  to get an install snippet.
                </p>
              </Card>
            )}

            <Card id="general" title="General" description={isOwner ? "Name, type, look and where the widget may run." : "Only owners can change these."}>
              <ProjectSettingsForm project={project} canEdit={isOwner} />
            </Card>

            <Card
              id="members"
              title="Members"
              description={`${members.length} ${members.length === 1 ? "person has" : "people have"} access to this project's dashboard. Reviewers on your site don't need an account.`}
            >
              {isOwner && (
                <div className="mb-4 rounded-lg border border-border bg-muted/30 p-3">
                  <InviteForm projectId={id} />
                </div>
              )}

              <ul className="-mx-2">
                {members.map((m) => {
                  const isSelf = m.userId === user.id;
                  const lastOwner = m.role === "owner" && ownerCount <= 1;
                  return (
                    <li key={m.userId} className="group flex items-center gap-3 rounded-md px-2 py-2 hover:bg-accent/40">
                      <Avatar name={m.name} src={m.avatarUrl} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium">
                          <span className="truncate">{m.name}</span>
                          {isSelf && (
                            <span className="shrink-0 rounded-full bg-foreground/[0.07] px-1.5 text-[10.5px] font-medium text-muted-foreground">You</span>
                          )}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {m.email} · joined {ago(m.joined)}
                        </div>
                      </div>
                      {isOwner && !lastOwner ? (
                        <form action={setMemberRole}>
                          {hidden("projectId", id)}
                          {hidden("userId", m.userId)}
                          {hidden("role", m.role === "owner" ? "member" : "owner")}
                          <button className={`${button.ghost} h-7 gap-1`} title={m.role === "owner" ? "Change to member" : "Make owner"}>
                            {m.role === "owner" ? "Owner" : "Member"}
                            <span className="text-xs text-muted-foreground">⇄</span>
                          </button>
                        </form>
                      ) : (
                        <span title={lastOwner ? "Every project needs an owner" : undefined}>
                          <RoleBadge role={m.role} />
                        </span>
                      )}
                      {(isOwner || isSelf) && !lastOwner && (
                        <form action={removeMember} className="opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                          {hidden("projectId", id)}
                          {hidden("userId", m.userId)}
                          <button className={`${button.danger} h-7`} title={isSelf ? "Leave project" : `Remove ${m.name}`}>
                            {isSelf ? "Leave" : "Remove"}
                          </button>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>

              {pending.length > 0 && (
                <>
                  <h3 className="mt-5 mb-1.5 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    Pending invites
                    <span className="rounded-full bg-foreground/[0.07] px-1.5 text-[10.5px]">{pending.length}</span>
                  </h3>
                  <ul className="-mx-2">
                    {pending.map((inv) => (
                      <li key={inv.id} className="group flex items-center gap-3 rounded-md px-2 py-2 hover:bg-accent/40">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-dashed border-border text-[11px] text-muted-foreground">
                          @
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-medium">{inv.email}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {inv.role === "owner" ? "Owner" : "Member"} · invited {ago(inv.createdAt)} · {expiresIn(inv.expiresAt)}
                          </div>
                        </div>
                        <span className="inline-flex h-6 shrink-0 items-center rounded-full border border-dashed border-border px-2.5 text-xs text-muted-foreground">
                          Pending
                        </span>
                        {isOwner && <ResendInvite projectId={id} inviteId={inv.id} email={inv.email} />}
                        <form action={revokeInvite} className="opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                          {hidden("projectId", id)}
                          {hidden("inviteId", inv.id)}
                          <button className={`${button.danger} h-7`}>Revoke</button>
                        </form>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-muted-foreground">Lost a link? Resend sends a new one; the old link stops working.</p>
                </>
              )}
            </Card>

            {isOwner && (
              <section id="danger" className="scroll-mt-6 rounded-lg border border-destructive/30">
                <div className="border-b border-destructive/20 px-5 py-4">
                  <h2 className="text-sm font-semibold text-destructive">Danger zone</h2>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <h3 className="text-[13px] font-medium">Delete this project</h3>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                      Removes {project.name} and all of its feedback for everyone. This can&apos;t be undone.
                    </p>
                  </div>
                  <form action={deleteProject}>
                    {hidden("projectId", id)}
                    <button className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-destructive/30 bg-destructive/10 px-3 text-[13px] font-medium text-destructive hover:bg-destructive/20">
                      <TrashIcon size={14} /> Delete project
                    </button>
                  </form>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
