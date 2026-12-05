import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { addReply, deleteComment, setStatus } from "@/app/actions";
import { ago, browser, hue, pathOf, shortDate } from "@/lib/ui";
import { getAccess } from "@/lib/auth";
import { getAppUrl } from "@/lib/app-url";
import { markCommentSeen } from "@/lib/queries";
import { attachmentsFor } from "@/lib/attachments";
import type { AttachmentInfo, QuickChange } from "@/db/schema";
import { FeedbackLinks } from "@/components/feedback-links";
import { Swatch } from "@/components/sidebar-nav";
import { CheckIcon, ChevronRightIcon, ExternalLinkIcon, OpenStatusIcon, ResolvedStatusIcon, TrashIcon } from "@/components/icons";
import { Avatar, PanelHeader, button } from "@/components/feedback";

const fileSize = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/** Images as thumbnails, everything else as a file chip; each opens/downloads the file. */
function Attachments({ files }: { files: AttachmentInfo[] }) {
  if (!files.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {files.map((f) =>
        f.mime.startsWith("image/") ? (
          <a key={f.id} href={`/api/admin/attachments/${f.id}`} target="_blank" title={f.name} className="block overflow-hidden rounded-md border border-border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/admin/attachments/${f.id}`} alt={f.name} className="h-24 w-auto max-w-56 object-cover" />
          </a>
        ) : (
          <a
            key={f.id}
            href={`/api/admin/attachments/${f.id}`}
            target="_blank"
            className="inline-flex max-w-64 items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-[13px] hover:bg-accent"
          >
            <span className="truncate">{f.name}</span>
            <span className="shrink-0 text-muted-foreground">{fileSize(f.size)}</span>
          </a>
        ),
      )}
    </div>
  );
}

/** A quick edit made on the page in the widget: before → after, or "remove this element". */
function QuickChangeView({ change }: { change: QuickChange }) {
  return (
    <div className="mt-3 overflow-hidden rounded-md border border-border text-sm">
      <div className="border-b border-border px-3 py-1.5 text-xs text-muted-foreground">{change.kind === "text" ? "Text change" : "Remove this element"}</div>
      {change.kind === "text" ? (
        <>
          <div className="bg-red-500/[0.07] px-3 py-1.5 break-words whitespace-pre-wrap text-muted-foreground line-through decoration-muted-foreground/70">{change.before || "(empty)"}</div>
          <div className="bg-emerald-500/10 px-3 py-1.5 break-words whitespace-pre-wrap">{change.after || "(empty)"}</div>
        </>
      ) : (
        change.text && <div className="px-3 py-1.5 break-words whitespace-pre-wrap text-muted-foreground">{change.text}</div>
      )}
    </div>
  );
}

function Prop({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[88px_1fr] items-start gap-3 py-1.5 text-[13px]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export default async function FeedbackDetail({ params }: { params: Promise<{ id: string; cid: string }> }) {
  const { id, cid: rawCid } = await params;
  const ref = decodeURIComponent(rawCid);
  const { project, user } = await getAccess(id);
  const db = await getDb();
  // Canonical URLs use the readable id (DEM-12, or just 12); old links with the internal id still work.
  const keyMatch = ref.match(/^(?:([a-z][a-z0-9]*)-)?(\d+)$/i);
  const [byId] = await db
    .select()
    .from(schema.comments)
    .where(and(eq(schema.comments.id, ref), eq(schema.comments.projectId, id)));
  const [byKey] =
    // Any prefix is accepted (the number is unique per project), so links survive identifier renames.
    !byId && keyMatch
      ? await db
          .select()
          .from(schema.comments)
          .where(and(eq(schema.comments.projectId, id), eq(schema.comments.number, Number(keyMatch[2]))))
      : [];
  const c = byId ?? byKey;
  if (!c) notFound();
  if (ref !== `${project.prefix}-${c.number}`) redirect(`/projects/${id}/feedback/${project.prefix}-${c.number}`);
  const cid = c.id;
  await markCommentSeen(user.id, cid); // opening it clears the "new" dot
  const replies = await db
    .select()
    .from(schema.replies)
    .where(eq(schema.replies.commentId, cid))
    .orderBy(asc(schema.replies.createdAt));
  const files = await attachmentsFor([cid]);
  const authorIds = [...new Set([c.authorId, ...replies.map((r) => r.authorId)].filter((x): x is string => !!x))];
  const photos = new Map(
    authorIds.length
      ? (
          await db
            .select({ id: schema.users.id, url: schema.users.avatarUrl })
            .from(schema.users)
            .where(inArray(schema.users.id, authorIds))
        ).map((u) => [u.id, u.url])
      : [],
  );
  const photo = (id: string | null) => (id ? (photos.get(id) ?? null) : null);

  const key = `${project.prefix}-${c.number}`;
  const permalink = `${(await getAppUrl()).url}/projects/${id}/feedback/${key}`;
  let onPage: string | null = null;
  try {
    const u = new URL(c.fullUrl);
    u.searchParams.set("fixes_thread", c.id); // the widget opens this thread on load
    onPage = u.toString();
  } catch {
    /* not a URL (e.g. an image/PDF review) */
  }
  const resolved = c.status === "resolved";

  const statusForm = (
    <form action={setStatus}>
      <input type="hidden" name="projectId" value={id} />
      <input type="hidden" name="commentId" value={c.id} />
      <input type="hidden" name="status" value={resolved ? "open" : "resolved"} />
      <button className={resolved ? button.outline : button.primary}>
        {resolved ? (
          <>
            <OpenStatusIcon size={13} /> Reopen
          </>
        ) : (
          <>
            <CheckIcon size={14} /> Mark resolved
          </>
        )}
      </button>
    </form>
  );

  return (
    <>
      <PanelHeader
        right={
          <div className="flex items-center gap-1">
          <FeedbackLinks id={key} link={permalink} onPage={onPage} />
          <form action={deleteComment}>
            <input type="hidden" name="projectId" value={id} />
            <input type="hidden" name="commentId" value={c.id} />
            <button className={button.danger} title="Delete feedback">
              <TrashIcon size={14} /> <span className="hidden sm:inline">Delete</span>
            </button>
          </form>
          </div>
        }
      >
        <Swatch name={project.name} hue={hue(project.id)} icon={project.icon} color={project.color} size={16} />
        <Link href={`/projects/${id}`} className="truncate text-[13px] text-muted-foreground hover:text-foreground">
          {project.name}
        </Link>
        <ChevronRightIcon size={13} className="shrink-0 text-muted-foreground" />
        <h1 className="font-mono text-[13px] font-medium">{key}</h1>
      </PanelHeader>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {/* Main column */}
        <div className="min-w-0 flex-1 lg:overflow-y-auto">
          <div className="mx-auto max-w-3xl px-6 py-8">
            <div className="flex items-start gap-3">
              <Avatar name={c.authorName} src={photo(c.authorId)} size={28} />
              <div className="min-w-0">
                <div className="text-[13px]">
                  <span className="font-medium">{c.authorName}</span>
                  <span className="ml-2 text-muted-foreground">{ago(c.createdAt)}</span>
                </div>
                {c.body && <p className="mt-1 text-lg leading-snug font-medium break-words whitespace-pre-wrap">{c.body}</p>}
                {c.meta?.change && <QuickChangeView change={c.meta.change} />}
                <Attachments files={files.byComment.get(cid) ?? []} />
              </div>
            </div>

            {c.screenshot ? (
              <a
                href={`/api/admin/screenshots/${c.id}`}
                target="_blank"
                className="mt-6 block overflow-hidden rounded-lg border border-border bg-muted"
                title="Open full screenshot"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/admin/screenshots/${c.id}`} alt={`Screenshot for ${key}`} className="w-full" />
              </a>
            ) : (
              <div className="mt-6 rounded-lg border border-dashed border-border px-4 py-8 text-center text-[13px] text-muted-foreground">
                No screenshot attached
              </div>
            )}

            <h2 className="mt-10 text-[13px] font-medium">Activity</h2>
            <ol className="mt-3 space-y-4 border-l border-border pl-5">
              <li className="relative text-[13px] text-muted-foreground">
                <span className="absolute top-1.5 -left-[23.5px] h-2 w-2 rounded-full bg-border" />
                <span className="font-medium text-foreground">{c.authorName}</span> pinned this on{" "}
                <span className="font-mono">{pathOf(c.pageUrl)}</span> · {ago(c.createdAt)}
              </li>
              {replies.map((r) => (
                <li key={r.id} className="relative">
                  <span className="absolute top-1.5 -left-[23.5px] h-2 w-2 rounded-full bg-muted-foreground/60" />
                  <div className="rounded-lg border border-border bg-card px-4 py-3">
                    <div className="flex items-center gap-2 text-[13px]">
                      <Avatar name={r.authorName} src={photo(r.authorId)} size={18} />
                      <span className="font-medium">{r.authorName}</span>
                      <span className="text-muted-foreground">{ago(r.createdAt)}</span>
                    </div>
                    {r.body && <p className="mt-1.5 text-sm break-words whitespace-pre-wrap">{r.body}</p>}
                    <Attachments files={files.byReply.get(r.id) ?? []} />
                  </div>
                </li>
              ))}
            </ol>

            <form action={addReply} className="mt-6 rounded-lg border border-input bg-transparent shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30">
              <input type="hidden" name="projectId" value={id} />
              <input type="hidden" name="commentId" value={c.id} />
              <textarea
                name="body"
                required
                rows={3}
                placeholder="Leave a reply…"
                className="block w-full resize-none bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground"
              />
              <div className="flex justify-end px-2 pb-2">
                <button className={`${button.primary} h-7`}>Reply</button>
              </div>
            </form>
          </div>
        </div>

        {/* Properties */}
        <aside className="shrink-0 border-t border-border px-5 py-5 lg:w-80 lg:overflow-y-auto lg:border-t-0 lg:border-l">
          <div className="mb-4">{statusForm}</div>
          <dl>
            {c.agentStatus === "working" && c.status === "open" && (
              <Prop label="AI">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-500" />
                  {project.agentName ?? "AI assistant"} is working on this{c.agentNote ? `: ${c.agentNote}` : ""}
                </span>
              </Prop>
            )}
            <Prop label="Status">
              <span className="inline-flex items-center gap-1.5">
                {resolved ? <ResolvedStatusIcon className="text-emerald-500" /> : <OpenStatusIcon className="text-muted-foreground" />}
                {resolved ? "Resolved" : "Open"}
              </span>
            </Prop>
            <Prop label="Reporter">
              <span className="inline-flex items-center gap-1.5">
                <Avatar name={c.authorName} src={photo(c.authorId)} size={18} />
                {c.authorName}
              </span>
            </Prop>
            <Prop label="Created">{shortDate(c.createdAt)}</Prop>
          </dl>
          <div className="my-4 border-t border-border" />
          <dl>
            <Prop label="Page">
              <a href={c.fullUrl} target="_blank" className="inline-flex items-center gap-1 font-mono text-xs hover:underline">
                {pathOf(c.fullUrl)} <ExternalLinkIcon size={11} className="text-muted-foreground" />
              </a>
            </Prop>
            {c.meta.elementText && (
              <Prop label="Element">
                <span className="line-clamp-2 text-muted-foreground">“{c.meta.elementText}”</span>
              </Prop>
            )}
            <Prop label="Selector">
              <code className="font-mono text-xs break-all text-muted-foreground">{c.selector}</code>
            </Prop>
          </dl>
          <div className="my-4 border-t border-border" />
          <dl>
            <Prop label="Browser">{browser(c.meta.userAgent)}</Prop>
            {c.meta.viewport && (
              <Prop label="Viewport">
                <span className="tabular-nums">
                  {c.meta.viewport.w} × {c.meta.viewport.h}
                  {c.meta.devicePixelRatio && c.meta.devicePixelRatio !== 1 ? ` @${c.meta.devicePixelRatio}x` : ""}
                </span>
              </Prop>
            )}
            {c.meta.scroll && (
              <Prop label="Scroll">
                <span className="tabular-nums">{Math.round(c.meta.scroll.y)}px</span>
              </Prop>
            )}
          </dl>
        </aside>
      </div>
    </>
  );
}
