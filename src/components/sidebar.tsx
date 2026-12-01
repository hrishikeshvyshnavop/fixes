import Link from "next/link";
import { and, asc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { User } from "@/db/schema";
import { hue } from "@/lib/ui";
import { Avatar } from "./feedback";
import { ThemeToggle } from "@/app/theme-toggle";
import { InstallWidgetLink, NewProjectButton, SidebarNav } from "./sidebar-nav";
import { ownedProjects, pendingInvitesFor } from "@/lib/queries";
import { emailVerified } from "@/lib/auth";
import { currentWorkspace, inWorkspace, listWorkspaces } from "@/lib/workspaces";
import { WorkspaceSwitcher } from "./workspace-switcher";
import { AccountMenu } from "./account-menu";
import { Notifications } from "./notifications";

async function loadProjects(userId: string, workspaceId: string | undefined) {
  const db = await getDb();
  const { projects, comments, projectMembers } = schema;
  return db
    .select({
      id: projects.id,
      name: projects.name,
      icon: projects.icon,
      color: projects.color,
      type: projects.type,
      open: sql<number>`count(${comments.id}) filter (where ${comments.status} = 'open')`.mapWith(Number),
    })
    .from(projects)
    .innerJoin(projectMembers, eq(projectMembers.projectId, projects.id))
    .leftJoin(comments, eq(comments.projectId, projects.id))
    .where(and(eq(projectMembers.userId, userId), inWorkspace(workspaceId)))
    .groupBy(projects.id)
    .orderBy(asc(projects.createdAt));
}

function Logo() {
  return (
    <span className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-[11px_11px_11px_3px] bg-primary text-[11px] font-bold text-primary-foreground">
      F
    </span>
  );
}

export async function Sidebar({ user }: { user: User }) {
  const [workspace, workspaces] = await Promise.all([currentWorkspace(user.id), listWorkspaces(user.id)]);
  const [rows, invitable, pending, verified] = await Promise.all([
    loadProjects(user.id, workspace?.id),
    ownedProjects(user.id),
    pendingInvitesFor(user.email),
    emailVerified(),
  ]);
  const ws = (w: { id: string; name: string; slug: string; role: "owner" | "member" }) => ({ id: w.id, name: w.name, slug: w.slug, role: w.role });
  const invites = pending.map((i) => ({
    id: i.id,
    role: i.role,
    createdAt: i.createdAt.toISOString(),
    inviter: i.inviter,
    project: { ...i.project, hue: hue(i.project.id) },
  }));
  const projects = rows.map((p) => ({ ...p, hue: hue(p.id) }));
  const totalOpen = rows.reduce((n, p) => n + p.open, 0);

  return (
    <aside className="hidden w-[248px] shrink-0 flex-col md:flex">
      <div className="flex h-14 items-center justify-between gap-2 px-4">
        <WorkspaceSwitcher current={workspace ? ws(workspace) : null} workspaces={workspaces.map(ws)} />
        <div className="flex shrink-0 items-center gap-1.5">
          <Notifications invites={invites} verified={verified} email={user.email} />
          <NewProjectButton />
        </div>
      </div>

      <SidebarNav projects={projects} totalOpen={totalOpen} invitable={invitable} />

      <div className="space-y-2 border-t border-sidebar-border px-3 pt-3 pb-3">
        <InstallWidgetLink projectIds={projects.map((p) => p.id)} />
        <AccountMenu name={user.name} email={user.email} avatar={<Avatar name={user.name} src={user.avatarUrl} size={24} />} />
      </div>
    </aside>
  );
}

/** Compact top bar for narrow screens, where the sidebar is hidden. */
export function MobileBar() {
  return (
    <div className="flex h-12 items-center justify-between gap-3 border-b border-sidebar-border px-4 md:hidden">
      <Link href="/" className="flex items-center gap-2 text-sm font-semibold">
        <Logo />
        Fixes
      </Link>
      <div className="flex items-center gap-3 text-[13px] font-medium text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Inbox
        </Link>
        <Link href="/projects" className="hover:text-foreground">
          Projects
        </Link>
        <ThemeToggle />
      </div>
    </div>
  );
}
