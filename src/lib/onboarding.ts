// Shared by the onboarding pages (server) and their forms (client).

/** The welcome steps after the workspace is created, in order. One dot each. */
export const ONBOARDING_STEPS = ["welcome", "theme", "shortcuts", "install", "invite", "updates", "done"] as const;
export type StepId = (typeof ONBOARDING_STEPS)[number];

export const COMPANY_SIZES = ["Just me", "2–5", "6–25", "26–100", "101–500", "500+"] as const;
export const JOB_ROLES = ["Designer", "Engineer", "Product manager", "Founder", "Marketing", "QA", "Other"] as const;

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

/** "Acme Design Co." → "acme-design-co" */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}
