import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getUser, safeNext } from "@/lib/auth";

// Google can send back two errors (?error=google_failed&error=account_not_linked): show the most specific one.
const pickError = (v: string | string[] | undefined) => (Array.isArray(v) ? v[v.length - 1] : v);

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string | string[] }> }) {
  const { next, error } = await searchParams;
  if (await getUser()) redirect(safeNext(next));
  return <AuthForm mode="login" next={next ? safeNext(next) : undefined} error={pickError(error)} />;
}
