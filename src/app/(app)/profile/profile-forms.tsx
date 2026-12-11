"use client";

import { useActionState, type ReactNode } from "react";
import { ActionNotice } from "@/components/ui";
import type { Profile } from "@/lib/types";
import { he } from "@/messages/he";
import { changePassword, saveProfile } from "./actions";

const input =
  "h-[46px] border border-field rounded-[10px] px-3 text-base bg-white outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
const section = "bg-white border border-line rounded-[14px] p-4 flex flex-col";
const lbl = "text-[13px] font-semibold";

/** Details + notifications are saved together by the big "save" button; `children` (fixed hours) sits between them as in the design. */
export function ProfileForm({ profile, children }: { profile: Profile; children: ReactNode }) {
  const [state, action, pending] = useActionState(saveProfile, undefined);
  const t = he.profile;

  return (
    <form action={action} className="flex flex-col gap-3.5" id="profile-form">
      <section className={`${section} gap-3.5`}>
        <h2 className="m-0 text-base font-extrabold">{t.details}</h2>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pName" className={lbl}>{t.fullName}</label>
          <input id="pName" name="full_name" required defaultValue={profile.full_name} className={input} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pPhone" className={lbl}>{t.phone}</label>
          <input id="pPhone" name="phone" type="tel" inputMode="tel" dir="ltr" defaultValue={profile.phone ?? ""} className={`${input} text-left`} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pEmail" className={lbl}>{t.email}</label>
          <input
            id="pEmail"
            name="email"
            type="email"
            inputMode="email"
            lang="en"
            dir="ltr"
            autoCapitalize="off"
            required
            defaultValue={profile.email}
            className={`${input} text-left`}
          />
          <span className="text-xs text-muted">{t.emailHint}</span>
        </div>
      </section>

      <section className={`${section} gap-1.5`}>
        <h2 className="m-0 mb-1 text-base font-extrabold">{t.notifications}</h2>
        {(
          [
            ["notify_schedule_published", t.notifyPublished],
            ["notify_submission_reminder", t.notifyReminder],
            ["notify_manager_requests", t.notifyRequests],
          ] as const
        ).map(([name, text]) => (
          <label key={name} className="flex items-center gap-2.5 text-sm min-h-10">
            <input type="checkbox" name={name} defaultChecked={profile[name]} className="w-5 h-5 m-0 accent-brand" />
            {text}
          </label>
        ))}
      </section>

      {children}

      <ActionNotice state={state} />
      <button
        type="submit"
        disabled={pending}
        className="h-[52px] border-0 rounded-[14px] bg-brand text-white text-base font-bold cursor-pointer hover:bg-brand-dark disabled:opacity-60"
      >
        {t.save}
      </button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  const t = he.profile;
  return (
    <form action={action} className={`${section} gap-3`}>
      <h2 className="m-0 text-base font-extrabold">{t.passwordTitle}</h2>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="curPw" className={lbl}>{t.currentPassword}</label>
        <input id="curPw" name="current_password" type="password" autoComplete="current-password" dir="ltr" required className={input} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="nPw" className={lbl}>{t.newPassword}</label>
        <input id="nPw" name="new_password" type="password" autoComplete="new-password" dir="ltr" required minLength={8} className={input} />
        <span className="text-xs text-muted">{t.passwordRules}</span>
      </div>
      <ActionNotice state={state} />
      <button
        type="submit"
        disabled={pending}
        className="h-11 border border-brand rounded-[10px] bg-white text-brand text-sm font-bold cursor-pointer disabled:opacity-60"
      >
        {t.updatePassword}
      </button>
    </form>
  );
}
