import { redirect } from "next/navigation";
import { Suspense } from "react";
import { RepHeader } from "@/components/rep-header";
import { Loading } from "@/components/ui";
import { getCurrentProfile, isStaff } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { repHeaderData } from "@/lib/scheduling/rep";
import { dayMonth, dow, hm } from "@/lib/scheduling/time";
import { createClient } from "@/lib/supabase/server";
import type { ManagerRequestRow, RepDefault } from "@/lib/types";
import { he } from "@/messages/he";
import { ActionButton } from "../board/client";
import { respondToRequest } from "../rep-actions";

export const metadata = { title: "בקשות אליי" };

export default function InboxPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const me = await getCurrentProfile();
  if (isStaff(me)) redirect("/board");
  const supabase = await createClient();
  const t = he.inbox;
  const [header, { data }, { data: defaults }] = await Promise.all([
    repHeaderData(supabase, me),
    supabase.from("manager_requests").select("*").eq("user_id", me.id).neq("status", "cancelled").order("created_at", { ascending: false }).limit(30),
    supabase.from("rep_defaults").select("*").eq("user_id", me.id),
  ]);
  const reqs = (data ?? []) as ManagerRequestRow[];
  const pending = reqs.filter((r) => r.status === "pending");
  const past = reqs.filter((r) => r.status !== "pending");
  const fixed = (date: string) => {
    const d = ((defaults ?? []) as RepDefault[]).find((x) => x.weekday === dow(date));
    return d ? `${hm(d.start_time)}–${hm(d.end_time)}` : "";
  };
  const day = (date: string) => `${he.daysShort[dow(date)]} ${dayMonth(date)}`;

  return (
    <div className="w-full max-w-[480px] mx-auto min-h-full flex flex-col">
      <RepHeader profile={me} active="inbox" {...header} />
      <main className="p-5 flex flex-col gap-3">
        <h1 className="m-0 text-2xl font-extrabold">{t.title}</h1>
        {pending.length === 0 ? <span className="text-sm text-muted">{t.none}</span> : null}
        {pending.map((r) => (
          <div key={r.id} className="bg-white border-2 border-brand rounded-[14px] p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <span className="bg-brand-soft text-brand rounded-md px-2 py-0.5 text-xs font-bold">{t.kicker}</span>
              <span className="text-xs text-muted">{formatDateTime(r.created_at)}</span>
            </div>
            <span className="text-[15px] leading-normal">{t.text(day(r.date), `${hm(r.start_time)}–${hm(r.end_time)}`, fixed(r.date))}</span>
            {r.reason ? <span className="text-xs text-muted">{r.reason}</span> : null}
            <div className="flex gap-2 [&>span]:flex-1">
              <ActionButton action={respondToRequest.bind(null, r.id, true)} className="w-full h-[46px] border-0 rounded-[10px] bg-brand text-white text-sm font-bold">
                {t.accept}
              </ActionButton>
              <ActionButton action={respondToRequest.bind(null, r.id, false)} className="w-full h-[46px] border border-field rounded-[10px] bg-white text-sm font-semibold">
                {t.decline}
              </ActionButton>
            </div>
          </div>
        ))}
        {past.length ? <h2 className="m-0 mt-2 text-sm font-bold text-muted">{t.history}</h2> : null}
        {past.map((r) => (
          <div key={r.id} className="bg-white border border-line rounded-[14px] p-3 flex items-center gap-2 text-sm">
            <span className="grow">
              {day(r.date)} · <span dir="ltr">{hm(r.start_time)}–{hm(r.end_time)}</span>
            </span>
            <span className={`text-xs font-bold ${r.status === "accepted" ? "text-ok-strong" : "text-muted"}`}>
              {r.status === "accepted" ? t.accepted : t.declined}
            </span>
          </div>
        ))}
      </main>
    </div>
  );
}
