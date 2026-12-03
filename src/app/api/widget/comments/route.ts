import { sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { getDb, schema } from "@/db";
import type { CommentMeta, QuickChange } from "@/db/schema";
import { widgetThreads } from "@/lib/widget-data";
import { linkAttachments } from "@/lib/attachments";
import { requireWidgetUser, widgetUser } from "@/lib/widget-auth";
import { normalizePrefs } from "@/lib/preferences";
import { handle, json, markWidgetSeen, normalisePageUrl, num, preflight, projectForKey, str, ApiError } from "@/lib/widget-api";

export const OPTIONS = preflight;

// GET /api/widget/comments?key=pk_xxx&url=https://site/page[&scope=all]
// scope=all lists threads from every page of the project (the widget's inbox).
export function GET(req: Request) {
  return handle(req, async () => {
    const { searchParams } = new URL(req.url);
    const project = await projectForKey(req, searchParams.get("key"));
    const fullUrl = str(searchParams.get("url"), "url", 2048);
    const pageUrl = normalisePageUrl(fullUrl);
    // The widget calls this on every page load, so it doubles as an install heartbeat.
    await markWidgetSeen(project.id, fullUrl);
    // Comments are only visible to signed-in, invited project members.
    const user = await widgetUser(req, project);
    if (!user) return json(req, { comments: [], user: null });
    const all = searchParams.get("scope") === "all";
    return json(req, {
      comments: await widgetThreads(project.id, user.id, all ? undefined : pageUrl),
      user: { ...user, prefs: normalizePrefs(user.prefs) },
      project: { id: project.id, name: project.name, prefix: project.prefix },
      // An AI assistant watching this project's feedback over MCP (the widget shows it as live).
      agent: project.agentSeenAt ? { name: project.agentName ?? "AI assistant", seenAt: project.agentSeenAt } : null,
    });
  });
}

const MAX_SCREENSHOT = 3_000_000; // ~2.2MB of JPEG once base64-decoded

export function POST(req: Request) {
  return handle(req, async () => {
    const b = await req.json().catch(() => {
      throw new ApiError(400, "Invalid JSON");
    });
    const project = await projectForKey(req, b.key);
    const user = await requireWidgetUser(req, project);
    const fullUrl = str(b.url, "url", 2048);

    let screenshot: string | null = null;
    if (b.screenshot != null) {
      if (typeof b.screenshot !== "string" || !b.screenshot.startsWith("data:image/"))
        throw new ApiError(400, "screenshot must be an image data URL");
      if (b.screenshot.length > MAX_SCREENSHOT) throw new ApiError(413, "screenshot is too large");
      screenshot = b.screenshot;
    }

    const validArea = (a: unknown): CommentMeta["area"] => {
      const { w, h } = (a ?? {}) as { w?: unknown; h?: unknown };
      if (typeof w !== "number" || typeof h !== "number" || !Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) return undefined;
      return { w: Math.min(w, 20000), h: Math.min(h, 20000) };
    };
    const validChange = (c: unknown): QuickChange | undefined => {
      const x = (c ?? {}) as { kind?: unknown; before?: unknown; after?: unknown; text?: unknown };
      const s = (v: unknown) => (typeof v === "string" ? v.slice(0, 5000) : "");
      if (x.kind === "text" && typeof x.before === "string" && typeof x.after === "string" && x.before !== x.after)
        return { kind: "text", before: s(x.before), after: s(x.after) };
      if (x.kind === "delete") return { kind: "delete", text: s(x.text).slice(0, 500) || undefined };
      return undefined;
    };
    const change = validChange((b.meta as CommentMeta | undefined)?.change);
    // Text is optional when files are attached or the comment is a quick edit.
    const hasFiles = (Array.isArray(b.attachments) && b.attachments.length > 0) || !!change;
    const meta: CommentMeta = typeof b.meta === "object" && b.meta ? b.meta : {};
    const row = {
      id: nanoid(12),
      projectId: project.id,
      number: sql<number>`(SELECT coalesce(max(number), 0) + 1 FROM comments WHERE project_id = ${project.id})`,
      pageUrl: normalisePageUrl(fullUrl),
      fullUrl,
      selector: str(b.selector, "selector", 2000),
      offsetX: num(b.offsetX, "offsetX"),
      offsetY: num(b.offsetY, "offsetY"),
      pageX: num(b.pageX, "pageX"),
      pageY: num(b.pageY, "pageY"),
      // Text is optional when files are attached.
      body: hasFiles && !(typeof b.body === "string" && b.body.trim()) ? "" : str(b.body, "body", 5000),
      authorName: user.name,
      authorId: user.id,
      priority: typeof b.priority === "number" && [0, 1, 2, 3].includes(b.priority) ? b.priority : 2,
      screenshot,
      meta: {
        userAgent: req.headers.get("user-agent") ?? undefined,
        viewport: meta.viewport,
        scroll: meta.scroll,
        devicePixelRatio: meta.devicePixelRatio,
        elementText: typeof meta.elementText === "string" ? meta.elementText.slice(0, 200) : undefined,
        element: typeof meta.element === "string" ? meta.element.slice(0, 200) : undefined,
        quote: typeof meta.quote === "string" && meta.quote.trim() ? meta.quote.trim().slice(0, 500) : undefined,
        area: validArea(meta.area),
        change,
      },
    };

    const db = await getDb();
    const [created] = await db.insert(schema.comments).values(row).returning();
    const attachments = await linkAttachments(b.attachments, { projectId: project.id, uploaderId: user.id, commentId: created.id });
    const { screenshot: shot, ...rest } = created;
    return json(req, { comment: { ...rest, authorAvatarUrl: user.avatarUrl ?? null, hasScreenshot: !!shot, attachments, reactions: [], replies: [] } }, 201);
  });
}
