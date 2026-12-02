"use client";

import { useActionState, useState } from "react";
import { resendInvite, type ResendState } from "@/app/actions";
import { button } from "@/components/styles";

/** "Resend" on a pending invite: emails a fresh link (or offers to copy it when email isn't set up). */
export function ResendInvite({ projectId, inviteId, email }: { projectId: string; inviteId: string; email: string }) {
  const [state, action, pending] = useActionState<ResendState, FormData>(resendInvite, undefined);
  const [copied, setCopied] = useState(false);
  return (
    <form action={action} className="flex items-center gap-2 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="inviteId" value={inviteId} />
      {state?.error && <span className="text-xs text-destructive">{state.error}</span>}
      {state?.link ? (
        <button
          type="button"
          className={`${button.outline} h-7`}
          title={state.ok}
          onClick={() => navigator.clipboard.writeText(state.link!).then(() => setCopied(true))}
        >
          {copied ? "Copied" : "Copy new link"}
        </button>
      ) : (
        <button className={`${button.ghost} h-7`} disabled={pending} title={`Email ${email} a new invite link (the old one stops working)`}>
          {pending ? "Sending…" : state?.ok === "Sent" ? "Sent" : "Resend"}
        </button>
      )}
    </form>
  );
}
