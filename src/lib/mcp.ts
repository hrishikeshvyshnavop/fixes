import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import type { AttachmentInfo, User } from "@/db/schema";
import { attachmentsFor } from "@/lib/attachments";
import { sha256 } from "@/lib/auth";

/**
 * Minimal, stateless Model Context Protocol server (Streamable HTTP, JSON responses).
 * Each request is authenticated with a personal access token and scoped to the
 * projects that token's user is a member of.
 */

export const MCP_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INFO = { name: "fixes", title: "Fixes", version: "0.1.0" };
const INSTRUCTIONS =
  "Fixes collects visual website feedback. Each item (id like DEM-12) is pinned to an element on a page and has the page URL, " +
  "a CSS selector, the reviewer's comment, browser details and usually a screenshot. Typical flow: list_feedback → get_feedback → " +
  "fix the code → resolve_feedback with a short note of what changed. Some items are quick edits made on the page " +
  "(change.kind 'text' with before/after, or 'delete'): apply exactly that change. To watch for new feedback live, call " +
  "watch_feedback in a loop; while working on an item call set_feedback_progress so the team sees it in the widget.";

const { projects, comments, replies, projectMembers, apiTokens, users } = schema;

// ---------- auth ----------

export const TOKEN_PREFIX = "fx_";

export async function userForToken(authorization: string | null): Promise<User | null> {
  const m = authorization?.match(/^Bearer\s+(\S+)$/i);
  if (!m || !m[1].startsWith(TOKEN_PREFIX)) return null;
  const db = await getDb();
  const [row] = await db
    .select({ tokenId: apiTokens.id, lastUsedAt: apiTokens.lastUsedAt, user: users })
    .from(apiTokens)
    .innerJoin(users, eq(users.id, apiTokens.userId))
    .where(eq(apiTokens.tokenHash, sha256(m[1])));
  if (!row) return null;
  // Throttle last-used writes to once a minute.
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
    await db.update(apiTokens).set({ lastUsedAt: new Date() }).where(eq(apiTokens.id, row.tokenId));
  }
  return row.user;
}

// ---------- JSON-RPC ----------

type JsonRpcId = string | number | null;
export type JsonRpcRequest = { jsonrpc: "2.0"; id?: JsonRpcId; method: string; params?: Record<string, unknown> };
export type JsonRpcResponse =
  | { jsonrpc: "2.0"; id: JsonRpcId; result: unknown }
  | { jsonrpc: "2.0"; id: JsonRpcId; error: { code: number; message: string } };

class ToolError extends Error {}

const ok = (id: JsonRpcId, result: unknown): JsonRpcResponse => ({ jsonrpc: "2.0", id, result });
export const rpcError = (id: JsonRpcId, code: number, message: string): JsonRpcResponse => ({
  jsonrpc: "2.0",
  id,
  error: { code, message },
});

/** Handles one JSON-RPC message. Returns null for notifications (no id). */
/** Per-request context: which assistant is calling (from its User-Agent). */
export type Ctx = { agent: string };

export async function handleRpc(msg: JsonRpcRequest, user: User, ctx: Ctx = { agent: "AI assistant" }): Promise<JsonRpcResponse | null> {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return rpcError(msg?.id ?? null, -32600, "Invalid request");
  }
  const isNotification = msg.id === undefined;
  const id = msg.id ?? null;
  try {
    switch (msg.method) {
      case "initialize": {
        const requested = String(msg.params?.protocolVersion ?? "");
        return ok(id, {
          protocolVersion: MCP_PROTOCOL_VERSIONS.includes(requested) ? requested : MCP_PROTOCOL_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        });
      }
      case "ping":
        return ok(id, {});
      case "tools/list":
        return ok(id, {
          tools: TOOLS.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: t.annotations })),
        });
      case "tools/call": {
        const name = String(msg.params?.name ?? "");
        const tool = TOOLS.find((t) => t.name === name);
        if (!tool) return rpcError(id, -32602, `Unknown tool: ${name}`);
        const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
        try {
          return ok(id, await tool.run(args, user, ctx));
        } catch (e) {
          if (e instanceof ToolError) return ok(id, { content: [{ type: "text", text: e.message }], isError: true });
          throw e;
        }
      }
      default:
        if (isNotification) return null; // notifications/initialized, notifications/cancelled, …
        return rpcError(id, -32601, `Method not found: ${msg.method}`);
    }
  } catch (e) {
    console.error("[mcp]", e);
    return isNotification ? null : rpcError(id, -32603, "Internal error");
  }
}

// ---------- tools ----------

type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };
type ToolResult = { content: Content[]; structuredContent?: unknown; isError?: boolean };
type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: Record<string, boolean>;
  run: (args: Record<string, unknown>, user: User, ctx: Ctx) => Promise<ToolResult>;
};

const text = (value: unknown): ToolResult => ({
  content: [{ type: "text", text: JSON.stringify(value, null, 2) }],
  structuredContent: value,
});

const str = (v: unknown, max = 5000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function memberProjects(userId: string) {
  const db = await getDb();
  return db
    .select({ id: projects.id, name: projects.name, prefix: projects.prefix, type: projects.type, role: projectMembers.role })
    .from(projectMembers)
    .innerJoin(projects, eq(projects.id, projectMembers.projectId))
    .where(eq(projectMembers.userId, userId))
    .orderBy(asc(projects.createdAt));
}

/** Matches a project by id, name or prefix (case-insensitive) among the user's projects. */
async function findProject(user: User, ref: string) {
  const mine = await memberProjects(user.id);
  const q = ref.trim().toLowerCase();
  const hits = mine.filter((p) => p.id === ref || p.name.toLowerCase() === q || p.prefix.toLowerCase() === q);
  if (hits.length === 1) return hits[0];
  if (hits.length > 1) throw new ToolError(`"${ref}" matches several projects; use the project id. Call list_projects.`);
  throw new ToolError(`No project "${ref}" that you can access. Call list_projects.`);
}

/** Resolves "DEM-12" (or a raw comment id) to a comment in one of the user's projects. */
async function findComment(user: User, ref: unknown) {
  const key = str(ref, 100);
  if (!key) throw new ToolError("Pass the feedback id, e.g. DEM-12.");
  const mine = await memberProjects(user.id);
  if (!mine.length) throw new ToolError("You aren't a member of any project.");
  const db = await getDb();
  const m = key.match(/^([a-z]+)-(\d+)$/i);
  const where = m
    ? and(
        inArray(comments.projectId, mine.filter((p) => p.prefix.toLowerCase() === m[1].toLowerCase()).map((p) => p.id).concat("")),
        eq(comments.number, Number(m[2])),
      )
    : and(inArray(comments.projectId, mine.map((p) => p.id)), eq(comments.id, key));
  const rows = await db.select().from(comments).where(where);
  if (rows.length > 1) throw new ToolError(`"${key}" matches feedback in several projects; use the raw id from list_feedback.`);
  if (!rows.length) throw new ToolError(`No feedback "${key}" in your projects.`);
  const project = mine.find((p) => p.id === rows[0].projectId)!;
  return { comment: rows[0], project };
}

const label = (prefix: string, n: number) => `${prefix}-${n}`;

const TOOLS: Tool[] = [
  {
    name: "list_projects",
    title: "List projects",
    description: "List the Fixes projects you can access, with open/resolved feedback counts.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    async run(_args, user) {
      const mine = await memberProjects(user.id);
      const db = await getDb();
      const counts = mine.length
        ? await db
            .select({ projectId: comments.projectId, status: comments.status, n: sql<number>`count(*)::int` })
            .from(comments)
            .where(inArray(comments.projectId, mine.map((p) => p.id)))
            .groupBy(comments.projectId, comments.status)
        : [];
      const count = (id: string, s: string) => counts.find((c) => c.projectId === id && c.status === s)?.n ?? 0;
      return text({
        projects: mine.map((p) => ({ ...p, open: count(p.id, "open"), resolved: count(p.id, "resolved") })),
      });
    },
  },
  {
    name: "list_feedback",
    title: "List feedback",
    description:
      "List feedback items, newest first. Filter by project (id, name or prefix), status and page URL. " +
      "Returns ids like DEM-12; call get_feedback for the full item and screenshot.",
    inputSchema: {
      type: "object",
      properties: {
        project: { type: "string", description: "Project id, name or prefix (e.g. DEM). Omit for all projects." },
        status: { type: "string", enum: ["open", "resolved", "all"], default: "open" },
        page_url: { type: "string", description: "Only feedback whose page URL contains this text." },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 25 },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    async run(args, user) {
      const mine = await memberProjects(user.id);
      const scope = args.project ? [await findProject(user, str(args.project, 200))] : mine;
      if (!scope.length) return text({ feedback: [], note: "You aren't a member of any project." });
      const status = args.status === "resolved" || args.status === "all" ? args.status : "open";
      const limit = Math.min(100, Math.max(1, Number(args.limit) || 25));
      const where = [inArray(comments.projectId, scope.map((p) => p.id))];
      if (status !== "all") where.push(eq(comments.status, status));
      const page = str(args.page_url, 500);
      if (page) where.push(sql`position(lower(${page}) in lower(${comments.fullUrl})) > 0`);
      const db = await getDb();
      const rows = await db
        .select({
          id: comments.id,
          projectId: comments.projectId,
          number: comments.number,
          status: comments.status,
          body: comments.body,
          author: comments.authorName,
          pageUrl: comments.fullUrl,
          selector: comments.selector,
          change: sql<string | null>`${comments.meta}->'change'->>'kind'`,
          agentStatus: comments.agentStatus,
          hasScreenshot: sql<boolean>`${comments.screenshot} is not null`,
          createdAt: comments.createdAt,
          replies: sql<number>`(select count(*)::int from replies r where r.comment_id = ${comments.id})`,
        })
        .from(comments)
        .where(and(...where))
        .orderBy(desc(comments.createdAt))
        .limit(limit);
      const byId = new Map(mine.map((p) => [p.id, p]));
      return text({
        feedback: rows.map(({ projectId, number, ...r }) => ({
          key: label(byId.get(projectId)!.prefix, number),
          project: byId.get(projectId)!.name,
          ...r,
        })),
      });
    },
  },
  {
    name: "get_feedback",
    title: "Get feedback",
    description:
      "Get one feedback item with everything needed to fix it: comment, page URL, CSS selector of the pinned element, " +
      "element text, viewport and browser, the reply thread, files people attached (images are included as images), " +
      "and the screenshot (as an image) when one exists.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Feedback id like DEM-12 (or the raw id)." },
        include_screenshot: { type: "boolean", default: true },
        include_attachments: { type: "boolean", default: true, description: "Include attached images as images." },
      },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    async run(args, user) {
      const { comment: c, project } = await findComment(user, args.id);
      const db = await getDb();
      const thread = await db
        .select({ id: replies.id, author: replies.authorName, body: replies.body, createdAt: replies.createdAt })
        .from(replies)
        .where(eq(replies.commentId, c.id))
        .orderBy(asc(replies.createdAt));
      const files = await attachmentsFor([c.id]);
      const fileInfo = (f: AttachmentInfo) => ({ name: f.name, type: f.mime, size: f.size });
      const item = {
        key: label(project.prefix, c.number),
        id: c.id,
        project: project.name,
        status: c.status,
        body: c.body,
        author: c.authorName,
        createdAt: c.createdAt,
        pageUrl: c.fullUrl,
        selector: c.selector,
        elementText: c.meta?.elementText,
        change: c.meta?.change,
        area: c.meta?.area,
        agentStatus: c.agentStatus ?? undefined,
        agentNote: c.agentNote ?? undefined,
        pinOffset: { x: c.offsetX, y: c.offsetY },
        viewport: c.meta?.viewport,
        devicePixelRatio: c.meta?.devicePixelRatio,
        userAgent: c.meta?.userAgent,
        attachments: (files.byComment.get(c.id) ?? []).map(fileInfo),
        replies: thread.map(({ id, ...r }) => ({ ...r, attachments: (files.byReply.get(id) ?? []).map(fileInfo) })),
        hasScreenshot: !!c.screenshot,
      };
      const result = text(item);
      const shot = c.screenshot?.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
      if (shot && args.include_screenshot !== false) {
        result.content.push({ type: "image", mimeType: shot[1], data: shot[2] });
      }
      const images = [...files.byComment.values(), ...files.byReply.values()].flat().filter((f) => /^image\/(png|jpeg|gif|webp)$/.test(f.mime));
      if (images.length && args.include_attachments !== false) {
        const rows = await db
          .select({ mime: schema.attachments.mime, data: schema.attachments.data })
          .from(schema.attachments)
          .where(inArray(schema.attachments.id, images.slice(0, 5).map((f) => f.id)));
        for (const r of rows) result.content.push({ type: "image", mimeType: r.mime, data: r.data });
      }
      return result;
    },
  },
  {
    name: "reply_to_feedback",
    title: "Reply to feedback",
    description: "Add a reply to a feedback item's thread (e.g. to ask the reviewer a question).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Feedback id like DEM-12." },
        body: { type: "string", description: "Reply text." },
      },
      required: ["id", "body"],
      additionalProperties: false,
    },
    async run(args, user) {
      const body = str(args.body);
      if (!body) throw new ToolError("Reply body is empty.");
      const { comment: c, project } = await findComment(user, args.id);
      const db = await getDb();
      await db.insert(replies).values({ id: nanoid(12), commentId: c.id, body, authorName: user.name, authorId: user.id });
      revalidatePath("/", "layout");
      return text({ ok: true, key: label(project.prefix, c.number), replied: body });
    },
  },
  {
    name: "resolve_feedback",
    title: "Resolve feedback",
    description: "Mark a feedback item resolved, optionally adding a note describing the fix.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Feedback id like DEM-12." },
        note: { type: "string", description: "What was changed. Posted as a reply." },
      },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { idempotentHint: true },
    async run(args, user) {
      return setStatus(args, user, "resolved");
    },
  },
  {
    name: "reopen_feedback",
    title: "Reopen feedback",
    description: "Reopen a resolved feedback item, optionally with a note.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Feedback id like DEM-12." },
        note: { type: "string", description: "Why it's being reopened. Posted as a reply." },
      },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { idempotentHint: true },
    async run(args, user) {
      return setStatus(args, user, "open");
    },
  },
];

// ---------- live: watch for new feedback, show what the assistant is working on ----------

/** Mark these projects as watched by an assistant right now (throttled), for the widget's "live" badge. */
async function touchAgent(projectIds: string[], name: string) {
  if (!projectIds.length) return;
  const db = await getDb();
  await db
    .update(projects)
    .set({ agentSeenAt: new Date(), agentName: name })
    .where(
      and(
        inArray(projects.id, projectIds),
        sql`(${projects.agentSeenAt} IS NULL OR ${projects.agentSeenAt} < now() - interval '10 seconds' OR ${projects.agentName} IS DISTINCT FROM ${name})`,
      ),
    );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

TOOLS.push(
  {
    name: "watch_feedback",
    title: "Watch for new feedback",
    description:
      "Wait for new feedback and replies, live. Returns as soon as something new arrives (or after timeout_seconds with " +
      "nothing), plus a cursor: pass it back as `since` on the next call to keep watching without missing anything. " +
      "While you're watching, the team sees '<assistant> is watching' in the widget. Call it in a loop to monitor; for each " +
      "new item, get_feedback, fix it, then resolve_feedback.",
    inputSchema: {
      type: "object",
      properties: {
        project: { type: "string", description: "Project id, name or prefix. Omit for all your projects." },
        since: { type: "string", description: "Cursor from the previous call (ISO time). Omit to start from now." },
        timeout_seconds: { type: "number", default: 25, minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    async run(args, user, ctx) {
      const mine = args.project ? [await findProject(user, str(args.project, 200))] : await memberProjects(user.id);
      if (!mine.length) return text({ cursor: new Date().toISOString(), events: [] });
      const ids = mine.map((p) => p.id);
      const parsed = args.since ? new Date(str(args.since, 40)) : null;
      let since = parsed && !Number.isNaN(parsed.getTime()) ? parsed : new Date();
      const timeout = Math.min(50, Math.max(1, Number(args.timeout_seconds) || 25)) * 1000;
      const until = Date.now() + timeout;
      const db = await getDb();
      for (;;) {
        await touchAgent(ids, ctx.agent);
        const checkedAt = new Date();
        const newComments = await db
          .select({ id: comments.id, projectId: comments.projectId, number: comments.number, body: comments.body, author: comments.authorName, authorId: comments.authorId, pageUrl: comments.fullUrl, meta: comments.meta, createdAt: comments.createdAt })
          .from(comments)
          .where(and(inArray(comments.projectId, ids), sql`${comments.createdAt} > ${since}`, sql`${comments.createdAt} <= ${checkedAt}`))
          .orderBy(asc(comments.createdAt))
          .limit(50);
        const newReplies = await db
          .select({ id: replies.id, body: replies.body, author: replies.authorName, authorId: replies.authorId, createdAt: replies.createdAt, projectId: comments.projectId, number: comments.number })
          .from(replies)
          .innerJoin(comments, eq(comments.id, replies.commentId))
          .where(and(inArray(comments.projectId, ids), sql`${replies.createdAt} > ${since}`, sql`${replies.createdAt} <= ${checkedAt}`))
          .orderBy(asc(replies.createdAt))
          .limit(50);
        const prefix = (projectId: string) => mine.find((p) => p.id === projectId)!.prefix;
        const events = [
          ...newComments.map((c) => ({
            type: "feedback" as const,
            key: label(prefix(c.projectId), c.number),
            author: c.author,
            byYou: c.authorId === user.id,
            body: c.body,
            change: c.meta?.change,
            pageUrl: c.pageUrl,
            createdAt: c.createdAt,
          })),
          ...newReplies.map((r) => ({
            type: "reply" as const,
            key: label(prefix(r.projectId), r.number),
            author: r.author,
            byYou: r.authorId === user.id,
            body: r.body,
            createdAt: r.createdAt,
          })),
        ].sort((a, b) => +a.createdAt - +b.createdAt);
        since = checkedAt;
        if (events.length || Date.now() >= until) return text({ cursor: checkedAt.toISOString(), events });
        await sleep(Math.min(2000, Math.max(0, until - Date.now())));
      }
    },
  },
  {
    name: "set_feedback_progress",
    title: "Show progress on feedback",
    description:
      "Tell the team you're working on a feedback item: the widget shows a live 'working' badge on its pin with your note " +
      "(e.g. 'Updating the hero copy in Hero.tsx'). Call again to update the note; status 'idle' clears it. Resolving clears it too.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Feedback id like DEM-12." },
        status: { type: "string", enum: ["working", "idle"], default: "working" },
        note: { type: "string", description: "What you're doing right now (short)." },
      },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { idempotentHint: true },
    async run(args, user, ctx) {
      const { comment: c, project } = await findComment(user, args.id);
      const working = str(args.status, 20) !== "idle";
      const db = await getDb();
      await db
        .update(comments)
        .set({ agentStatus: working ? "working" : null, agentNote: working ? str(args.note, 300) || null : null, agentAt: new Date() })
        .where(eq(comments.id, c.id));
      await touchAgent([c.projectId], ctx.agent);
      return text({ ok: true, key: label(project.prefix, c.number), status: working ? "working" : "idle" });
    },
  },
);

// ---------- commit / push requests from the widget toolbar ----------

const ACTION_TEXT = { commit: "Commit the current changes", push: "Push the committed changes", commit_push: "Commit the current changes, then push" };

TOOLS.push(
  {
    name: "list_agent_requests",
    title: "List commit/push requests",
    description:
      "Requests your team sent from the Fixes widget toolbar asking you to commit and/or push the work in this repository " +
      "(action: commit, push or commit_push, with an optional message to use for the commit). Check this after fixing feedback. " +
      "Before acting, mark a request in_progress with complete_agent_request; when finished, mark it done (with the commit hash / " +
      "branch) or failed (with the reason). Follow your usual rules for git: if your user hasn't allowed committing or pushing, ask them first.",
    inputSchema: {
      type: "object",
      properties: {
        project: { type: "string", description: "Project id, name or prefix. Omit for all your projects." },
        status: { type: "string", enum: ["pending", "in_progress", "done", "failed", "all"], default: "pending" },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    async run(args, user) {
      const mine = args.project ? [await findProject(user, str(args.project, 200))] : await memberProjects(user.id);
      if (!mine.length) return text({ requests: [] });
      const db = await getDb();
      const status = str(args.status, 20) || "pending";
      const ar = schema.agentRequests;
      const where = [inArray(ar.projectId, mine.map((p) => p.id))];
      if (status !== "all") where.push(eq(ar.status, status as "pending"));
      const rows = await db.select().from(ar).where(and(...where)).orderBy(asc(ar.createdAt)).limit(50);
      return text({
        requests: rows.map((r) => ({
          id: r.id,
          project: mine.find((p) => p.id === r.projectId)?.name,
          action: r.action,
          instruction: ACTION_TEXT[r.action],
          message: r.message || undefined,
          requestedBy: r.authorName,
          status: r.status,
          result: r.result ?? undefined,
          createdAt: r.createdAt,
        })),
      });
    },
  },
  {
    name: "complete_agent_request",
    title: "Update a commit/push request",
    description:
      "Report progress on a request from list_agent_requests: in_progress when you start, then done or failed. " +
      "The result is shown to the team in the widget (e.g. 'Committed a1b2c3d on main' or why it failed).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Request id from list_agent_requests." },
        status: { type: "string", enum: ["in_progress", "done", "failed"] },
        result: { type: "string", description: "Commit hash, branch / remote pushed to, or the error." },
      },
      required: ["id", "status"],
      additionalProperties: false,
    },
    annotations: { idempotentHint: true },
    async run(args, user) {
      const status = str(args.status, 20);
      if (!["in_progress", "done", "failed"].includes(status)) throw new ToolError("status must be in_progress, done or failed.");
      const mine = await memberProjects(user.id);
      const db = await getDb();
      const ar = schema.agentRequests;
      const [row] = await db
        .update(ar)
        .set({ status: status as "done", result: str(args.result, 2000) || null, updatedAt: new Date() })
        .where(and(eq(ar.id, str(args.id, 100)), inArray(ar.projectId, mine.map((p) => p.id).concat(""))))
        .returning({ id: ar.id, status: ar.status, result: ar.result });
      if (!row) throw new ToolError(`No request "${str(args.id, 100)}" in your projects. Call list_agent_requests.`);
      return text({ ok: true, ...row });
    },
  },
);

async function setStatus(args: Record<string, unknown>, user: User, status: "open" | "resolved"): Promise<ToolResult> {
  const { comment: c, project } = await findComment(user, args.id);
  const db = await getDb();
  await db.update(comments).set({ status, agentStatus: null, agentNote: null, agentAt: new Date() }).where(eq(comments.id, c.id));
  const note = str(args.note);
  if (note) await db.insert(replies).values({ id: nanoid(12), commentId: c.id, body: note, authorName: user.name, authorId: user.id });
  revalidatePath("/", "layout");
  return text({ ok: true, key: label(project.prefix, c.number), status, previousStatus: c.status, note: note || undefined });
}
