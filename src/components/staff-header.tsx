import Link from "next/link";
import { firstName } from "@/lib/format";
import type { Profile } from "@/lib/types";
import { he } from "@/messages/he";

const navLink = "px-3.5 py-2 rounded-lg text-sm no-underline";

/** Desktop header for managers/admins. Only "users" exists in stage 1. */
export function StaffHeader({ profile, active }: { profile: Profile; active: "users" }) {
  const soon = [he.nav.weekly, he.nav.coverage];
  return (
    <header className="bg-white border-b border-line px-7 py-3.5 flex items-center gap-5 flex-wrap">
      <span className="font-extrabold text-lg">{he.app.headerTitle}</span>
      <nav className="flex gap-1 grow flex-wrap">
        {soon.map((label) => (
          <span key={label} aria-disabled="true" title={he.nav.soon} className={`${navLink} text-faint cursor-default`}>
            {label}
          </span>
        ))}
        <Link
          href="/users"
          aria-current={active === "users" ? "page" : undefined}
          className={`${navLink} bg-brand-soft !text-brand-dark font-bold`}
        >
          {he.nav.users}
        </Link>
        <span aria-disabled="true" title={he.nav.soon} className={`${navLink} text-faint cursor-default`}>
          {he.nav.settings}
        </span>
      </nav>
      <Link
        href="/profile"
        aria-label={he.nav.myProfile}
        className="w-9 h-9 rounded-full bg-ink !text-white font-bold flex items-center justify-center no-underline"
      >
        {firstName(profile.full_name).charAt(0) || "?"}
      </Link>
    </header>
  );
}
