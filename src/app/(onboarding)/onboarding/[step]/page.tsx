import { notFound, redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getAppUrl } from "@/lib/app-url";
import { currentWorkspace } from "@/lib/workspaces";
import { OnboardingStep } from "@/components/onboarding";
import { ONBOARDING_STEPS, type StepId } from "@/lib/onboarding";

/** The welcome steps after the workspace exists: /onboarding/welcome … /onboarding/done. */
export default async function OnboardingStepPage({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  if (!(ONBOARDING_STEPS as readonly string[]).includes(step)) notFound();
  const user = await requireUser();
  if (user.onboardedAt) redirect("/");
  const workspace = await currentWorkspace(user.id);
  if (!workspace) redirect("/onboarding");

  // The first project this person owns in the workspace (added on the "Add your site" step).
  const db = await getDb();
  const [project] = await db
    .select({ id: schema.projects.id, name: schema.projects.name, publicKey: schema.projects.publicKey })
    .from(schema.projects)
    .innerJoin(schema.projectMembers, eq(schema.projectMembers.projectId, schema.projects.id))
    .where(
      and(eq(schema.projects.workspaceId, workspace.id), eq(schema.projectMembers.userId, user.id), eq(schema.projectMembers.role, "owner")),
    )
    .orderBy(asc(schema.projects.createdAt))
    .limit(1);

  return (
    <OnboardingStep
      step={step as StepId}
      workspaceName={workspace.name}
      widgetSrc={`${(await getAppUrl()).url}/widget.js`}
      project={project ?? null}
      prefs={{ changelog: user.emailChangelog, tips: user.emailTips }}
    />
  );
}
