import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireWidgetUser } from "@/lib/widget-auth";
import { mergePrefs } from "@/lib/preferences";
import { ApiError, handle, json, preflight, projectForKey } from "@/lib/widget-api";

export const OPTIONS = preflight;

// PATCH /api/widget/prefs  { key, prefs: Partial<Prefs> }  (Authorization: Bearer <widget token>)
// Saves the signed-in person's settings; the same ones the dashboard's Settings page edits.
export function PATCH(req: Request) {
  return handle(req, async () => {
    const b = await req.json().catch(() => {
      throw new ApiError(400, "Invalid JSON");
    });
    const project = await projectForKey(req, b.key);
    const user = await requireWidgetUser(req, project);
    const prefs = mergePrefs(user.prefs, b.prefs);
    const db = await getDb();
    await db.update(schema.users).set({ prefs }).where(eq(schema.users.id, user.id));
    return json(req, { prefs });
  });
}
