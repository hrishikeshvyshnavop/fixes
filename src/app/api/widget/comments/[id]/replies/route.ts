import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { getDb, schema } from "@/db";
import { linkAttachments } from "@/lib/attachments";
import { requireWidgetUser } from "@/lib/widget-auth";
import { ApiError, handle, json, preflight, projectForKey, str } from "@/lib/widget-api";

export const OPTIONS = preflight;

// POST /api/widget/comments/:id/replies  { key, body, attachments?: string[] }  (Authorization: Bearer <widget token>)
export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(req, async () => {
    const { id } = await params;
    const b = await req.json().catch(() => ({}));
    const project = await projectForKey(req, b.key);
    const user = await requireWidgetUser(req, project);

    const db = await getDb();
    const [parent] = await db
      .select({ id: schema.comments.id })
      .from(schema.comments)
      .where(and(eq(schema.comments.id, id), eq(schema.comments.projectId, project.id)))
      .limit(1);
    if (!parent) throw new ApiError(404, "Comment not found");

    const [reply] = await db
      .insert(schema.replies)
      .values({
        id: nanoid(12),
        commentId: id,
        // Text is optional when files are attached.
        body: Array.isArray(b.attachments) && b.attachments.length && !(typeof b.body === "string" && b.body.trim()) ? "" : str(b.body, "body", 5000),
        authorName: user.name,
        authorId: user.id,
      })
      .returning();
    const attachments = await linkAttachments(b.attachments, { projectId: project.id, uploaderId: user.id, commentId: id, replyId: reply.id });
    return json(req, { reply: { ...reply, authorAvatarUrl: user.avatarUrl ?? null, attachments, reactions: [] } }, 201);
  });
}
