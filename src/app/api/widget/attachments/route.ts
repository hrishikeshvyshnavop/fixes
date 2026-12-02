import { nanoid } from "nanoid";
import { getDb, schema } from "@/db";
import { dropAbandonedUploads, MAX_ATTACHMENT_BYTES } from "@/lib/attachments";
import { requireWidgetUser } from "@/lib/widget-auth";
import { ApiError, handle, json, preflight, projectForKey, str } from "@/lib/widget-api";

export const OPTIONS = preflight;

// POST /api/widget/attachments  { key, name, mime, data: base64 }  (Authorization: Bearer <widget token>)
// Stores the file unlinked; posting a comment or reply with its id attaches it.
export function POST(req: Request) {
  return handle(req, async () => {
    const b = await req.json().catch(() => {
      throw new ApiError(400, "Invalid JSON");
    });
    const project = await projectForKey(req, b.key);
    const user = await requireWidgetUser(req, project);

    const name = str(b.name, "name", 255).replace(/[\\/\r\n]/g, "_");
    const mime = typeof b.mime === "string" && /^[\w.+-]+\/[\w.+-]+$/.test(b.mime) && b.mime.length <= 100 ? b.mime.toLowerCase() : "application/octet-stream";
    if (typeof b.data !== "string" || !b.data || !/^[A-Za-z0-9+/]+={0,2}$/.test(b.data)) throw new ApiError(400, "data must be base64");
    const size = Math.floor((b.data.length * 3) / 4) - (b.data.endsWith("==") ? 2 : b.data.endsWith("=") ? 1 : 0);
    if (size > MAX_ATTACHMENT_BYTES) throw new ApiError(413, `Files can be up to ${MAX_ATTACHMENT_BYTES / 1024 / 1024}MB`);

    await dropAbandonedUploads();
    const db = await getDb();
    const [a] = await db
      .insert(schema.attachments)
      .values({ id: nanoid(16), projectId: project.id, uploaderId: user.id, name, mime, size, data: b.data })
      .returning({ id: schema.attachments.id, name: schema.attachments.name, mime: schema.attachments.mime, size: schema.attachments.size });
    return json(req, { attachment: a }, 201);
  });
}
