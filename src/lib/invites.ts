import "server-only";
import { and, asc, desc, eq, gt, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import { getDb, schema } from "@/db";
import { newToken, sha256 } from "@/lib/auth";
import { sendEmail, type SendResult } from "@/lib/email";

export const INVITE_DAYS = 7;

/**
 * Create (or replace) one pending invite. Caller checks permission. Mirrors issueInvite in
 * app/actions.ts (kept there because a "use server" file can't export plain helpers).
 */
export async function createProjectInvite(opts: {
  projectId: string;
  email: string;
  role: "owner" | "member";
  invitedBy: string;
}): Promise<{ id: string; token: string } | { error: string }> {
  const db = await getDb();
  const [member] = await db
    .select({ id: schema.users.id })
    .from(schema.projectMembers)
    .innerJoin(schema.users, eq(schema.users.id, schema.projectMembers.userId))
    .where(and(eq(schema.projectMembers.projectId, opts.projectId), eq(schema.users.email, opts.email)));
  if (member) return { error: `${opts.email} already has access.` };

  await db
    .delete(schema.invites)
    .where(and(eq(schema.invites.projectId, opts.projectId), eq(schema.invites.email, opts.email), isNull(schema.invites.acceptedAt)));
  const token = newToken();
  const id = nanoid(12);
  await db.insert(schema.invites).values({
    id,
    tokenHash: sha256(token),
    projectId: opts.projectId,
    email: opts.email,
    role: opts.role,
    invitedBy: opts.invitedBy,
    expiresAt: new Date(Date.now() + INVITE_DAYS * 86400_000),
  });
  return { id, token };
}

/** Members and pending invites, for the widget's Share panel. */
export async function projectAccess(projectId: string) {
  const db = await getDb();
  const members = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      avatarUrl: schema.users.avatarUrl,
      role: schema.projectMembers.role,
    })
    .from(schema.projectMembers)
    .innerJoin(schema.users, eq(schema.users.id, schema.projectMembers.userId))
    .where(eq(schema.projectMembers.projectId, projectId))
    .orderBy(asc(schema.projectMembers.createdAt));
  const invites = await db
    .select({
      id: schema.invites.id,
      email: schema.invites.email,
      role: schema.invites.role,
      invitedBy: schema.invites.invitedBy,
      createdAt: schema.invites.createdAt,
      expiresAt: schema.invites.expiresAt,
    })
    .from(schema.invites)
    .where(and(eq(schema.invites.projectId, projectId), isNull(schema.invites.acceptedAt), gt(schema.invites.expiresAt, new Date())))
    .orderBy(desc(schema.invites.createdAt));
  return { members, invites };
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** "X invited you to give feedback on site.com": links straight to the page with the widget. */
export function sendSiteInviteEmail(opts: { to: string; inviter: string; inviterEmail: string; projectName: string; pageUrl: string }): Promise<SendResult> {
  const { to, inviter, projectName, pageUrl } = opts;
  const site = new URL(pageUrl).host;
  const subject = `${inviter} invited you to review ${site}`;
  const text = [
    `${inviter} invited you to leave feedback on ${site} (${projectName}).`,
    "",
    `Open the page: ${pageUrl}`,
    "",
    `Click "Sign in to comment" on the page and sign in with Google as ${to}. Then click anything on the page to comment.`,
    `The invite expires in ${INVITE_DAYS} days. If you weren't expecting this, you can ignore this email.`,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;padding:28px">
      <tr><td>
        <div style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;border-radius:14px 14px 14px 4px;background:#18181b;color:#fafafa;font-weight:700;font-size:13px">F</div>
        <h1 style="margin:18px 0 6px;font-size:18px;color:#18181b">Review ${esc(site)}</h1>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#52525b"><strong style="color:#18181b">${esc(inviter)}</strong> invited you to leave feedback on <strong style="color:#18181b">${esc(projectName)}</strong>. Click anything on the page to comment on it.</p>
        <a href="${esc(pageUrl)}" style="display:inline-block;background:#18181b;color:#fafafa;text-decoration:none;font-size:14px;font-weight:600;padding:10px 16px;border-radius:8px">Open ${esc(site)}</a>
        <p style="margin:20px 0 0;padding-top:16px;border-top:1px solid #e4e4e7;font-size:12px;line-height:1.5;color:#71717a">
          On the page, click <strong>Sign in to comment</strong> and sign in with Google as <strong>${esc(to)}</strong>.
          The invite expires in ${INVITE_DAYS} days. If you weren't expecting this, you can ignore this email.
        </p>
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
  return sendEmail({ to, replyTo: opts.inviterEmail, subject, html, text });
}
