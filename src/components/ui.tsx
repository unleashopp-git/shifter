import type { ComponentProps, ReactNode } from "react";
import { he } from "@/messages/he";

const fieldBase =
  "border border-field rounded-[10px] px-3 text-[15px] bg-white outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-fill disabled:text-muted";

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] font-semibold">
        {label}
      </label>
      {children}
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </div>
  );
}

export function TextInput({ className = "", ...props }: ComponentProps<"input">) {
  return <input {...props} className={`h-11 ${fieldBase} ${className}`} />;
}

/** Email input per project conventions: LTR, no autocapitalize. */
export function EmailInput({ className = "", ...props }: ComponentProps<"input">) {
  return (
    <input
      type="email"
      inputMode="email"
      lang="en"
      dir="ltr"
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      {...props}
      className={`h-11 ${fieldBase} text-left ${className}`}
    />
  );
}

export function Card({ className = "", children, ...props }: ComponentProps<"section">) {
  return (
    <section {...props} className={`bg-white border border-line rounded-[14px] flex flex-col ${className}`}>
      {children}
    </section>
  );
}

export function PrimaryButton({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={`border-0 bg-brand text-white font-bold cursor-pointer hover:bg-brand-dark disabled:opacity-60 disabled:cursor-wait ${className}`}
    />
  );
}

export function Notice({ kind, children }: { kind: "ok" | "error"; children: ReactNode }) {
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={`m-0 rounded-[10px] px-3 py-2 text-sm ${kind === "ok" ? "bg-ok-bg text-ok" : "bg-[#FBEAEA] text-danger"}`}
    >
      {children}
    </p>
  );
}

export function ActionNotice({ state }: { state: { ok?: boolean; error?: string; message?: string } | undefined }) {
  if (!state) return null;
  if (state.error) return <Notice kind="error">{state.error}</Notice>;
  if (state.message) return <Notice kind="ok">{state.message}</Notice>;
  return null;
}

export function Loading() {
  return <div className="p-8 text-center text-muted text-sm">טוען…</div>;
}

export function CalendarLogo() {
  return (
    <div className="w-16 h-16 rounded-[18px] bg-hot flex items-center justify-center">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="3"></rect>
        <path d="M3 10h18M8 3v4M16 3v4M8 14h3M8 17h6"></path>
      </svg>
    </div>
  );
}

/** Brand gradient rectangle with the team name, for page headers. */
export function BrandName({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 font-extrabold ${className}`}>
      <span aria-hidden="true" className="bg-hot w-9 h-6 rounded-md shrink-0" />
      {he.app.name}
    </span>
  );
}
