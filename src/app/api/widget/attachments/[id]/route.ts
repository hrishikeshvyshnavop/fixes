import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { fileResponse } from "@/lib/attachments";
import { widgetUser } from "@/lib/widget-auth";
import { ApiError, corsHeaders, handle, preflight, projectForKey } from "@/lib/widget-api";

export const OPTIONS = preflight;

// GET /api/widget/attachments/:id?key=pk_xxx  [Authorization: Bearer <widget token>] → the file
// Posted attachments are readable by anyone who can read the comments (no sign-in needed).
export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(req, async () => {
    const { id } = await params;
    const project = await projectForKey(req, new URL(req.url).searchParams.get("key"));
    const user = await widgetUser(req, project);
    const db = await getDb();
    const [a] = await db
      .select({ name: schema.attachments.name, mime: schema.attachments.mime, data: schema.attachments.data, commentId: schema.attachments.commentId, uploaderId: schema.attachments.uploaderId })
      .from(schema.attachments)
      .where(and(eq(schema.attachments.id, id), eq(schema.attachments.projectId, project.id)));
    // Unposted uploads are only visible to whoever uploaded them.
    if (!a || (!a.commentId && a.uploaderId !== user?.id)) throw new ApiError(404, "Attachment not found");
    return fileResponse(a, corsHeaders(req.headers.get("origin")) as Record<string, string>);
  });
}
