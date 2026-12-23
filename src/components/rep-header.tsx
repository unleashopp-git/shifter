import Link from "next/link";
import { BrandName } from "@/components/ui";
import { firstName } from "@/lib/format";
import type { Profile } from "@/lib/types";
import { he } from "@/messages/he";

export type RepTab = "submit" | "schedule" | "inbox";

/** Mobile header for reps: greeting, fixed hours, three tabs. */
export function RepHeader({ profile, active, hours, inboxCount }: { profile: Profile; active: RepTab; hours: string; inboxCount: number }) {
  const tabs: { key: RepTab; href: string; label: string }[] = [
    { key: "submit", href: "/", label: he.rep.tabs.submit },
    { key: "schedule", href: "/schedule", label: he.rep.tabs.schedule },
    { key: "inbox", href: "/inbox", label: inboxCount ? `${he.rep.tabs.inbox} (${inboxCount})` : he.rep.tabs.inbox },
  ];
  const name = firstName(profile.full_name);
  return (
    <header className="bg-white border-b border-line px-5 pt-[18px] flex flex-col gap-3.5">
      <BrandName className="text-[15px]" />
      <div className="flex items-center gap-2.5">
        <Link
          href="/profile"
          aria-label={he.nav.myProfile}
          className="w-10 h-10 rounded-full bg-brand-soft !text-brand font-bold flex items-center justify-center no-underline"
        >
          {name.charAt(0) || "?"}
        </Link>
        <div className="flex flex-col grow">
          <span className="font-bold text-base">{he.home.hello(name)}</span>
          <span className="text-[13px] text-muted">{he.rep.fixed(hours)}</span>
        </div>
      </div>
      <nav className="flex gap-1">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            aria-current={active === t.key ? "page" : undefined}
            className={`grow text-center py-3 text-sm no-underline border-b-[3px] ${
              active === t.key ? "font-bold !text-brand border-brand" : "font-medium !text-muted border-transparent"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
