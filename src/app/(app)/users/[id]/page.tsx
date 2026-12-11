import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { StaffHeader } from "@/components/staff-header";
import { Loading } from "@/components/ui";
import { canManage, requireStaff } from "@/lib/auth";
import { formatDate, formatDateTime, hhmm } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLastFridays } from "@/lib/scheduling/data";
import { addDays, dayMonth, israelToday } from "@/lib/scheduling/time";
import { createClient } from "@/lib/supabase/server";
import type { Profile, RepDefault } from "@/lib/types";
import { he } from "@/messages/he";
import { UserEditForm } from "./user-edit-form";

export const metadata = { title: "עריכת משתמש" };

export default function UserEditPage({ params }: PageProps<"/users/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/users/[id]">["params"] }) {
  const { id } = await params;
  const me = await requireStaff();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: target }, { data: defaults }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle<Profile>(),
    supabase.from("rep_defaults").select("*").eq("user_id", id).order("weekday"),
  ]);
  if (!target) notFound();
  if (!canManage(me, target)) redirect("/users");

  const [{ data: authUser }, lastFridays] = await Promise.all([
    createAdminClient().auth.admin.getUserById(id),
    getLastFridays(supabase, addDays(israelToday(), 1)),
  ]);
  const lastSignIn = authUser?.user?.last_sign_in_at;

  const rows = (defaults ?? []) as RepDefault[];
  const hours = [0, 1, 2, 3, 4].map((weekday) => {
    const d = rows.find((r) => r.weekday === weekday);
    return { start: d ? hhmm(d.start_time) : "08:00", end: d ? hhmm(d.end_time) : "17:00" };
  });

  return (
    <>
      <StaffHeader profile={me} active="users" />
      <UserEditForm
        user={target}
        hours={hours}
        isAdmin={me.role === "admin"}
        isSelf={me.id === target.id}
        lastSignIn={lastSignIn ? formatDateTime(lastSignIn) : he.userEdit.never}
        created={formatDate(target.created_at)}
        lastFriday={lastFridays[id] ? dayMonth(lastFridays[id]) : "—"}
      />
    </>
  );
}
