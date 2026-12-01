import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { and, asc, eq, isNull, or, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Role, User, Workspace } from "@/db/schema";

export { COMPANY_SIZES, JOB_ROLES, SLUG_RE, slugify } from "@/lib/onboarding";

/** Cookie holding the workspace the person last switched to. */
export const WORKSPACE_COOKIE = "fixes_ws";

/** Every workspace the user belongs to, oldest membership first. Cached per request. */
export const listWorkspaces = cache(async (userId: string): Promise<(Workspace & { role: Role })[]> => {
  const db = await getDb();
  const rows = await db
    .select({ workspace: schema.workspaces, role: schema.workspaceMembers.role })
    .from(schema.workspaceMembers)
    .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.workspaceMembers.workspaceId))
    .where(eq(schema.workspaceMembers.userId, userId))
    .orderBy(asc(schema.workspaceMembers.createdAt));
  return rows.map((r) => ({ ...r.workspace, role: r.role }));
});

/**
 * The workspace the user works in: the one they switched to (if they still belong to it),
 * else the first one they own, else the first one they joined. Cached per request.
 */
export const currentWorkspace = cache(async (userId: string): Promise<(Workspace & { role: Role }) | null> => {
  const rows = await listWorkspaces(userId);
  const chosen = (await cookies()).get(WORKSPACE_COOKIE)?.value;
  return rows.find((w) => w.id === chosen) ?? rows.find((w) => w.role === "owner") ?? rows[0] ?? null;
});

/**
 * Limits a projects query to one workspace. Projects from before workspaces existed (no workspace yet)
 * show up everywhere so nothing goes missing. No workspace → no limit.
 */
export function inWorkspace(workspaceId: string | undefined | null): SQL | undefined {
  if (!workspaceId) return undefined;
  return or(eq(schema.projects.workspaceId, workspaceId), isNull(schema.projects.workspaceId));
}

/**
 * Where a signed-in user who hasn't finished onboarding should go, or null when they're done.
 * No workspace yet → create one. Otherwise → the welcome steps.
 */
export async function onboardingPath(user: User): Promise<string | null> {
  if (user.onboardedAt) return null;
  return (await currentWorkspace(user.id)) ? "/onboarding/welcome" : "/onboarding";
}

/**
 * Add someone to a project, and to the project's workspace (as a member) if they aren't in it yet.
 * Use this instead of inserting into project_members directly.
 */
export async function addProjectMember(opts: { projectId: string; userId: string; role: Role }) {
  const db = await getDb();
  await db.insert(schema.projectMembers).values(opts).onConflictDoNothing();
  const [p] = await db.select({ workspaceId: schema.projects.workspaceId }).from(schema.projects).where(eq(schema.projects.id, opts.projectId));
  if (p?.workspaceId)
    await db.insert(schema.workspaceMembers).values({ workspaceId: p.workspaceId, userId: opts.userId, role: "member" }).onConflictDoNothing();
}

/** Projects the user owns that predate workspaces move into their new workspace. */
export async function adoptOrphanProjects(workspaceId: string, userId: string) {
  const db = await getDb();
  const owned = await db
    .select({ id: schema.projects.id })
    .from(schema.projectMembers)
    .innerJoin(schema.projects, eq(schema.projects.id, schema.projectMembers.projectId))
    .where(and(eq(schema.projectMembers.userId, userId), eq(schema.projectMembers.role, "owner"), isNull(schema.projects.workspaceId)));
  for (const { id } of owned) await db.update(schema.projects).set({ workspaceId }).where(eq(schema.projects.id, id));
}
