import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { RepHeader } from "@/components/rep-header";
import { Loading } from "@/components/ui";
import { getCurrentProfile, isStaff } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { repHeaderData } from "@/lib/scheduling/rep";
import { weekRange } from "@/lib/scheduling/submission";
import { dayMonth, israelToday, weekStartOf } from "@/lib/scheduling/time";
import { coverKind, loadWeek } from "@/lib/scheduling/week";
import { createClient } from "@/lib/supabase/server";
import type { Week } from "@/lib/types";
import { he } from "@/messages/he";
import { ChangeButton } from "./change-form";

export const metadata = { title: "הסידור שלי" };

export default function SchedulePage(props: PageProps<"/schedule">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

const tag = {
  opener: "bg-ok-bg text-ok",
  constraint: "bg-[#FDF3FC] text-[#A1268F]",
  pending: "bg-warn-bg text-warn",
} as const;

async function Content({ searchParams }: PageProps<"/schedule">) {
  const sp = await searchParams;
  const me = await getCurrentProfile();
  if (isStaff(me)) redirect("/board");
  const supabase = await createClient();
  const t = he.schedule;
  const thisWeek = weekStartOf(israelToday());

  const [header, { data: upcoming }, { data: latest }] = await Promise.all([
    repHeaderData(supabase, me),
    supabase.from("weeks").select("*").eq("status", "published").gte("start_date", thisWeek).order("start_date").limit(1).maybeSingle<Week>(),
    supabase.from("weeks").select("*").eq("status", "published").order("start_date", { ascending: false }).limit(1).maybeSingle<Week>(),
  ]);
  const week = upcoming ?? latest;
  const team = sp.view === "team";

  return (
    <div className="w-full max-w-[480px] mx-auto min-h-full flex flex-col">
      <RepHeader profile={me} active="schedule" {...header} />
      <main className="p-5 flex flex-col gap-3">
        {!week ? (
          <section className="bg-white border border-line rounded-[14px] p-4 flex flex-col gap-1.5">
            <span className="font-bold">{t.none}</span>
            <span className="text-sm text-muted">{t.noneHint}</span>
          </section>
        ) : (
          <WeekView week={week} team={team} userId={me.id} />
        )}
      </main>
    </div>
  );
}

async function WeekView({ week, team, userId }: { week: Week; team: boolean; userId: string }) {
  const supabase = await createClient();
  const t = he.schedule;
  const [b, { data: directory }] = await Promise.all([loadWeek(supabase, week.start_date), supabase.rpc("team_directory")]);
  const names = new Map(((directory ?? []) as { id: string; full_name: string }[]).map((p) => [p.id, p.full_name]));
  const label = (i: number) => `${he.daysShort[i]} ${dayMonth(b.dates[i])}`;
  const toggle = (on: boolean) =>
    `rounded-lg px-3 py-2 text-[13px] min-h-9 no-underline ${on ? "bg-white font-bold !text-ink" : "!text-muted"}`;

  return (
    <>
      <div className="flex items-end justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h1 className="m-0 text-2xl font-extrabold">{t.title}</h1>
          <span className="text-[13px] text-muted">{t.published(weekRange(b.dates), week.published_at ? formatDate(week.published_at) : "")}</span>
        </div>
        <div className="flex bg-[#E9EBEF] rounded-[10px] p-[3px]">
          <Link href="/schedule" className={toggle(!team)}>
            {t.mine}
          </Link>
          <Link href="/schedule?view=team" className={toggle(team)}>
            {t.team}
          </Link>
        </div>
      </div>

      {team ? (
        <div className="bg-white border border-line rounded-[14px] overflow-x-auto">
          <table className="w-full border-collapse text-xs min-w-[440px]">
            <thead>
              <tr className="bg-[#FAFBFC] border-b border-line">
                <th className="text-right p-2">{t.colName}</th>
                {b.dates.map((d, i) => (
                  <th key={d} className="p-2 font-bold">
                    {he.daysShort[i]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...new Set(b.assignments.map((a) => a.user_id))]
                .sort((x, y) => (names.get(x) ?? "").localeCompare(names.get(y) ?? "", "he"))
                .map((id) => (
                  <tr key={id} className={`border-b border-line-soft ${id === userId ? "bg-brand-tint" : ""}`}>
                    <td className="p-2 font-semibold whitespace-nowrap">{names.get(id)}</td>
                    {b.dates.map((d) => {
                      const a = b.assignments.find((x) => x.user_id === id && x.date === d);
                      return (
                        <td key={d} dir="ltr" className={`p-1.5 text-center whitespace-nowrap ${a ? "" : "text-faint"}`}>
                          {a ? `${a.start_time}–${a.end_time}` : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {b.dates.map((date, i) => {
            const a = b.assignments.find((x) => x.user_id === userId && x.date === date);
            const m = b.managerRequests.find((x) => x.user_id === userId && x.date === date && x.status === "pending");
            const kind = a ? coverKind(a, b.settings, i) : null;
            const tags: { text: string; cls: string }[] = [];
            if (m) tags.push({ text: t.tagPending(`${m.start_time}–${m.end_time}`), cls: tag.pending });
            if (kind === "opener") tags.push({ text: t.tagOpener, cls: tag.opener });
            else if (a?.source === "constraint") tags.push({ text: t.tagConstraint, cls: tag.constraint });
            const hasChange = b.changeRequests.some((c) => c.date === date && c.status === "pending");
            return (
              <article key={date} className="bg-white border border-line rounded-[14px] px-3.5 py-3 flex flex-wrap gap-3 items-center">
                <div className="w-[52px] shrink-0 flex flex-col items-center bg-page rounded-[10px] py-1.5">
                  <span className="text-xs text-muted">{he.daysShort[i]}</span>
                  <span className="text-[17px] font-extrabold">{dayMonth(date).split(".")[0]}</span>
                </div>
                <div className="flex flex-col gap-[3px] grow min-w-0">
                  <span dir={a ? "ltr" : undefined} className={`font-bold text-base ${a ? "text-right" : "text-muted"}`}>
                    {a ? `${a.start_time} – ${a.end_time}` : i === 5 ? t.notWorking : t.off}
                  </span>
                  {tags.map((x) => (
                    <span key={x.text} className={`self-start rounded-md px-2 py-px text-xs font-semibold ${x.cls}`}>
                      {x.text}
                    </span>
                  ))}
                </div>
                {!hasChange ? (
                  <ChangeButton weekId={week.id} date={date} dayLabel={label(i)} start={a?.start_time ?? "08:00"} end={a?.end_time ?? "17:00"} />
                ) : null}
              </article>
            );
          })}

          {b.changeRequests.map((c) => {
            const i = b.dates.indexOf(c.date);
            const what = c.kind === "off" ? t.reqOff : t.reqHours(`${c.start_time}–${c.end_time}`);
            const status =
              c.status === "pending" ? (
                <span className="text-warn font-bold">{t.statusPending}</span>
              ) : c.status === "approved" ? (
                <span className="text-ok-strong font-bold">{t.statusApproved}</span>
              ) : (
                <span className="text-danger font-bold">{t.statusRejected}</span>
              );
            return (
              <div key={c.id} className="bg-white border border-line rounded-[14px] p-3.5 flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <span className="bg-line-soft text-muted rounded-md px-2 py-0.5 text-xs font-bold">{t.myRequest}</span>
                  <span className="text-sm font-semibold">{t.reqText(label(i), what)}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-ok-strong font-semibold">✓ {t.statusSent}</span>
                  <span className="flex-1 h-0.5 bg-field" />
                  {status}
                </div>
              </div>
            );
          })}
        </>
      )}
    </>
  );
}
