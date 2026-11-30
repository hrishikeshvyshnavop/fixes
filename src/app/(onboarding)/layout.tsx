import { logout } from "@/app/auth-actions";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Full-screen, chrome-free shell for creating a workspace and the welcome steps.
export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="relative flex min-h-dvh flex-col bg-background">
      <header className="flex items-start justify-between px-6 py-5 text-[13px]">
        <form action={logout}>
          <button className="text-muted-foreground hover:text-foreground">Log out</button>
        </form>
        <div className="text-right">
          <div className="text-xs text-muted-foreground">Logged in as</div>
          <div className="font-medium">{user.email}</div>
        </div>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-4 pb-16">{children}</main>
    </div>
  );
}
