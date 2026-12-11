import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { StaffHeader } from "@/components/staff-header";
import { Loading } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { firstName } from "@/lib/format";
import { coversWindow, dayRules, daySlots, weekTable } from "@/lib/scheduling/coverage";
import { getOpeningsInMonth } from "@/lib/scheduling/data";
import { weekRange } from "@/lib/scheduling/submission";
import { addDays, dayMonth } from "@/lib/scheduling/time";
import { coverKind, dayIntervals, fixedHours, loadWeek, resolveWeekStart, type WeekBundle } from "@/lib/scheduling/week";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { he } from "@/messages/he";
import {
  cancelManagerRequest,
  decideChange,
  decideRequest,
  generateWeek,
  openWeek,
  sendOpenerRequest,
  setCell,
  setFriday,
  setWeekStatus,
} from "./actions";
import { ActionButton, BoardGrid, CoverageChart, FridayList, type Cell, type GridRow } from "./client";

export const metadata = { title: "סידור שבועי" };

const btnPrimary = "h-[42px] px-[18px] border-0 rounded-[10px] bg-brand text-white text-sm font-bold hover:bg-brand-dark";
const btnSecondary = "h-[42px] px-4 border border-field rounded-[10px] bg-white text-sm font-semibold text-ink";
const btnSmall = "h-8 px-3 border border-field rounded-lg bg-white text-[13px] font-semibold text-ink";
const btnSmallPrimary = "h-8 px-3 border-0 rounded-lg bg-brand text-white text-[13px] font-bold";
const card = "bg-white border border-line rounded-[14px]";

export default function BoardPage(props: PageProps<"/board">) {
  return (
    <Suspense fallback={<Loading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/board">) {
  const sp = await searchParams;
  const me = await requireStaff();
  const supabase = await createClient();
  const weekStart = resolveWeekStart(sp.week);
  const b = await loadWeek(supabase, weekStart);
  const t = he.board;
  const week = b.week;
  const range = weekRange(b.dates);

  const submittedCount = b.profiles.filter((p) => b.submissions.some((s) => s.user_id === p.id)).length;
  const stage = !week ? 0 : week.status === "open" ? 1 : week.status === "published" ? 3 : 2;

  let actions: ReactNode = null;
  if (!week) {
    actions = (
      <ActionButton action={openWeek.bind(null, weekStart)} className={btnPrimary}>
        {t.openWeek}
      </ActionButton>
    );
  } else if (week.status === "open") {
    actions = (
      <ActionButton action={generateWeek.bind(null, week.id)} className={btnPrimary}>
        {t.lockAndGenerate}
      </ActionButton>
    );
  } else if (week.status === "published") {
    actions = (
      <>
        <a href={`/board/export?week=${weekStart}`} className={`${btnSecondary} flex items-center no-underline !text-ink`}>
          {t.export}
        </a>
        <ActionButton action={setWeekStatus.bind(null, week.id, "draft")} className={btnSecondary}>
          {t.unpublish}
        </ActionButton>
      </>
    );
  } else {
    actions = (
      <>
        <ActionButton action={setWeekStatus.bind(null, week.id, "open")} className={btnSecondary}>
          {t.reopen}
        </ActionButton>
        <ActionButton action={generateWeek.bind(null, week.id)} className={btnSecondary} confirm={t.regenerateConfirm}>
          {t.regenerate}
        </ActionButton>
        <a href={`/board/export?week=${weekStart}`} className={`${btnSecondary} flex items-center no-underline !text-ink`}>
          {t.export}
        </a>
        <ActionButton action={setWeekStatus.bind(null, week.id, "published")} className={btnPrimary}>
          {t.publish}
        </ActionButton>
      </>
    );
  }

  const step = (n: number, label: string) => (
    <li
      className={
        stage === n
          ? "bg-brand text-white rounded-full px-3 py-1 font-bold"
          : stage > n
            ? "text-ok-strong font-semibold"
            : "text-muted"
      }
    >
      {stage > n ? "✓ " : ""}
      {label}
    </li>
  );

  return (
    <>
      <StaffHeader profile={me} active="board" />
      <main className="max-w-[1440px] w-full box-border mx-auto px-7 py-6 flex flex-col gap-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-1">
            <Link href={`/board?week=${addDays(weekStart, 7)}`} aria-label={t.nextWeek} className={`${btnSmall} flex items-center no-underline`}>
              ›
            </Link>
            <h1 className="m-0 text-2xl font-extrabold px-2">{t.title(range)}</h1>
            <Link href={`/board?week=${addDays(weekStart, -7)}`} aria-label={t.prevWeek} className={`${btnSmall} flex items-center no-underline`}>
              ‹
            </Link>
          </div>
          <ol className="list-none m-0 p-0 flex items-center gap-1.5 grow flex-wrap text-[13px]">
            {step(1, t.stepSubmissions(submittedCount, b.profiles.length))}
            <li className="text-faint">—</li>
            {step(2, t.stepDraft)}
            <li className="text-faint">—</li>
            {step(3, t.stepPublished)}
          </ol>
          <div className="flex gap-2 items-start flex-wrap">{actions}</div>
        </div>
        {week && week.status !== "open" && week.status !== "published" ? <span className="text-xs text-muted -mt-2">{t.publishHint}</span> : null}

        {!week ? (
          <section className={`${card} p-5 flex flex-col gap-1.5`}>
            <span className="font-bold">{t.notOpened}</span>
            <span className="text-sm text-muted">{t.notOpenedHint}</span>
          </section>
        ) : week.status === "open" ? (
          <Submissions b={b} />
        ) : (
          <Draft b={b} />
        )}
      </main>
    </>
  );
}

// ---------------------------------------------------------------------------
// Submissions overview (week open)
// ---------------------------------------------------------------------------
function Submissions({ b }: { b: WeekBundle }) {
  const t = he.board;
  return (
    <section className={`${card} overflow-x-auto`}>
      <div className="min-w-[900px]">
        <div className="grid grid-cols-[170px_100px_repeat(6,minmax(0,1fr))_120px] bg-[#FAFBFC] border-b border-line text-[13px] font-bold">
          <span className="px-3.5 py-2.5">{t.rep}</span>
          <span className="p-2.5" />
          {b.dates.map((d, i) => (
            <span key={d} className="p-2.5 border-r border-line">
              {he.daysShort[i]} <span className="font-normal text-muted">{dayMonth(d)}</span>
            </span>
          ))}
          <span />
        </div>
        {sortProfiles(b.profiles).map((p) => {
          const sub = b.submissions.find((s) => s.user_id === p.id);
          return (
            <div key={p.id} className="grid grid-cols-[170px_100px_repeat(6,minmax(0,1fr))_120px] border-b border-[#EEF0F3] items-center text-[13px]">
              <span className="px-3.5 py-2 font-semibold text-sm">{p.full_name}</span>
              <span className={`px-2.5 font-semibold ${sub ? "text-ok-strong" : "text-warn"}`}>{sub ? `✓ ${t.submitted}` : t.notSubmitted}</span>
              {b.dates.map((date, i) => {
                const r = sub ? b.requests.find((x) => x.user_id === p.id && x.date === date) : undefined;
                let text: string = "";
                let cls = "text-muted";
                if (i === 5) {
                  const want = r ? r.kind === "friday_request" : p.friday_mode === "fixed_opener";
                  text = want ? t.friRequest : t.friNo;
                  cls = want ? "text-ink font-semibold" : "text-muted";
                } else if (r?.kind === "off") {
                  text = t.off;
                  cls = "text-[#1F5FA8] font-semibold";
                } else if (r?.kind === "constraint") {
                  text = `${r.start_time}–${r.end_time}`;
                  cls = "text-[#A1268F] font-bold";
                } else {
                  const f = fixedHours(b, p.id, i);
                  text = `${f.start}–${f.end}`;
                }
                return (
                  <span key={date} dir={i === 5 || r?.kind === "off" ? undefined : "ltr"} className={`p-2.5 border-r border-[#EEF0F3] text-center ${cls}`}>
                    {text}
                  </span>
                );
              })}
              <Link href={`/board/submit/${p.id}?week=${b.weekStart}`} className="px-2.5 text-[13px] font-semibold">
                {sub ? t.editFor : t.fillFor}
              </Link>
              {sub?.note ? <span className="col-span-full px-3.5 pb-2 text-xs text-muted">“{sub.note}”</span> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function sortProfiles(ps: Profile[]) {
  const rank = (p: Profile) => (p.is_fixed_opener ? 0 : p.friday_mode === "fixed_opener" ? 1 : 2);
  return [...ps].sort((a, b) => rank(a) - rank(b) || a.full_name.localeCompare(b.full_name, "he"));
}

// ---------------------------------------------------------------------------
// Draft / published board
// ---------------------------------------------------------------------------
async function Draft({ b }: { b: WeekBundle }) {
  const supabase = await createClient();
  const t = he.board;
  const s = b.settings;
  const week = b.week!;
  const name = (id: string) => b.profiles.find((p) => p.id === id)?.full_name ?? "?";
  const first = (id: string) => firstName(name(id));
  const dayLabel = (i: number) => `${he.daysShort[i]} ${dayMonth(b.dates[i])}`;

  // Openings this month (for candidate order), for each month the week touches.
  const months = [...new Set(b.dates.map((d) => d.slice(0, 7)))];
  const openingsByMonth = Object.fromEntries(
    await Promise.all(months.map(async (m) => [m, await getOpeningsInMonth(supabase, `${m}-01`, s)] as const)),
  );

  // ---- grid rows ----
  const rows: GridRow[] = sortProfiles(b.profiles).map((p) => ({
    userId: p.id,
    name: p.full_name,
    role: p.is_fixed_opener ? t.opener : p.friday_mode === "fixed_opener" ? t.fridayOpener : "",
    cells: b.dates.map<Cell>((date, i) => {
      const a = b.assignments.find((x) => x.user_id === p.id && x.date === date);
      const m = b.managerRequests.find((x) => x.user_id === p.id && x.date === date && x.status === "pending");
      const r = b.requests.find((x) => x.user_id === p.id && x.date === date);
      const f = i === 5 ? { start: s.friday_start, end: s.friday_end } : fixedHours(b, p.id, i);
      const base = { date, dayLabel: dayLabel(i), start: a?.start_time ?? f.start, end: a?.end_time ?? f.end };
      if (m) return { ...base, look: "pending", text: `${m.start_time}–${m.end_time}`, sub: t.subPending };
      if (a) {
        const k = coverKind(a, s, i);
        const text = `${a.start_time}–${a.end_time}`;
        if (a.source === "constraint")
          return { ...base, look: k === "opener" ? "opener" : "constraint", text, sub: r?.status === "pending" ? t.subPendingApproval : t.subConstraint };
        if (k === "opener") return { ...base, look: "opener", text, sub: t.subOpener };
        if (a.source === "manual") return { ...base, look: "constraint", text, sub: t.subManual };
        return { ...base, look: "default", text, sub: "" };
      }
      if (r?.kind === "off") return { ...base, look: "off", text: t.off, sub: r.status === "pending" ? t.subPendingApproval : "" };
      return { ...base, look: "none", text: "—", sub: "" };
    }),
  }));

  // ---- coverage ----
  const intervals = dayIntervals(b);
  const slots = intervals.map((ivs, i) => daySlots(ivs, s, i));
  const table = weekTable(intervals, s);

  // ---- opener gaps (weekdays) ----
  const gaps = b.dates.slice(0, 5).flatMap((date, i) => {
    const r = dayRules(s, i);
    const day = b.assignments.filter((a) => a.date === date && a.status === "confirmed");
    const covering = day.filter((a) => coversWindow(a.start_time, a.end_time, r.open, r.windowEnd));
    if (covering.length >= r.need) return [];
    const coveringIds = new Set(covering.map((a) => a.user_id));
    const openings = openingsByMonth[date.slice(0, 7)] ?? {};
    const reqs = b.managerRequests.filter((m) => m.date === date && m.status !== "cancelled");
    const candidates = day
      .filter((a) => !coveringIds.has(a.user_id) && a.source !== "constraint")
      .map((a) => ({ id: a.user_id, openings: openings[a.user_id] ?? 0, req: [...reqs].reverse().find((m) => m.user_id === a.user_id) }))
      .sort((x, y) => x.openings - y.openings || name(x.id).localeCompare(name(y.id), "he"));
    return [{ date, i, have: covering.map((a) => first(a.user_id)), missing: r.need - covering.length, need: r.need, candidates, reqs }];
  });

  // ---- Friday ----
  const friDate = b.dates[5];
  const prevFriday = addDays(friDate, -7);
  const friReq = (id: string) => b.requests.find((r) => r.user_id === id && r.date === friDate)?.kind;
  const onFriday = new Set(b.assignments.filter((a) => a.date === friDate).map((a) => a.user_id));
  const friItems = sortProfiles(b.profiles)
    .map((p) => {
      const last = b.lastFridays[p.id];
      const req = friReq(p.id);
      const note =
        p.friday_mode === "fixed_opener"
          ? t.friNote.opener
          : req === "friday_request"
            ? last === prevFriday
              ? t.friNote.requestedLast
              : t.friNote.requested
            : last
              ? t.friNote.lastWorked(dayMonth(last))
              : t.friNote.never;
      return {
        userId: p.id,
        name: p.full_name,
        on: onFriday.has(p.id),
        note,
        warn: last === prevFriday,
        rank: p.friday_mode === "fixed_opener" ? 0 : req === "friday_request" ? 1 : p.friday_mode === "rotation" ? 2 : 3,
        last: last ?? "",
      };
    })
    .sort((x, y) => x.rank - y.rank || (x.last < y.last ? -1 : x.last > y.last ? 1 : 0));
  const friCount = onFriday.size;
  const requestedIds = b.profiles.filter((p) => friReq(p.id) === "friday_request" && p.friday_mode !== "fixed_opener").map((p) => p.id);
  const dropped = requestedIds.filter((id) => !onFriday.has(id)).map(first);
  const added = [...onFriday]
    .filter((id) => !requestedIds.includes(id) && b.profiles.find((p) => p.id === id)?.friday_mode !== "fixed_opener")
    .map(first);
  const friOpeners = b.profiles.filter((p) => p.friday_mode === "fixed_opener" && onFriday.has(p.id)).map((p) => first(p.id));

  // ---- approvals / changes / not submitted ----
  const approvals = b.requests.filter((r) => r.status === "pending" && (r.kind === "constraint" || r.kind === "off"));
  const changes = b.changeRequests.filter((c) => c.status === "pending");
  const notSubmitted = b.profiles.filter((p) => !b.submissions.some((x) => x.user_id === p.id)).map((p) => first(p.id));
  const dayOf = (date: string) => dayLabel(b.dates.indexOf(date));

  const alerts: { color: string; title: string; text: string; href?: string; link?: string }[] = [];
  for (const g of gaps) {
    const pendingNames = g.reqs.filter((m) => m.status === "pending").map((m) => first(m.user_id));
    alerts.push({
      color: "#C8641E",
      title: t.alerts.openerGap(dayLabel(g.i), g.have.length, g.need, s.weekday_open, s.opener_window_end),
      text: pendingNames.length ? t.alerts.openerPending(pendingNames.join(", ")) : t.alerts.openerNone,
      href: `#opener-${g.date}`,
      link: t.alerts.chooseOther,
    });
  }
  if (friCount < s.friday_min || friCount > s.friday_max || dropped.length || added.length) {
    alerts.push({
      color: "#2346C8",
      title: t.alerts.friday(dayMonth(friDate), friCount, s.friday_min, s.friday_max),
      text: [dropped.length ? t.alerts.fridayDropped(dropped.join(", ")) : "", added.length ? t.alerts.fridayAdded(added.join(", ")) : "", t.alerts.fridayOk]
        .filter(Boolean)
        .join(" "),
      href: "#friday",
      link: t.alerts.toFriday,
    });
  }
  if (approvals.length) alerts.push({ color: "#A1268F", title: t.alerts.approvals(approvals.length), text: t.alerts.approvalsHint, href: "#approvals", link: t.alerts.toList });
  if (changes.length) alerts.push({ color: "#A1268F", title: t.alerts.changes(changes.length), text: "", href: "#changes", link: t.alerts.toList });
  if (notSubmitted.length) alerts.push({ color: "#9AA1AD", title: t.alerts.notSubmitted(notSubmitted.join(", ")), text: t.alerts.notSubmittedHint });

  const cellAction = setCell.bind(null, week.id);

  return (
    <>
      {alerts.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
          {alerts.map((a) => (
            <div key={a.title} className="bg-white border border-line rounded-xl px-3.5 py-3 flex flex-col gap-1.5" style={{ borderInlineStart: `4px solid ${a.color}` }}>
              <span className="text-sm font-bold">{a.title}</span>
              {a.text ? <span className="text-[13px] text-muted leading-normal">{a.text}</span> : null}
              {a.href ? (
                <a href={a.href} className="text-[13px] font-semibold">
                  {a.link}
                </a>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-ok-bg text-ok rounded-xl px-3.5 py-3 text-sm font-semibold">{t.alerts.allGood}</div>
      )}

      <div className="flex flex-wrap gap-4 items-start">
        <section className="flex-[999_1_760px] min-w-0 flex flex-col gap-4">
          <BoardGrid heads={b.dates.map((d, i) => ({ name: he.daysShort[i], date: dayMonth(d) }))} rows={rows} setCell={cellAction} editable />
          <CoverageChart tabs={[...he.daysShort]} days={slots} />
          <section className={`${card} px-4 py-3.5 flex flex-col gap-2.5 max-w-[680px]`}>
            <div className="flex justify-between items-center gap-2.5 flex-wrap">
              <h2 className="m-0 text-[15px] font-extrabold">{t.numbersTitle}</h2>
              <span className="text-xs text-muted">{t.numbersHint}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-[480px] w-full border-collapse text-xs">
                <thead>
                  <tr className="text-muted border-b border-line">
                    <th className="px-1.5 py-1 text-right font-bold">{t.hour}</th>
                    {he.daysShort.map((d) => (
                      <th key={d} className="px-1.5 py-1 text-center font-bold">
                        {d}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.map((row) => (
                    <tr key={row.start} className="border-b border-line-soft">
                      <td dir="ltr" className="px-1.5 py-1 text-muted text-right">
                        {row.start}–{row.end}
                      </td>
                      {row.cells.map((c, i) => (
                        <td
                          key={i}
                          className={`px-1.5 py-1 text-center ${c === null ? "bg-page" : c.short ? "bg-[#FBE9E9] text-danger font-extrabold" : ""}`}
                        >
                          {c?.n ?? ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </section>

        <aside className="flex-[1_1_320px] min-w-[280px] flex flex-col gap-4">
          {gaps.map((g) => (
            <div key={g.date} id={`opener-${g.date}`} className="bg-white border-2 border-[#C8641E] rounded-[14px] p-4 flex flex-col gap-2.5 scroll-mt-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-warn font-bold">{t.openerPanel.kicker}</span>
                <span className="text-[17px] font-extrabold">{t.openerPanel.title(dayLabel(g.i), s.opener_start, s.opener_end)}</span>
                <span className="text-[13px] text-muted">{t.openerPanel.have(g.have.join(", "), g.missing)}</span>
              </div>
              {g.candidates.length === 0 ? <span className="text-[13px] text-muted">{t.openerPanel.none}</span> : null}
              {g.candidates.slice(0, 6).map((c) => (
                <div key={c.id} className="flex items-center gap-2.5 border border-line rounded-[10px] px-2.5 py-2">
                  <div className="flex flex-col grow min-w-0">
                    <span className="text-sm font-bold">{name(c.id)}</span>
                    <span className="text-xs text-muted">{t.openerPanel.openings(c.openings)}</span>
                  </div>
                  {c.req?.status === "pending" ? (
                    <span className="flex items-center gap-2">
                      <span className="text-xs font-bold text-warn">{t.openerPanel.pending}</span>
                      <ActionButton action={cancelManagerRequest.bind(null, c.req.id)} className="border-0 bg-transparent text-xs text-muted underline">
                        {t.openerPanel.cancel}
                      </ActionButton>
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      {c.req?.status === "declined" ? <span className="text-xs font-bold text-danger">{t.openerPanel.declined}</span> : null}
                      {c.req?.status !== "declined" ? (
                        <ActionButton action={sendOpenerRequest.bind(null, week.id, c.id, g.date)} className={btnSmallPrimary}>
                          {t.openerPanel.send}
                        </ActionButton>
                      ) : null}
                    </span>
                  )}
                </div>
              ))}
              <span className="text-xs text-muted">{t.openerPanel.hint}</span>
            </div>
          ))}

          {approvals.length ? (
            <div id="approvals" className={`${card} p-4 flex flex-col gap-2.5 scroll-mt-4`}>
              <h2 className="m-0 text-base font-extrabold">{t.approvalsTitle}</h2>
              {approvals.map((r) => (
                <div key={r.id} className="flex items-center gap-2 border border-line rounded-[10px] px-2.5 py-2 flex-wrap">
                  <div className="flex flex-col grow min-w-0">
                    <span className="text-sm font-bold">{name(r.user_id)}</span>
                    <span className="text-xs text-muted">
                      {dayOf(r.date)} · {r.kind === "off" ? t.reqOff : t.reqConstraint(r.start_time ?? "", r.end_time ?? "")}
                    </span>
                  </div>
                  <ActionButton action={decideRequest.bind(null, r.id, true)} className={btnSmallPrimary}>
                    {t.approve}
                  </ActionButton>
                  <ActionButton action={decideRequest.bind(null, r.id, false)} className={btnSmall}>
                    {t.reject}
                  </ActionButton>
                </div>
              ))}
              <span className="text-xs text-muted">{t.rejectHint}</span>
            </div>
          ) : null}

          {changes.length ? (
            <div id="changes" className={`${card} p-4 flex flex-col gap-2.5 scroll-mt-4`}>
              <h2 className="m-0 text-base font-extrabold">{t.changesTitle}</h2>
              {changes.map((c) => (
                <div key={c.id} className="flex items-center gap-2 border border-line rounded-[10px] px-2.5 py-2 flex-wrap">
                  <div className="flex flex-col grow min-w-0">
                    <span className="text-sm font-bold">{name(c.user_id)}</span>
                    <span className="text-xs text-muted">
                      {dayOf(c.date)} · {c.kind === "off" ? t.changeOff : t.changeHours(c.start_time ?? "", c.end_time ?? "")}
                    </span>
                    {c.note ? <span className="text-xs text-muted">“{c.note}”</span> : null}
                  </div>
                  <ActionButton action={decideChange.bind(null, c.id, true)} className={btnSmallPrimary}>
                    {t.approve}
                  </ActionButton>
                  <ActionButton action={decideChange.bind(null, c.id, false)} className={btnSmall}>
                    {t.reject}
                  </ActionButton>
                </div>
              ))}
            </div>
          ) : null}

          <div id="friday" className={`${card} p-4 flex flex-col gap-2.5 scroll-mt-4`}>
            <div className="flex justify-between items-baseline">
              <h2 className="m-0 text-base font-extrabold">{t.fridayTitle(dayMonth(friDate))}</h2>
              <span className={`text-sm font-extrabold ${friCount < s.friday_min || friCount > s.friday_max ? "text-danger" : "text-ok-strong"}`}>
                {friCount} / {s.friday_max}
              </span>
            </div>
            <span className="text-xs text-muted">
              {t.fridayInfo(s.friday_start, s.friday_end, friOpeners.join(", "), s.friday_min, s.friday_max)}
            </span>
            <FridayList items={friItems} toggle={setFriday.bind(null, week.id)} />
            <span className="text-xs text-muted leading-normal">{t.fridayRule(s.friday_min)}</span>
          </div>
        </aside>
      </div>
    </>
  );
}
