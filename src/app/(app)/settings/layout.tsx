import { Settings } from "lucide-react";
import { PanelHeader } from "@/components/feedback";
import { SettingsNav } from "@/components/settings-ui";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PanelHeader>
        <span className="text-muted-foreground">
          <Settings size={15} />
        </span>
        <h1 className="text-[13px] font-medium">Settings</h1>
      </PanelHeader>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <SettingsNav />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-2xl px-6 py-10">{children}</div>
        </div>
      </div>
    </>
  );
}
