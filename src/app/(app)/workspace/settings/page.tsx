import { redirect } from "next/navigation";

// Profile moved into the global Settings page.
export default function WorkspaceSettings() {
  redirect("/settings/profile");
}
