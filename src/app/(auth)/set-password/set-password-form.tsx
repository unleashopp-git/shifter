"use client";

import { useActionState, useState } from "react";
import { ActionNotice } from "@/components/ui";
import { passwordChecks } from "@/lib/format";
import { he } from "@/messages/he";
import { setPassword } from "../actions";

const input =
  "h-12 border border-field rounded-xl px-3.5 text-base text-left bg-white outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

function Rule({ ok, children }: { ok: boolean; children: string }) {
  return (
    <li className={`flex items-center gap-2 ${ok ? "text-ok-strong" : "text-muted"}`}>
      {ok ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1F6B3A" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
          <path d="M5 12l5 5 9-10"></path>
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9AA1AD" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="8"></circle>
        </svg>
      )}
      {children}
    </li>
  );
}

export function SetPasswordForm({ email }: { email: string }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [state, action, pending] = useActionState(setPassword, undefined);
  const c = passwordChecks(pw, pw2);
  const t = he.setPassword;

  return (
    <form action={action} className="bg-white border border-line rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="inviteEmail" className="text-sm font-semibold">
          {t.email}
        </label>
        <input
          id="inviteEmail"
          type="email"
          lang="en"
          dir="ltr"
          value={email}
          readOnly
          autoComplete="username"
          className="h-12 border border-line rounded-xl px-3.5 text-base text-left bg-page text-muted"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="newPw" className="text-sm font-semibold">
          {t.newPassword}
        </label>
        <input id="newPw" name="password" type="password" dir="ltr" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)} className={input} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="newPw2" className="text-sm font-semibold">
          {t.confirm}
        </label>
        <input id="newPw2" name="confirm" type="password" dir="ltr" autoComplete="new-password" required value={pw2} onChange={(e) => setPw2(e.target.value)} className={input} />
      </div>
      <ul className="list-none m-0 p-0 flex flex-col gap-1.5 text-[13px]" aria-live="polite">
        <Rule ok={c.length}>{t.ruleLength}</Rule>
        <Rule ok={c.mix}>{t.ruleMix}</Rule>
        <Rule ok={c.match}>{t.ruleMatch}</Rule>
      </ul>
      <ActionNotice state={state} />
      <button
        type="submit"
        disabled={pending || !(c.length && c.mix && c.match)}
        className="h-[52px] border-0 rounded-[14px] bg-brand text-white text-base font-bold cursor-pointer hover:bg-brand-dark disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {t.submit}
      </button>
    </form>
  );
}
