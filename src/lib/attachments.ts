import "server-only";
import { and, asc, eq, inArray, isNull, lt } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { AttachmentInfo } from "@/db/schema";
import { ApiError } from "@/lib/widget-api";

/** Largest file people can attach (kept under typical 4.5MB request limits once base64-encoded). */
export const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;
/** Files per comment or reply. */
export const MAX_ATTACHMENTS = 5;

const info = { id: schema.attachments.id, name: schema.attachments.name, mime: schema.attachments.mime, size: schema.attachments.size };

/** Uploads that were never posted (the comment was abandoned) are cleaned up after a day. */
export async function dropAbandonedUploads() {
  const db = await getDb();
  await db
    .delete(schema.attachments)
    .where(and(isNull(schema.attachments.commentId), lt(schema.attachments.createdAt, new Date(Date.now() - 24 * 3600_000))));
}

/**
 * Attach the caller's own unposted uploads to a comment (and reply). Ids that aren't theirs, are
 * from another project or are already posted are ignored.
 */
export async function linkAttachments(
  ids: unknown,
  opts: { projectId: string; uploaderId: string; commentId: string; replyId?: string },
): Promise<AttachmentInfo[]> {
  if (ids === undefined || ids === null) return [];
  if (!Array.isArray(ids) || ids.some((x) => typeof x !== "string")) throw new ApiError(400, "attachments must be a list of ids");
  const list = [...new Set(ids as string[])];
  if (!list.length) return [];
  if (list.length > MAX_ATTACHMENTS) throw new ApiError(400, `Attach up to ${MAX_ATTACHMENTS} files`);
  const db = await getDb();
  return db
    .update(schema.attachments)
    .set({ commentId: opts.commentId, replyId: opts.replyId ?? null })
    .where(
      and(
        inArray(schema.attachments.id, list),
        eq(schema.attachments.projectId, opts.projectId),
        eq(schema.attachments.uploaderId, opts.uploaderId),
        isNull(schema.attachments.commentId),
      ),
    )
    .returning(info);
}

/** Attachment details (no bytes) for these comments, split into the comment's own and each reply's. */
export async function attachmentsFor(commentIds: string[]) {
  const byComment = new Map<string, AttachmentInfo[]>();
  const byReply = new Map<string, AttachmentInfo[]>();
  if (!commentIds.length) return { byComment, byReply };
  const db = await getDb();
  const rows = await db
    .select({ ...info, commentId: schema.attachments.commentId, replyId: schema.attachments.replyId })
    .from(schema.attachments)
    .where(inArray(schema.attachments.commentId, commentIds))
    .orderBy(asc(schema.attachments.createdAt));
  for (const { commentId, replyId, ...a } of rows) {
    const [map, key] = replyId ? [byReply, replyId] : [byComment, commentId!];
    map.set(key, [...(map.get(key) ?? []), a]);
  }
  return { byComment, byReply };
}

/** Response for a stored file. Images and PDFs show inline; anything else downloads. */
export function fileResponse(a: { name: string; mime: string; data: string }, extraHeaders: Record<string, string> = {}) {
  const inline = /^image\/(png|jpe?g|gif|webp|avif)$|^application\/pdf$/.test(a.mime);
  const name = a.name.replace(/["\\\r\n]/g, "_");
  return new Response(Buffer.from(a.data, "base64"), {
    headers: {
      ...extraHeaders,
      "Content-Type": inline ? a.mime : "application/octet-stream",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${name}"; filename*=UTF-8''${encodeURIComponent(a.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
