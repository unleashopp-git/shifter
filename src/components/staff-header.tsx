import Link from "next/link";
import { BrandName } from "@/components/ui";
import { firstName } from "@/lib/format";
import type { Profile } from "@/lib/types";
import { he } from "@/messages/he";

const navLink = "px-3.5 py-2 rounded-lg text-sm no-underline";
const on = `${navLink} bg-brand-soft !text-brand-dark font-bold`;
const off = `${navLink} !text-muted hover:bg-fill`;

export type StaffSection = "board" | "coverage" | "users" | "settings";

/** Desktop header for managers/admins. */
export function StaffHeader({ profile, active, actions }: { profile: Profile; active: StaffSection; actions?: React.ReactNode }) {
  const items: { key: StaffSection; href: string; label: string }[] = [
    { key: "board", href: "/board", label: he.nav.weekly },
    { key: "coverage", href: "/board#coverage", label: he.nav.coverage },
    { key: "users", href: "/users", label: he.nav.users },
    { key: "settings", href: "/settings", label: he.nav.settings },
  ];
  return (
    <header className="bg-white border-b border-line px-7 py-3.5 flex items-center gap-5 flex-wrap">
      <BrandName className="text-lg" />
      <nav className="flex gap-1 grow flex-wrap">
        {items.map((i) => (
          <Link key={i.key} href={i.href} aria-current={active === i.key ? "page" : undefined} className={active === i.key ? on : off}>
            {i.label}
          </Link>
        ))}
      </nav>
      {actions}
      <Link
        href="/profile"
        aria-label={he.nav.myProfile}
        className="w-9 h-9 rounded-full bg-brand-soft !text-brand font-bold flex items-center justify-center no-underline"
      >
        {firstName(profile.full_name).charAt(0) || "?"}
      </Link>
    </header>
  );
}
