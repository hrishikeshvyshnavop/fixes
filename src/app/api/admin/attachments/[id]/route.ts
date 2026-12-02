import { and, eq, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { fileResponse } from "@/lib/attachments";
import { getUser } from "@/lib/auth";

// Dashboard-only: the caller must be a member of the attachment's project.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  const db = await getDb();
  const [a] = await db
    .select({ name: schema.attachments.name, mime: schema.attachments.mime, data: schema.attachments.data })
    .from(schema.attachments)
    .innerJoin(
      schema.projectMembers,
      and(eq(schema.projectMembers.projectId, schema.attachments.projectId), eq(schema.projectMembers.userId, user.id)),
    )
    .where(and(eq(schema.attachments.id, id), isNotNull(schema.attachments.commentId)));
  if (!a) return new Response("Not found", { status: 404 });
  return fileResponse(a);
}
