import { Suspense } from "react";
import { StaffHeader } from "@/components/staff-header";
import { Loading } from "@/components/ui";
import { canManage, requireStaff } from "@/lib/auth";
import { uniformHours } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Profile, RepDefault } from "@/lib/types";
import { InvitePanel } from "./invite-panel";
import { UsersTable, type UserRow } from "./users-table";

export const metadata = { title: "ניהול משתמשים" };

export default function UsersPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const me = await requireStaff();
  const supabase = await createClient();
  const [{ data: profiles }, { data: defaults }] = await Promise.all([
    supabase.from("profiles").select("*").order("full_name"),
    supabase.from("rep_defaults").select("*"),
  ]);

  const byUser = new Map<string, RepDefault[]>();
  for (const d of (defaults ?? []) as RepDefault[]) {
    byUser.set(d.user_id, [...(byUser.get(d.user_id) ?? []), d]);
  }

  const order = { admin: 0, manager: 1, rep: 2 } as const;
  const rows: UserRow[] = ((profiles ?? []) as Profile[])
    .sort((a, b) => order[a.role] - order[b.role] || a.full_name.localeCompare(b.full_name, "he"))
    .map((p) => {
      const d = byUser.get(p.id) ?? [];
      return {
        id: p.id,
        name: p.full_name,
        email: p.email,
        role: p.role,
        isOpener: p.is_fixed_opener,
        isFridayOpener: p.friday_mode === "fixed_opener",
        hours: p.role === "admin" || d.length === 0 ? "—" : (uniformHours(d) ?? "משתנה"),
        status: p.status,
        editable: canManage(me, p),
      };
    });

  return (
    <>
      <StaffHeader profile={me} active="users" />
      <main className="max-w-[1280px] w-full box-border mx-auto px-7 py-6 flex flex-wrap gap-[18px] items-start">
        <UsersTable rows={rows} />
        <InvitePanel canInviteStaff={me.role === "admin"} />
      </main>
    </>
  );
}
