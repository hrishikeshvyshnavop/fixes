import "server-only";
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

// Idempotent bootstrap. Keeps the MVP free of a migration step; swap for
// drizzle-kit migrations once the schema starts changing in production.
const BOOTSTRAP = `
CREATE TABLE IF NOT EXISTS projects (
  id text PRIMARY KEY,
  name text NOT NULL,
  public_key text NOT NULL UNIQUE,
  allowed_origins text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS comments (
  id text PRIMARY KEY,
  project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  page_url text NOT NULL,
  full_url text NOT NULL,
  selector text NOT NULL,
  offset_x real NOT NULL,
  offset_y real NOT NULL,
  page_x real NOT NULL,
  page_y real NOT NULL,
  body text NOT NULL,
  author_name text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  screenshot text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS comments_project_page_idx ON comments(project_id, page_url);
CREATE TABLE IF NOT EXISTS replies (
  id text PRIMARY KEY,
  comment_id text NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  body text NOT NULL,
  author_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS replies_comment_idx ON replies(comment_id);
ALTER TABLE comments ADD COLUMN IF NOT EXISTS number integer;
UPDATE comments c SET number = s.rn
  FROM (SELECT id, row_number() OVER (PARTITION BY project_id ORDER BY created_at) AS rn FROM comments) s
  WHERE c.id = s.id AND c.number IS NULL;
ALTER TABLE comments ALTER COLUMN number SET NOT NULL;

-- Stable short identifier (DEM in DEM-12), decoupled from the editable name.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS prefix text;
INSERT INTO projects (id, name, public_key, prefix) VALUES ('demo', 'Demo site', 'pk_demo', 'DEM')
  ON CONFLICT (id) DO NOTHING;
UPDATE projects
  SET prefix = coalesce(nullif(upper(left(regexp_replace(name, '[^a-zA-Z]', '', 'g'), 3)), ''), 'FB')
  WHERE prefix IS NULL;
ALTER TABLE projects ALTER COLUMN prefix SET NOT NULL;

-- Project appearance and brief.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS icon text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS color text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS summary text NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'website';

-- Install health: last time the widget checked in, and the last origin it was refused on.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS widget_seen_at timestamptz;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS widget_seen_url text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS widget_blocked_at timestamptz;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS widget_blocked_origin text;

-- Accounts, sessions, project membership, invites.
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY, -- sha256 of the cookie token; the raw token is never stored
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE TABLE IF NOT EXISTS project_members (
  project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, user_id)
);
CREATE INDEX IF NOT EXISTS project_members_user_idx ON project_members(user_id);
CREATE TABLE IF NOT EXISTS invites (
  id text PRIMARY KEY,
  token_hash text NOT NULL UNIQUE, -- sha256 of the link token
  project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'member',
  invited_by text REFERENCES users(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invites_project_idx ON invites(project_id);

-- Google sign-in: accounts may have no password, and are linked by Google's stable user id.
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub text;
CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_idx ON users(google_sub) WHERE google_sub IS NOT NULL;

-- MCP server personal access tokens (sha256 only).
CREATE TABLE IF NOT EXISTS api_tokens (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  hint text NOT NULL,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS api_tokens_user_idx ON api_tokens(user_id);

-- Widget sign-in (Google, invited project members only).
ALTER TABLE comments ADD COLUMN IF NOT EXISTS author_id text;
ALTER TABLE replies ADD COLUMN IF NOT EXISTS author_id text;
CREATE TABLE IF NOT EXISTS widget_sessions (
  id text PRIMARY KEY,
  nonce_hash text UNIQUE, -- sha256 of the one-time nonce, cleared once claimed
  token_hash text UNIQUE, -- sha256 of the bearer token, set when claimed
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  origin text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS widget_sessions_user_idx ON widget_sessions(user_id);

-- Widget threads: edits and emoji reactions.
ALTER TABLE comments ADD COLUMN IF NOT EXISTS edited_at timestamptz;
ALTER TABLE replies ADD COLUMN IF NOT EXISTS edited_at timestamptz;
CREATE TABLE IF NOT EXISTS reactions (
  comment_id text NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  target_id text NOT NULL, -- the comment or reply reacted to
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (target_id, user_id, emoji)
);
CREATE INDEX IF NOT EXISTS reactions_comment_idx ON reactions(comment_id);

-- Comment priority: 0 = P0 (urgent) … 3 = P3 (low).
ALTER TABLE comments ADD COLUMN IF NOT EXISTS priority integer NOT NULL DEFAULT 2;

-- "Anyone with the link can join" (null = off).
ALTER TABLE projects ADD COLUMN IF NOT EXISTS join_token text;

-- Dashboard read state: when each user last opened each feedback item.
CREATE TABLE IF NOT EXISTS comment_views (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  comment_id text NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, comment_id)
);

-- Profile photos.
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url text;
CREATE TABLE IF NOT EXISTS user_avatars (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mime text NOT NULL,
  data text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Workspaces: projects belong to one; onboarding creates it.
CREATE TABLE IF NOT EXISTS workspaces (
  id text PRIMARY KEY,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  company_size text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS workspace_members (
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);
CREATE INDEX IF NOT EXISTS workspace_members_user_idx ON workspace_members(user_id);
ALTER TABLE projects ADD COLUMN IF NOT EXISTS workspace_id text REFERENCES workspaces(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS projects_workspace_idx ON projects(workspace_id);
ALTER TABLE users ADD COLUMN IF NOT EXISTS job_role text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_changelog boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_tips boolean NOT NULL DEFAULT false;
-- Settings shared by the dashboard and the widget (theme, shortcuts, …).
ALTER TABLE users ADD COLUMN IF NOT EXISTS prefs jsonb NOT NULL DEFAULT '{}'::jsonb;
-- AI assistants working on feedback live over MCP.
ALTER TABLE comments ADD COLUMN IF NOT EXISTS agent_status text;
ALTER TABLE comments ADD COLUMN IF NOT EXISTS agent_note text;
ALTER TABLE comments ADD COLUMN IF NOT EXISTS agent_at timestamptz;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS agent_seen_at timestamptz;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS agent_name text;
-- Files attached to comments and replies.
CREATE TABLE IF NOT EXISTS attachments (
  id text PRIMARY KEY,
  project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  comment_id text REFERENCES comments(id) ON DELETE CASCADE,
  reply_id text REFERENCES replies(id) ON DELETE CASCADE,
  uploader_id text NOT NULL,
  name text NOT NULL,
  mime text NOT NULL,
  size integer NOT NULL,
  data text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS attachments_comment_idx ON attachments(comment_id);
-- Commit / push requests from the widget to the AI assistant (picked up over MCP).
CREATE TABLE IF NOT EXISTS agent_requests (
  id text PRIMARY KEY,
  project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  author_name text NOT NULL,
  action text NOT NULL,
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  result text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_requests_project_idx ON agent_requests(project_id, status);
-- One-time, when onboarding ships: people who already use Fixes skip it, and each existing
-- project owner gets a workspace holding the projects they own.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'onboarded_at') THEN
    ALTER TABLE users ADD COLUMN onboarded_at timestamptz;
    UPDATE users SET onboarded_at = now();
    INSERT INTO workspaces (id, name, slug, created_by)
      SELECT 'ws_' || u.id, coalesce(nullif(split_part(u.name, ' ', 1), ''), 'My') || chr(39) || 's workspace',
             'ws-' || substr(md5(u.id), 1, 10), u.id
      FROM users u
      WHERE EXISTS (SELECT 1 FROM project_members pm WHERE pm.user_id = u.id AND pm.role = 'owner')
      ON CONFLICT DO NOTHING;
    INSERT INTO workspace_members (workspace_id, user_id, role)
      SELECT w.id, w.created_by, 'owner' FROM workspaces w WHERE w.id = 'ws_' || w.created_by
      ON CONFLICT DO NOTHING;
    UPDATE projects p SET workspace_id = (
      SELECT 'ws_' || pm.user_id FROM project_members pm
      WHERE pm.project_id = p.id AND pm.role = 'owner' ORDER BY pm.created_at LIMIT 1
    ) WHERE p.workspace_id IS NULL;
    -- Everyone else on those projects joins the workspace as a member.
    INSERT INTO workspace_members (workspace_id, user_id, role)
      SELECT DISTINCT p.workspace_id, pm.user_id, 'member'
      FROM project_members pm JOIN projects p ON p.id = pm.project_id
      WHERE p.workspace_id IS NOT NULL
      ON CONFLICT DO NOTHING;
  END IF;
END $$;
`;

type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

type Conn = { db: DB; exec: (sql: string) => Promise<unknown> };

async function connect(): Promise<Conn> {
  if (process.env.DATABASE_URL) {
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    return { db: drizzle(pool, { schema }) as unknown as DB, exec: (s) => pool.query(s) };
  }
  // Local dev: embedded Postgres (WASM), persisted to ./.pglite
  const { drizzle } = await import("drizzle-orm/pglite");
  const { PGlite } = await import("@electric-sql/pglite");
  const client = new PGlite(process.env.PGLITE_DIR ?? "./.pglite");
  return { db: drizzle(client, { schema }) as unknown as DB, exec: (s) => client.exec(s) };
}

// Survive Next.js dev hot reloads (one connection / PGlite instance per process). The bootstrap
// re-runs whenever its SQL changes, so a running dev server picks up new columns and tables.
const g = globalThis as unknown as { __conn?: Promise<Conn>; __ready?: Promise<DB>; __bootSql?: string };

export function getDb(): Promise<DB> {
  g.__conn ??= connect();
  if (!g.__ready || g.__bootSql !== BOOTSTRAP) {
    g.__bootSql = BOOTSTRAP;
    g.__ready = g.__conn
      .then(async (c) => {
        await c.exec(BOOTSTRAP);
        return c.db;
      })
      .catch((e) => {
        g.__bootSql = undefined; // retry on the next call
        throw e;
      });
  }
  return g.__ready;
}

export { schema, sql };
