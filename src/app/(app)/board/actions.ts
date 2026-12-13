"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { getOpeningsInMonth } from "@/lib/scheduling/data";
import { generateDraft } from "@/lib/scheduling/draft";
import { addDays, dow } from "@/lib/scheduling/time";
import type { DayRequest } from "@/lib/scheduling/types";
import { fixedHours, loadWeek, validTimes } from "@/lib/scheduling/week";
import { toSchedReps } from "@/lib/scheduling/data";
import { createClient } from "@/lib/supabase/server";
import type { ActionState, Week } from "@/lib/types";
import { he } from "@/messages/he";

const fail = (): ActionState => ({ error: he.errors.generic });

function done(message?: string): ActionState {
  revalidatePath("/board");
  revalidatePath("/");
  revalidatePath("/schedule");
  revalidatePath("/inbox");
  return { ok: true, message };
}

async function ctx(weekId: string) {
  await requireStaff();
  const supabase = await createClient();
  const { data: week } = await supabase.from("weeks").select("*").eq("id", weekId).single<Week>();
  return { supabase, week };
}

export async function openWeek(weekStart: string): Promise<ActionState> {
  await requireStaff();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart) || dow(weekStart) !== 0) return fail();
  const supabase = await createClient();
  const { error } = await supabase.from("weeks").insert({ start_date: weekStart, status: "open" });
  return error ? fail() : done(he.board.opened);
}

export async function setWeekStatus(weekId: string, status: "open" | "draft" | "published"): Promise<ActionState> {
  const { supabase, week } = await ctx(weekId);
  if (!week) return fail();
  const { error } = await supabase
    .from("weeks")
    .update({ status, published_at: status === "published" ? new Date().toISOString() : week.published_at })
    .eq("id", weekId);
  return error ? fail() : done(status === "published" ? he.board.published : undefined);
}

/** Locks submissions and (re)builds the draft. Replaces all assignments of the week. */
export async function generateWeek(weekId: string): Promise<ActionState> {
  const { supabase, week } = await ctx(weekId);
  if (!week) return fail();
  const b = await loadWeek(supabase, week.start_date);
  const openings = await getOpeningsInMonth(supabase, week.start_date, b.settings);

  const result = generateDraft({
    weekStart: week.start_date,
    reps: toSchedReps(b.profiles, b.defaults, b.lastFridays),
    requests: b.requests.map<DayRequest>((r) => ({
      userId: r.user_id,
      date: r.date,
      kind: r.kind,
      start: r.start_time,
      end: r.end_time,
    })),
    submitted: b.submissions.map((s) => s.user_id),
    settings: b.settings,
    openingsThisMonth: openings,
  });

  const del = await supabase.from("assignments").delete().eq("week_id", weekId);
  if (del.error) return fail();
  if (result.assignments.length) {
    const ins = await supabase.from("assignments").insert(
      result.assignments.map((a) => ({
        week_id: weekId,
        user_id: a.userId,
        date: a.date,
        start_time: a.start,
        end_time: a.end,
        source: a.source,
        status: "confirmed",
      })),
    );
    if (ins.error) return fail();
  }
  await supabase.from("manager_requests").update({ status: "cancelled" }).eq("week_id", weekId).eq("status", "pending");

  const byStatus: Record<"pending" | "approved", string[]> = { pending: [], approved: [] };
  for (const r of b.requests) {
    const st = result.requestStatus[`${r.user_id}|${r.date}`] === "pending" ? "pending" : "approved";
    byStatus[st].push(r.id);
  }
  for (const st of ["pending", "approved"] as const) {
    if (byStatus[st].length) await supabase.from("requests").update({ status: st }).in("id", byStatus[st]);
  }

  const { error } = await supabase
    .from("weeks")
    .update({ status: "draft", generated_at: new Date().toISOString() })
    .eq("id", weekId);
  return error ? fail() : done(he.board.generated);
}

/** Manager edits one cell. mode: hours | off | fixed */
export async function setCell(
  weekId: string,
  userId: string,
  date: string,
  mode: "hours" | "off" | "fixed",
  start?: string,
  end?: string,
): Promise<ActionState> {
  const { supabase, week } = await ctx(weekId);
  if (!week) return fail();
  const weekday = dow(date);
  if (mode === "off") {
    const { error } = await supabase.from("assignments").delete().match({ week_id: weekId, user_id: userId, date });
    return error ? fail() : done();
  }
  let times: { start: string; end: string };
  let source: "default" | "manual" = "manual";
  if (mode === "fixed") {
    const b = await loadWeek(supabase, week.start_date);
    if (weekday === 5) {
      const p = b.profiles.find((x) => x.id === userId);
      times = { start: p?.friday_mode === "fixed_opener" ? b.settings.friday_open : b.settings.friday_start, end: b.settings.friday_end };
    } else times = fixedHours(b, userId, weekday);
    source = "default";
  } else {
    if (!start || !end || !validTimes(start, end)) return { error: he.userEdit.badHours };
    times = { start, end };
  }
  const { error } = await supabase.from("assignments").upsert(
    { week_id: weekId, user_id: userId, date, start_time: times.start, end_time: times.end, source, status: "confirmed" },
    { onConflict: "week_id,user_id,date" },
  );
  return error ? fail() : done();
}

export async function setFriday(weekId: string, userId: string, on: boolean): Promise<ActionState> {
  const { supabase, week } = await ctx(weekId);
  if (!week) return fail();
  const b = await loadWeek(supabase, week.start_date);
  const date = b.dates[5];
  if (!on) {
    const { error } = await supabase.from("assignments").delete().match({ week_id: weekId, user_id: userId, date });
    return error ? fail() : done();
  }
  const p = b.profiles.find((x) => x.id === userId);
  const { error } = await supabase.from("assignments").upsert(
    {
      week_id: weekId,
      user_id: userId,
      date,
      start_time: p?.friday_mode === "fixed_opener" ? b.settings.friday_open : b.settings.friday_start,
      end_time: b.settings.friday_end,
      source: "manual",
      status: "confirmed",
    },
    { onConflict: "week_id,user_id,date" },
  );
  return error ? fail() : done();
}

export async function sendOpenerRequest(weekId: string, userId: string, date: string): Promise<ActionState> {
  const { supabase, week } = await ctx(weekId);
  if (!week) return fail();
  const me = await requireStaff();
  const b = await loadWeek(supabase, week.start_date);
  const { error } = await supabase.from("manager_requests").insert({
    week_id: weekId,
    user_id: userId,
    date,
    start_time: b.settings.opener_start,
    end_time: b.settings.opener_end,
    reason: he.inbox.openerReason(b.settings.weekday_open, b.settings.opener_window_end, b.settings.opener_min),
    created_by: me.id,
  });
  return error ? fail() : done(he.board.requestSent);
}

export async function cancelManagerRequest(id: string): Promise<ActionState> {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.from("manager_requests").update({ status: "cancelled" }).eq("id", id).eq("status", "pending");
  return error ? fail() : done();
}

/** Approve or reject a constraint / day-off request from the submission. */
export async function decideRequest(requestId: string, approve: boolean): Promise<ActionState> {
  await requireStaff();
  const supabase = await createClient();
  const { data: r } = await supabase.from("requests").select("*, weeks(start_date)").eq("id", requestId).single();
  if (!r) return fail();
  const { error } = await supabase.from("requests").update({ status: approve ? "approved" : "rejected" }).eq("id", requestId);
  if (error) return fail();
  if (!approve && (r.kind === "constraint" || r.kind === "off")) {
    const b = await loadWeek(supabase, r.weeks.start_date);
    const t = fixedHours(b, r.user_id, dow(r.date));
    await supabase.from("assignments").upsert(
      { week_id: r.week_id, user_id: r.user_id, date: r.date, start_time: t.start, end_time: t.end, source: "default", status: "confirmed" },
      { onConflict: "week_id,user_id,date" },
    );
  }
  return done();
}

/** Approve (and apply) or reject a rep's change request on a published week. */
export async function decideChange(changeId: string, approve: boolean): Promise<ActionState> {
  const me = await requireStaff();
  const supabase = await createClient();
  const { data: c } = await supabase.from("change_requests").select("*").eq("id", changeId).single();
  if (!c || c.status !== "pending") return fail();
  if (approve) {
    if (c.kind === "off") {
      await supabase.from("assignments").delete().match({ week_id: c.week_id, user_id: c.user_id, date: c.date });
    } else {
      const { error } = await supabase.from("assignments").upsert(
        { week_id: c.week_id, user_id: c.user_id, date: c.date, start_time: c.start_time, end_time: c.end_time, source: "manual", status: "confirmed" },
        { onConflict: "week_id,user_id,date" },
      );
      if (error) return fail();
    }
  }
  const { error } = await supabase
    .from("change_requests")
    .update({ status: approve ? "approved" : "rejected", resolved_at: new Date().toISOString(), resolved_by: me.id })
    .eq("id", changeId);
  return error ? fail() : done();
}

/**
 * Staff edit one day of a rep's submission straight from the overview.
 * A rep who has not submitted gets a submission prefilled with fixed hours first.
 */
async function ensureSubmission(supabase: Awaited<ReturnType<typeof createClient>>, weekId: string, start: string, userId: string, staffId: string) {
  const { data: sub } = await supabase.from("submissions").select("user_id").match({ week_id: weekId, user_id: userId }).maybeSingle();
  if (sub) return true;
  const { data: prof } = await supabase.from("profiles").select("friday_mode").eq("id", userId).single();
  const rows = [0, 1, 2, 3, 4].map((i) => ({ week_id: weekId, user_id: userId, date: addDays(start, i), kind: "work", status: "pending" }));
  rows.push({
    week_id: weekId,
    user_id: userId,
    date: addDays(start, 5),
    kind: prof?.friday_mode === "fixed_opener" ? "friday_request" : "friday_no",
    status: "pending",
  });
  const r = await supabase.from("requests").upsert(rows, { onConflict: "week_id,user_id,date", ignoreDuplicates: true });
  if (r.error) return false;
  const s = await supabase.from("submissions").insert({ week_id: weekId, user_id: userId, submitted_by: staffId, note: null });
  return !s.error;
}

export async function setRequestDay(
  weekId: string,
  userId: string,
  date: string,
  kind: "work" | "constraint" | "off" | "friday_request" | "friday_no",
  start?: string,
  end?: string,
): Promise<ActionState> {
  const me = await requireStaff();
  const supabase = await createClient();
  const { data: week } = await supabase.from("weeks").select("*").eq("id", weekId).single<Week>();
  if (!week || week.status !== "open") return { error: he.submit.closed };
  if (kind === "constraint" && (!start || !end || !validTimes(start, end))) return { error: he.userEdit.badHours };
  if (!(await ensureSubmission(supabase, weekId, week.start_date, userId, me.id))) return fail();
  const { error } = await supabase.from("requests").upsert(
    {
      week_id: weekId,
      user_id: userId,
      date,
      kind,
      start_time: kind === "constraint" ? start : null,
      end_time: kind === "constraint" ? end : null,
      status: "pending",
    },
    { onConflict: "week_id,user_id,date" },
  );
  return error ? fail() : done();
}
