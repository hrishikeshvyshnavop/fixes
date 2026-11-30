import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getAppUrl } from "@/lib/app-url";
import { currentWorkspace } from "@/lib/workspaces";
import { WorkspaceForm } from "@/components/onboarding";

/** Step one for a new account: create the workspace. */
export default async function CreateWorkspacePage() {
  const user = await requireUser();
  if (user.onboardedAt) redirect("/");
  if (await currentWorkspace(user.id)) redirect("/onboarding/welcome");
  const host = new URL((await getAppUrl()).url).host;
  return <WorkspaceForm host={host} />;
}
