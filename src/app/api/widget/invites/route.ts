import { and, eq, isNull } from "drizzle-orm";
import { newToken } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { createProjectInvite, projectAccess, sendSiteInviteEmail } from "@/lib/invites";
import { requireWidgetUser } from "@/lib/widget-auth";
import { ApiError, handle, json, preflight, projectForKey, str } from "@/lib/widget-api";

export const OPTIONS = preflight;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// GET /api/widget/invites?key=pk_xxx  — who has access + pending invites (members only)
export function GET(req: Request) {
  return handle(req, async () => {
    const project = await projectForKey(req, new URL(req.url).searchParams.get("key"));
    const user = await requireWidgetUser(req, project);
    const access = await projectAccess(project.id);
    return json(req, {
      ...access,
      // Anyone with the link can join. Members can copy the link; only owners turn it on or off.
      join: { enabled: !!project.joinToken, token: project.joinToken ?? undefined, canManage: user.role === "owner" },
      invites: access.invites.map((i) => ({ ...i, canRevoke: user.role === "owner" || i.invitedBy === user.id })),
    });
  });
}

// POST /api/widget/invites  { key, email, url }
// Any member can share access to the site: the invitee joins as a member (can comment). The
// email links to `url`, the page being viewed, which must be on the site making the request.
export function POST(req: Request) {
  return handle(req, async () => {
    const b = await req.json().catch(() => ({}));
    const project = await projectForKey(req, b.key);
    const user = await requireWidgetUser(req, project);
    const email = str(b.email, "email", 254).toLowerCase();
    if (!EMAIL_RE.test(email)) throw new ApiError(400, "Enter a valid email address");

    let page: URL;
    try {
      page = new URL(str(b.url, "url", 2048));
    } catch {
      throw new ApiError(400, "Invalid page URL");
    }
    const origin = req.headers.get("origin");
    if (!origin || page.origin !== origin) throw new ApiError(400, "The page must be on this site");
    page.hash = "";
    for (const k of [...page.searchParams.keys()]) if (k.startsWith("fixes_")) page.searchParams.delete(k);
    page.searchParams.set("fixes_invite", "1");

    // Sending again (Resend) keeps the pending invite's role; only owners can (re)issue owner invites.
    const [prev] = await getDb().then((db) =>
      db
        .select({ role: schema.invites.role })
        .from(schema.invites)
        .where(and(eq(schema.invites.projectId, project.id), eq(schema.invites.email, email), isNull(schema.invites.acceptedAt))),
    );
    const role = prev?.role === "owner" && user.role === "owner" ? "owner" : "member";
    const res = await createProjectInvite({ projectId: project.id, email, role, invitedBy: user.id });
    if ("error" in res) throw new ApiError(409, res.error);
    const mail = await sendSiteInviteEmail({
      to: email,
      inviter: user.name,
      inviterEmail: user.email,
      projectName: project.name,
      pageUrl: page.toString(),
    });
    return json(req, { id: res.id, link: page.toString(), emailed: mail.sent, emailError: mail.sent ? undefined : mail.reason }, 201);
  });
}

// DELETE /api/widget/invites?key=pk_xxx&id=<invite id>  — project owners, or whoever sent it
export function DELETE(req: Request) {
  return handle(req, async () => {
    const sp = new URL(req.url).searchParams;
    const project = await projectForKey(req, sp.get("key"));
    const user = await requireWidgetUser(req, project);
    const id = str(sp.get("id"), "id", 64);
    const db = await getDb();
    const where = and(eq(schema.invites.id, id), eq(schema.invites.projectId, project.id), isNull(schema.invites.acceptedAt));
    const [inv] = await db.select({ invitedBy: schema.invites.invitedBy }).from(schema.invites).where(where);
    if (!inv) throw new ApiError(404, "Invite not found");
    if (user.role !== "owner" && inv.invitedBy !== user.id) throw new ApiError(403, "Only project owners or the person who sent it can revoke this invite");
    await db.delete(schema.invites).where(where);
    return json(req, { ok: true });
  });
}

// PATCH /api/widget/invites  { key, linkSharing: boolean, reset?: boolean }  — project owners
// Turns "anyone with the link can join" on or off. `reset` issues a new link (the old one stops working).
export function PATCH(req: Request) {
  return handle(req, async () => {
    const b = await req.json().catch(() => ({}));
    const project = await projectForKey(req, b.key);
    const user = await requireWidgetUser(req, project);
    if (user.role !== "owner") throw new ApiError(403, "Only project owners can change link sharing");
    if (typeof b.linkSharing !== "boolean") throw new ApiError(400, "linkSharing must be true or false");
    const token = b.linkSharing ? (b.reset || !project.joinToken ? newToken() : project.joinToken) : null;
    const db = await getDb();
    await db.update(schema.projects).set({ joinToken: token }).where(eq(schema.projects.id, project.id));
    return json(req, { join: { enabled: !!token, token: token ?? undefined, canManage: true } });
  });
}
