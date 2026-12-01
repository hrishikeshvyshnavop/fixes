"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { mergePrefs, type Prefs } from "@/lib/preferences";
import { COMPANY_SIZES, JOB_ROLES, SLUG_RE, WORKSPACE_COOKIE, currentWorkspace, listWorkspaces } from "@/lib/workspaces";

/** Switch to another workspace the person belongs to, then land on its inbox. */
export async function switchWorkspace(workspaceId: string) {
  const user = await requireUser();
  const mine = await listWorkspaces(user.id);
  if (!mine.some((w) => w.id === workspaceId)) return;
  (await cookies()).set(WORKSPACE_COOKIE, workspaceId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
  redirect("/");
}

/** Save part of the person's settings (shared with the widget). Returns the full, validated set. */
export async function savePrefs(patch: Partial<Prefs>): Promise<Prefs> {
  const user = await requireUser();
  const prefs = mergePrefs(user.prefs, patch);
  const db = await getDb();
  await db.update(schema.users).set({ prefs }).where(eq(schema.users.id, user.id));
  return prefs;
}

export async function saveJobRole(role: string) {
  const user = await requireUser();
  const jobRole = (JOB_ROLES as readonly string[]).includes(role) ? role : null;
  const db = await getDb();
  await db.update(schema.users).set({ jobRole }).where(eq(schema.users.id, user.id));
}

export async function saveEmailSettings(prefs: { changelog: boolean; tips: boolean }) {
  const user = await requireUser();
  const db = await getDb();
  await db.update(schema.users).set({ emailChangelog: !!prefs.changelog, emailTips: !!prefs.tips }).where(eq(schema.users.id, user.id));
}

export type WorkspaceSettingsState = { ok?: boolean; error?: string; fieldErrors?: { name?: string; slug?: string } } | undefined;

/** Owners rename the workspace or change its URL and size. */
export async function updateWorkspace(_prev: WorkspaceSettingsState, fd: FormData): Promise<WorkspaceSettingsState> {
  const user = await requireUser();
  const ws = await currentWorkspace(user.id);
  if (!ws) return { error: "You're not in a workspace yet." };
  if (ws.role !== "owner") return { error: "Only workspace owners can change this." };

  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const slug = String(fd.get("slug") ?? "").trim().toLowerCase();
  const size = String(fd.get("companySize") ?? "");
  if (!name) return { fieldErrors: { name: "Required" } };
  if (!SLUG_RE.test(slug)) return { fieldErrors: { slug: "Use 1–40 lowercase letters, numbers and dashes." } };

  const db = await getDb();
  const [taken] = await db
    .select({ id: schema.workspaces.id })
    .from(schema.workspaces)
    .where(and(eq(schema.workspaces.slug, slug), ne(schema.workspaces.id, ws.id)));
  if (taken) return { fieldErrors: { slug: "That URL is taken. Try another." } };

  try {
    await db
      .update(schema.workspaces)
      .set({ name, slug, companySize: (COMPANY_SIZES as readonly string[]).includes(size) ? size : null })
      .where(eq(schema.workspaces.id, ws.id));
  } catch {
    return { fieldErrors: { slug: "That URL is taken. Try another." } };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
