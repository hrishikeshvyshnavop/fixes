import { desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { getDb, schema } from "@/db";
import { requireWidgetUser } from "@/lib/widget-auth";
import { ApiError, handle, json, preflight, projectForKey } from "@/lib/widget-api";

export const OPTIONS = preflight;

const ACTIONS = ["commit", "push", "commit_push"] as const;
type Action = (typeof ACTIONS)[number];

const fields = {
  id: schema.agentRequests.id,
  action: schema.agentRequests.action,
  message: schema.agentRequests.message,
  status: schema.agentRequests.status,
  result: schema.agentRequests.result,
  authorName: schema.agentRequests.authorName,
  createdAt: schema.agentRequests.createdAt,
  updatedAt: schema.agentRequests.updatedAt,
};

// GET /api/widget/agent?key=pk_xxx  — the project's latest commit/push requests and their status
export function GET(req: Request) {
  return handle(req, async () => {
    const project = await projectForKey(req, new URL(req.url).searchParams.get("key"));
    await requireWidgetUser(req, project);
    const db = await getDb();
    const requests = await db
      .select(fields)
      .from(schema.agentRequests)
      .where(eq(schema.agentRequests.projectId, project.id))
      .orderBy(desc(schema.agentRequests.createdAt))
      .limit(8);
    return json(req, { requests });
  });
}

// POST /api/widget/agent  { key, action: "commit" | "push" | "commit_push", message? }
// Queues a request for the AI assistant connected to this project over MCP.
export function POST(req: Request) {
  return handle(req, async () => {
    const b = await req.json().catch(() => ({}));
    const project = await projectForKey(req, b.key);
    const user = await requireWidgetUser(req, project);
    if (!ACTIONS.includes(b.action)) throw new ApiError(400, "action must be commit, push or commit_push");
    const message = typeof b.message === "string" ? b.message.trim() : "";
    if (message.length > 2000) throw new ApiError(413, "Message is too long");
    const db = await getDb();
    const [request] = await db
      .insert(schema.agentRequests)
      .values({ id: nanoid(12), projectId: project.id, userId: user.id, authorName: user.name, action: b.action as Action, message })
      .returning(fields);
    return json(req, { request }, 201);
  });
}
