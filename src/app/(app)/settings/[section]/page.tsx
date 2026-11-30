import { notFound } from "next/navigation";
import Link from "next/link";
import { requireUser, isUploadedAvatar } from "@/lib/auth";
import { logout } from "@/app/auth-actions";
import { normalizePrefs } from "@/lib/preferences";
import { COMPANY_SIZES, JOB_ROLES, currentWorkspace } from "@/lib/workspaces";
import { AccountForm } from "@/components/account-form";
import { AvatarUpload } from "@/components/avatar-upload";
import { button } from "@/components/styles";
import {
  EmailSettings,
  JobRoleSelect,
  PreferencesForm,
  SettingRow,
  SettingsCard,
  SettingsTitle,
  WorkspaceForm,
} from "@/components/settings-ui";
import { SETTINGS_SECTIONS, type SectionId } from "@/lib/settings-sections";

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const s = SETTINGS_SECTIONS.find((x) => x.id === section);
  return { title: s ? `${s.label} · Settings` : "Settings" };
}

export default async function SettingsSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!SETTINGS_SECTIONS.some((s) => s.id === section)) notFound();
  const user = await requireUser();

  switch (section as SectionId) {
    case "profile":
      return (
        <div className="space-y-5">
          <SettingsTitle title="Profile">Your name and photo are shown on comments, replies and member lists.</SettingsTitle>
          <SettingsCard title="Photo and name">
            <div className="space-y-5 px-5 py-4">
              <AvatarUpload name={user.name} src={user.avatarUrl} uploaded={isUploadedAvatar(user.avatarUrl)} />
              <AccountForm name={user.name} email={user.email} />
            </div>
          </SettingsCard>
          <SettingsCard title="About you">
            <SettingRow label="Role" description="Helps teammates know who to ask." htmlFor="job-role">
              <JobRoleSelect value={user.jobRole} roles={JOB_ROLES} />
            </SettingRow>
          </SettingsCard>
        </div>
      );

    case "preferences":
      return (
        <>
          <SettingsTitle title="Preferences">How Fixes looks and behaves for you, here and in the toolbar on your sites.</SettingsTitle>
          <PreferencesForm initial={normalizePrefs(user.prefs)} />
        </>
      );

    case "notifications":
      return (
        <>
          <SettingsTitle title="Notifications">Choose what Fixes emails you about.</SettingsTitle>
          <EmailSettings changelog={user.emailChangelog} tips={user.emailTips} />
        </>
      );

    case "security":
      return (
        <div className="space-y-5">
          <SettingsTitle title="Sign-in & security">How you sign in to this Fixes server.</SettingsTitle>
          <SettingsCard
            title="Sign-in methods"
            footer="Sign-in is handled by Neon Auth. Manage providers, email settings and trusted domains in the Neon Console → Auth."
          >
            <SettingRow label="Email and password" description={user.email}>
              <span className="text-[13px] text-emerald-500">On</span>
            </SettingRow>
            <SettingRow label="Google" description="Also used to sign in to the toolbar on your sites.">
              <span className="text-[13px] text-emerald-500">On</span>
            </SettingRow>
            <SettingRow label="SAML SSO · Passkeys">
              <span className="text-[13px] text-muted-foreground">Not available yet</span>
            </SettingRow>
          </SettingsCard>
          <SettingsCard title="Session">
            <SettingRow label="Sign out" description="Signs you out of the dashboard in this browser.">
              <form action={logout}>
                <button className={button.outline}>Sign out</button>
              </form>
            </SettingRow>
          </SettingsCard>
        </div>
      );

    case "workspace": {
      const ws = await currentWorkspace(user.id);
      return (
        <div className="space-y-5">
          <SettingsTitle title="Workspace">Your team&apos;s shared space. Every project belongs to it.</SettingsTitle>
          {ws ? (
            <>
              <WorkspaceForm name={ws.name} slug={ws.slug} companySize={ws.companySize} sizes={COMPANY_SIZES} canEdit={ws.role === "owner"} />
              <SettingsCard title="People">
                <SettingRow label="Members" description="Invite people and manage who has access.">
                  <Link href="/workspace/members" className={button.outline}>
                    Manage members
                  </Link>
                </SettingRow>
              </SettingsCard>
            </>
          ) : (
            <SettingsCard title="No workspace yet">
              <SettingRow label="Create a workspace" description="Set one up to group your projects and invite your team.">
                <Link href="/onboarding" className={button.primary}>
                  Create workspace
                </Link>
              </SettingRow>
            </SettingsCard>
          )}
        </div>
      );
    }
  }
}
