// The Settings page's sections, in nav order. Shared by the server page and the client nav.
import { Bell, Building2, CircleUser, KeyRound, SlidersHorizontal } from "lucide-react";

export const SETTINGS_SECTIONS = [
  { id: "profile", label: "Profile", group: "Account", Icon: CircleUser },
  { id: "preferences", label: "Preferences", group: "Account", Icon: SlidersHorizontal },
  { id: "notifications", label: "Notifications", group: "Account", Icon: Bell },
  { id: "security", label: "Sign-in & security", group: "Account", Icon: KeyRound },
  { id: "workspace", label: "General", group: "Workspace", Icon: Building2 },
] as const;

export type SectionId = (typeof SETTINGS_SECTIONS)[number]["id"];
