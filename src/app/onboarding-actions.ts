"use server";

import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { parseOrigins } from "@/lib/origins";
import { projectPrefix } from "@/lib/ui";
import { COMPANY_SIZES, JOB_ROLES, SLUG_RE, adoptOrphanProjects, currentWorkspace, slugify } from "@/lib/workspaces";

const field = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export type WorkspaceState = { error?: string; fieldErrors?: { name?: string; slug?: string }; fields?: Record<string, string> } | undefined;

async function slugTaken(slug: string) {
  const db = await getDb();
  const [row] = await db.select({ id: schema.workspaces.id }).from(schema.workspaces).where(eq(schema.workspaces.slug, slug));
  return !!row;
}

/** Live check for the workspace URL field. */
export async function checkSlug(raw: string): Promise<{ ok: boolean; message?: string }> {
  await requireUser();
  const slug = String(raw ?? "").trim().toLowerCase();
  if (!slug) return { ok: false };
  if (!SLUG_RE.test(slug)) return { ok: false, message: "Use lowercase letters, numbers and dashes." };
  if (await slugTaken(slug)) return { ok: false, message: "That URL is taken." };
  return { ok: true };
}

export async function createWorkspace(_prev: WorkspaceState, fd: FormData): Promise<WorkspaceState> {
  const user = await requireUser();
  if (await currentWorkspace(user.id)) redirect("/onboarding/welcome");

  const name = field(fd, "name").slice(0, 80);
  const slug = (field(fd, "slug") || slugify(name)).toLowerCase();
  const companySize = field(fd, "companySize");
  const jobRole = field(fd, "jobRole");
  const fields = { name, slug, companySize, jobRole };

  if (!name) return { fieldErrors: { name: "Required" }, fields };
  if (!SLUG_RE.test(slug)) return { fieldErrors: { slug: "Use 1–40 lowercase letters, numbers and dashes." }, fields };
  if (await slugTaken(slug)) return { fieldErrors: { slug: "That URL is taken. Try another." }, fields };

  const db = await getDb();
  const id = nanoid(10);
  try {
    await db.insert(schema.workspaces).values({
      id,
      name,
      slug,
      companySize: (COMPANY_SIZES as readonly string[]).includes(companySize) ? companySize : null,
      createdBy: user.id,
    });
  } catch {
    // Lost a race for the same slug.
    return { fieldErrors: { slug: "That URL is taken. Try another." }, fields };
  }
  await db.insert(schema.workspaceMembers).values({ workspaceId: id, userId: user.id, role: "owner" });
  if ((JOB_ROLES as readonly string[]).includes(jobRole)) await db.update(schema.users).set({ jobRole }).where(eq(schema.users.id, user.id));
  await adoptOrphanProjects(id, user.id);
  redirect("/onboarding/welcome");
}

export type SiteState = { error?: string; project?: { id: string; name: string; publicKey: string } } | undefined;

/** Onboarding's "Add your site" step: the first project in the workspace. */
export async function createFirstProject(_prev: SiteState, fd: FormData): Promise<SiteState> {
  const user = await requireUser();
  const workspace = await currentWorkspace(user.id);
  if (!workspace) redirect("/onboarding");

  const name = field(fd, "name").slice(0, 100);
  if (!name) return { error: "Give your site a name." };
  const rawUrl = field(fd, "url");
  const origins = rawUrl ? parseOrigins(rawUrl) : [];
  if (rawUrl && !origins.length) return { error: "Enter a site address like https://example.com" };

  const db = await getDb();
  const id = nanoid(10);
  const publicKey = `pk_${nanoid(16)}`;
  await db.insert(schema.projects).values({
    id,
    workspaceId: workspace.id,
    publicKey,
    name,
    prefix: projectPrefix(name),
    allowedOrigins: origins.join(", "),
  });
  await db.insert(schema.projectMembers).values({ projectId: id, userId: user.id, role: "owner" });
  revalidatePath("/", "layout");
  return { project: { id, name, publicKey } };
}

export async function saveEmailPrefs(prefs: { changelog: boolean; tips: boolean }) {
  const user = await requireUser();
  const db = await getDb();
  await db
    .update(schema.users)
    .set({ emailChangelog: !!prefs.changelog, emailTips: !!prefs.tips })
    .where(eq(schema.users.id, user.id));
}

/** Last step: mark onboarding done and open the app (on the new project, if one was added). */
export async function finishOnboarding(fd: FormData) {
  const user = await requireUser();
  const db = await getDb();
  await db.update(schema.users).set({ onboardedAt: new Date() }).where(eq(schema.users.id, user.id));
  const projectId = field(fd, "projectId");
  if (projectId) {
    const [member] = await db
      .select({ id: schema.projectMembers.projectId })
      .from(schema.projectMembers)
      .where(and(eq(schema.projectMembers.projectId, projectId), eq(schema.projectMembers.userId, user.id)));
    if (member) redirect(`/projects/${projectId}`);
  }
  redirect("/");
}
