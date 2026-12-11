"use client";

import { useActionState, useEffect, useRef } from "react";
import { ActionNotice } from "@/components/ui";
import type { Role } from "@/lib/types";
import { he } from "@/messages/he";
import { inviteUser } from "./actions";

const input =
  "h-11 border border-field rounded-[10px] px-3 text-[15px] bg-white outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

export function InvitePanel({ canInviteStaff }: { canInviteStaff: boolean }) {
  const [state, action, pending] = useActionState(inviteUser, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const t = he.users;
  const roles: Role[] = canInviteStaff ? ["rep", "manager", "admin"] : ["rep"];

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <aside className="flex-[1_1_320px] min-w-[280px] bg-white border-2 border-brand rounded-[14px] p-[18px]">
      <form ref={formRef} action={action} className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-0.5">
          <h2 className="m-0 text-[17px] font-extrabold">{t.inviteTitle}</h2>
          <span className="text-[13px] text-muted">{t.inviteHint}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="invName" className="text-[13px] font-semibold">{t.inviteName}</label>
          <input id="invName" name="full_name" required placeholder={t.inviteNamePlaceholder} className={input} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="invEmail" className="text-[13px] font-semibold">{t.inviteEmail}</label>
          <input
            id="invEmail"
            name="email"
            type="email"
            inputMode="email"
            lang="en"
            dir="ltr"
            autoCapitalize="off"
            required
            placeholder="name@example.com"
            className={`${input} text-left`}
          />
        </div>
        <fieldset className="border-0 m-0 p-0 flex flex-col gap-2">
          <legend className="text-[13px] font-semibold p-0 mb-1.5">{t.inviteRole}</legend>
          {roles.map((r) => (
            <label key={r} className="flex items-center gap-2.5 text-sm min-h-9">
              <input type="radio" name="role" value={r} defaultChecked={r === "rep"} className="w-[18px] h-[18px] m-0 accent-brand" />
              {he.roles[r]}
            </label>
          ))}
        </fieldset>
        <span className="text-xs text-muted">{t.inviteNote}</span>
        <ActionNotice state={state} />
        <button
          type="submit"
          disabled={pending}
          className="h-12 border-0 rounded-xl bg-brand text-white text-[15px] font-bold cursor-pointer hover:bg-brand-dark disabled:opacity-60"
        >
          {t.inviteSubmit}
        </button>
      </form>
    </aside>
  );
}
