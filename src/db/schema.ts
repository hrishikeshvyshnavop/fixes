import { pgTable, text, timestamp, jsonb, real, index, integer, primaryKey, boolean } from "drizzle-orm/pg-core";
import type { Prefs } from "../lib/preferences";

// A team's shared space. Projects belong to one; people join it by creating it or accepting a
// project invite. Created during onboarding.
export const workspaces = pgTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  // URL-safe handle, unique across this Fixes server.
  slug: text("slug").notNull().unique(),
  // Answer from the create-workspace form (optional).
  companySize: text("company_size"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const projects = pgTable("projects", {
  id: text("id").primaryKey(),
  // null only for projects from before workspaces (adopted by their owner's workspace).
  workspaceId: text("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }),
  // "Anyone with the link can join": the secret in the join link. null = link sharing off.
  joinToken: text("join_token"),
  name: text("name").notNull(),
  // Short identifier used in feedback ids (DEM-12). Stable across renames.
  prefix: text("prefix").notNull(),
  // "lucide:<id>" or "emoji:<char>"; null = letter badge.
  icon: text("icon"),
  color: text("color"), // #rrggbb
  summary: text("summary").notNull().default(""),
  description: text("description").notNull().default(""),
  // website | webapp | mobile | image | pdf
  type: text("type").notNull().default("website"),
  // Install health (written by the public widget API).
  widgetSeenAt: timestamp("widget_seen_at", { withTimezone: true }),
  // Last time an AI assistant watched or worked on this project's feedback over MCP, and which one.
  agentSeenAt: timestamp("agent_seen_at", { withTimezone: true }),
  agentName: text("agent_name"),
  widgetSeenUrl: text("widget_seen_url"),
  widgetBlockedAt: timestamp("widget_blocked_at", { withTimezone: true }),
  widgetBlockedOrigin: text("widget_blocked_origin"),
  // Public key embedded in the widget script tag. Not a secret.
  publicKey: text("public_key").notNull().unique(),
  // Comma-separated list of origins allowed to post feedback. Empty = any origin.
  allowedOrigins: text("allowed_origins").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CommentMeta = {
  userAgent?: string;
  viewport?: { w: number; h: number };
  scroll?: { x: number; y: number };
  devicePixelRatio?: number;
  elementText?: string;
  /** Short description of the picked element, e.g. "button.cta" (shown in the thread). */
  element?: string;
  /** Text the person selected on the page when starting the comment. */
  quote?: string;
  /** Size (px) of the dragged-out area the comment is on; its top-left is the pin's anchor point. */
  area?: { w: number; h: number };
  /** A quick edit made on the page: new text for an element, or a request to remove it. */
  change?: QuickChange;
};

export type QuickChange = { kind: "text"; before: string; after: string } | { kind: "delete"; text?: string };

export const comments = pgTable(
  "comments",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    // Per-project sequence shown as e.g. DEM-12.
    number: integer("number").notNull(),
    // Normalised page URL (origin + pathname) used to show pins on the right page.
    pageUrl: text("page_url").notNull(),
    fullUrl: text("full_url").notNull(),
    // CSS selector of the element the pin is attached to, plus offset within it (0..1).
    selector: text("selector").notNull(),
    offsetX: real("offset_x").notNull(),
    offsetY: real("offset_y").notNull(),
    // Fallback document position (px) when the selector no longer matches.
    pageX: real("page_x").notNull(),
    pageY: real("page_y").notNull(),
    body: text("body").notNull(),
    authorName: text("author_name").notNull(),
    // Signed-in widget user who wrote it (null for comments from before widget sign-in).
    authorId: text("author_id"),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    status: text("status", { enum: ["open", "resolved"] }).notNull().default("open"),
    // 0 = P0 (urgent) … 3 = P3 (low). Shown on the widget's pins.
    priority: integer("priority").notNull().default(2),
    screenshot: text("screenshot"), // JPEG data URL (MVP: stored inline)
    // Set by an AI assistant over MCP while it works on this item ("working"), with a short note.
    agentStatus: text("agent_status", { enum: ["working"] }),
    agentNote: text("agent_note"),
    agentAt: timestamp("agent_at", { withTimezone: true }),
    meta: jsonb("meta").$type<CommentMeta>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("comments_project_page_idx").on(t.projectId, t.pageUrl)],
);

export const replies = pgTable(
  "replies",
  {
    id: text("id").primaryKey(),
    commentId: text("comment_id")
      .notNull()
      .references(() => comments.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    authorName: text("author_name").notNull(),
    authorId: text("author_id"),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("replies_comment_idx").on(t.commentId)],
);

// Files attached to a comment or a reply. Uploaded first (comment_id null, owned by the uploader),
// then linked when the comment/reply is posted. Bytes live in their own table row, like avatars,
// so listing threads never loads them.
export const attachments = pgTable(
  "attachments",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    commentId: text("comment_id").references(() => comments.id, { onDelete: "cascade" }),
    // Set when it belongs to a reply rather than the comment itself.
    replyId: text("reply_id").references(() => replies.id, { onDelete: "cascade" }),
    uploaderId: text("uploader_id").notNull(),
    name: text("name").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    data: text("data").notNull(), // base64
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("attachments_comment_idx").on(t.commentId)],
);

// "Commit" / "Push" requests sent from the widget toolbar to the team's AI coding assistant. The
// assistant picks them up over MCP (list_agent_requests) and reports back (complete_agent_request).
export const agentRequests = pgTable(
  "agent_requests",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    authorName: text("author_name").notNull(),
    action: text("action", { enum: ["commit", "push", "commit_push"] }).notNull(),
    // Optional note from the requester, e.g. a commit message.
    message: text("message").notNull().default(""),
    status: text("status", { enum: ["pending", "in_progress", "done", "failed"] }).notNull().default("pending"),
    // What the assistant reported (commit hash, push target, or the error).
    result: text("result"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("agent_requests_project_idx").on(t.projectId, t.status)],
);

export type AttachmentInfo = { id: string; name: string; mime: string; size: number };

// Mirror of Neon Auth users (same id). Credentials and sessions live in Neon Auth.
// Legacy password_hash / google_sub columns and the sessions table remain in the database but are unused.
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(), // stored lower-cased
  name: text("name").notNull(),
  // Ready-to-use image URL: an uploaded photo (/api/avatars/<id>?v=…) or the Google profile photo. Null → initials.
  avatarUrl: text("avatar_url"),
  // What they do (asked when creating a workspace): designer, engineer, …
  jobRole: text("job_role"),
  // Finished the welcome steps. null → the app sends them to /onboarding first.
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
  // Email preferences chosen during onboarding.
  emailChangelog: boolean("email_changelog").notNull().default(false),
  emailTips: boolean("email_tips").notNull().default(false),
  // Settings shared by the dashboard and the widget on every site (see lib/preferences).
  prefs: jsonb("prefs").$type<Partial<Prefs>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Uploaded profile photos, kept out of `users` so loading a user never pulls image bytes.
export const userAvatars = pgTable("user_avatars", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  mime: text("mime").notNull(),
  data: text("data").notNull(), // base64
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Role = "owner" | "member";

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["owner", "member"] }).notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.userId] }), index("workspace_members_user_idx").on(t.userId)],
);

export const projectMembers = pgTable(
  "project_members",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["owner", "member"] }).notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.userId] })],
);

export const invites = pgTable("invites", {
  id: text("id").primaryKey(),
  tokenHash: text("token_hash").notNull().unique(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: text("role", { enum: ["owner", "member"] }).notNull().default("member"),
  invitedBy: text("invited_by").references(() => users.id, { onDelete: "set null" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Personal access tokens for the MCP server. Only the sha256 is stored; the token is shown once.
export const apiTokens = pgTable(
  "api_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    // First characters of the token ("fx_ab12…"), so people can tell tokens apart.
    hint: text("hint").notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("api_tokens_user_idx").on(t.userId)],
);

// Widget sign-in. The Google sign-in popup creates a pending row keyed by a one-time nonce the
// widget generated; the widget then claims it, which swaps the nonce for a bearer token.
// Only sha256 hashes are stored. Rows are bound to one project and the site origin that asked.
export const widgetSessions = pgTable(
  "widget_sessions",
  {
    id: text("id").primaryKey(),
    nonceHash: text("nonce_hash").unique(),
    tokenHash: text("token_hash").unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    origin: text("origin").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("widget_sessions_user_idx").on(t.userId)],
);

// Emoji reactions on a comment or a reply (target_id). comment_id is the thread, for cascade.
export const reactions = pgTable(
  "reactions",
  {
    commentId: text("comment_id")
      .notNull()
      .references(() => comments.id, { onDelete: "cascade" }),
    targetId: text("target_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    emoji: text("emoji").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.targetId, t.userId, t.emoji] }), index("reactions_comment_idx").on(t.commentId)],
);

// When each user last opened each feedback item in the dashboard (drives "new" vs "opened").
export const commentViews = pgTable(
  "comment_views",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    commentId: text("comment_id")
      .notNull()
      .references(() => comments.id, { onDelete: "cascade" }),
    seenAt: timestamp("seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.commentId] })],
);

export type User = typeof users.$inferSelect;
export type ApiToken = typeof apiTokens.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Workspace = typeof workspaces.$inferSelect;
export type Comment = typeof comments.$inferSelect;
export type Reply = typeof replies.$inferSelect;
