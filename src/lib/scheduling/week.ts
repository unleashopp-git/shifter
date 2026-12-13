import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AssignmentRow,
  ChangeRequestRow,
  ManagerRequestRow,
  Profile,
  RepDefault,
  RequestRow,
  SubmissionRow,
  Week,
} from "@/lib/types";
import { coversWindow, dayRules, type CoverKind, type Interval } from "./coverage";
import { getDefaults, getLastFridays, getScheduledProfiles, getSettings, type SettingsRow } from "./data";
import { addDays, hm, isValidTime, weekDates, weekStartOf, israelToday } from "./time";

/** "?week=2026-12-13" → that Sunday; otherwise next week's Sunday. */
export function resolveWeekStart(param: string | string[] | undefined): string {
  const v = typeof param === "string" ? param : "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))) return weekStartOf(v);
  return addDays(weekStartOf(israelToday()), 7);
}

export type WeekBundle = {
  weekStart: string;
  dates: string[];
  week: Week | null;
  settings: SettingsRow;
  profiles: Profile[];
  defaults: RepDefault[];
  requests: RequestRow[];
  submissions: SubmissionRow[];
  assignments: AssignmentRow[];
  managerRequests: ManagerRequestRow[];
  changeRequests: ChangeRequestRow[];
  lastFridays: Record<string, string>;
};

const norm = <T extends { start_time: string | null; end_time: string | null }>(r: T): T => ({
  ...r,
  start_time: r.start_time ? hm(r.start_time) : null,
  end_time: r.end_time ? hm(r.end_time) : null,
});

export async function loadWeek(supabase: SupabaseClient, weekStart: string): Promise<WeekBundle> {
  const [settings, profiles, { data: week }, lastFridays] = await Promise.all([
    getSettings(supabase),
    getScheduledProfiles(supabase),
    supabase.from("weeks").select("*").eq("start_date", weekStart).maybeSingle<Week>(),
    getLastFridays(supabase, weekStart),
  ]);
  const defaults = await getDefaults(supabase, profiles.map((p) => p.id));
  const empty = { data: [] as never[] };
  const [requests, submissions, assignments, managerRequests, changeRequests] = week
    ? await Promise.all([
        supabase.from("requests").select("*").eq("week_id", week.id),
        supabase.from("submissions").select("*").eq("week_id", week.id),
        supabase.from("assignments").select("*").eq("week_id", week.id),
        supabase.from("manager_requests").select("*").eq("week_id", week.id).order("created_at"),
        supabase.from("change_requests").select("*").eq("week_id", week.id).order("created_at"),
      ])
    : [empty, empty, empty, empty, empty];

  return {
    weekStart,
    dates: weekDates(weekStart),
    week: week ?? null,
    settings,
    profiles,
    defaults,
    requests: ((requests.data ?? []) as RequestRow[]).map(norm),
    submissions: (submissions.data ?? []) as SubmissionRow[],
    assignments: ((assignments.data ?? []) as AssignmentRow[]).map(norm) as AssignmentRow[],
    managerRequests: ((managerRequests.data ?? []) as ManagerRequestRow[]).map(norm) as ManagerRequestRow[],
    changeRequests: ((changeRequests.data ?? []) as ChangeRequestRow[]).map(norm),
    lastFridays,
  };
}

/** Fixed hours for a user on weekday 0–4 (falls back to the settings default). */
export function fixedHours(b: Pick<WeekBundle, "defaults" | "settings">, userId: string, weekday: number) {
  const d = b.defaults.find((x) => x.user_id === userId && x.weekday === weekday);
  return d ? { start: hm(d.start_time), end: hm(d.end_time) } : { start: b.settings.default_start, end: b.settings.default_end };
}

/** Coverage color for an assignment. */
export function coverKind(a: Pick<AssignmentRow, "start_time" | "end_time" | "source">, s: SettingsRow, weekday: number): CoverKind {
  const r = dayRules(s, weekday);
  if (coversWindow(a.start_time, a.end_time, r.open, r.windowEnd) || a.source === "opener_request") return "opener";
  if (a.source === "constraint" || a.source === "manual") return "constraint";
  return "default";
}

/** Intervals per day (Sun–Fri) for coverage: confirmed assignments + pending manager requests. */
export function dayIntervals(b: WeekBundle): Interval[][] {
  const name = (id: string) => (b.profiles.find((p) => p.id === id)?.full_name ?? "").trim().split(/\s+/)[0] || "?";
  return b.dates.map((date, weekday) => {
    const list: Interval[] = b.assignments
      .filter((a) => a.date === date && a.status === "confirmed")
      .map((a) => ({ userId: a.user_id, name: name(a.user_id), start: a.start_time, end: a.end_time, kind: coverKind(a, b.settings, weekday) }));
    for (const m of b.managerRequests) {
      if (m.date === date && m.status === "pending") {
        list.push({ userId: m.user_id, name: name(m.user_id), start: m.start_time, end: m.end_time, kind: "pending" });
      }
    }
    return list;
  });
}

export const validTimes = (start: string, end: string) => isValidTime(start) && isValidTime(end) && end > start;
