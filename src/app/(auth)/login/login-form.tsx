"use client";

import { useActionState, useState } from "react";
import { ActionNotice, Notice } from "@/components/ui";
import { he } from "@/messages/he";
import { requestReset, signIn } from "../actions";

const card = "bg-white border border-line rounded-2xl p-5 flex flex-col gap-4";
const label = "text-sm font-semibold";
const input =
  "h-12 border border-field rounded-xl px-3.5 text-base text-left bg-white outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
const primary =
  "h-[52px] border-0 rounded-[14px] bg-brand text-white text-base font-bold cursor-pointer hover:bg-brand-dark disabled:opacity-60";
const link = "self-center border-0 bg-transparent text-brand text-sm font-semibold min-h-10 cursor-pointer";

export function LoginForm({ initialError, startInForgot }: { initialError?: string; startInForgot?: boolean }) {
  const [mode, setMode] = useState<"login" | "forgot">(startInForgot ? "forgot" : "login");
  const [showPw, setShowPw] = useState(false);
  const [loginState, loginAction, loginPending] = useActionState(signIn, undefined);
  const [resetState, resetAction, resetPending] = useActionState(requestReset, undefined);

  if (mode === "forgot") {
    return (
      <form action={resetAction} className={card}>
        <div className="flex flex-col gap-1">
          <span className="text-lg font-extrabold">{he.login.resetTitle}</span>
          <span className="text-sm text-muted leading-normal">{he.login.resetHint}</span>
        </div>
        {initialError && !resetState ? <Notice kind="error">{initialError}</Notice> : null}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="resetEmail" className={label}>
            {he.login.email}
          </label>
          <input
            id="resetEmail"
            name="email"
            type="email"
            inputMode="email"
            lang="en"
            dir="ltr"
            autoCapitalize="off"
            autoComplete="username"
            required
            placeholder="name@example.com"
            className={input}
          />
        </div>
        <ActionNotice state={resetState} />
        <button type="submit" disabled={resetPending} className={primary}>
          {he.login.resetSubmit}
        </button>
        <button type="button" onClick={() => setMode("login")} className={link}>
          {he.login.backToLogin}
        </button>
      </form>
    );
  }

  return (
    <form action={loginAction} className={card}>
      {initialError && !loginState ? <Notice kind="error">{initialError}</Notice> : null}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className={label}>
          {he.login.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          lang="en"
          dir="ltr"
          autoCapitalize="off"
          autoComplete="username"
          required
          placeholder="name@example.com"
          className={input}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className={label}>
          {he.login.password}
        </label>
        <div className="flex items-center border border-field rounded-xl bg-white ps-3.5 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
          <input
            id="password"
            name="password"
            type={showPw ? "text" : "password"}
            autoComplete="current-password"
            dir="ltr"
            required
            className="grow min-w-0 h-[46px] border-0 text-base text-left bg-transparent outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPw(!showPw)}
            className="h-[46px] px-3.5 border-0 bg-transparent text-brand text-[13px] font-semibold cursor-pointer"
          >
            {showPw ? he.login.hide : he.login.show}
          </button>
        </div>
      </div>
      <label className="flex items-center gap-2.5 text-sm min-h-8">
        <input type="checkbox" name="remember" defaultChecked className="w-5 h-5 m-0 accent-brand" />
        {he.login.remember}
      </label>
      <ActionNotice state={loginState} />
      <button type="submit" disabled={loginPending} className={primary}>
        {he.login.submit}
      </button>
      <button type="button" onClick={() => setMode("forgot")} className={link}>
        {he.login.forgot}
      </button>
    </form>
  );
}
