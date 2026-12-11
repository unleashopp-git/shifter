import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile, RepDefault } from "@/lib/types";
import { coversWindow } from "./coverage";
import { addDays, dow, hm } from "./time";
import type { SchedRep, ScheduleSettings } from "./types";

export type SettingsRow = ScheduleSettings & {
  cycle_open_dow: number;
  cycle_open_time: string;
  cycle_reminder_dow: number;
  cycle_reminder_time: string;
  cycle_lock_dow: number;
  cycle_lock_time: string;
  email_includes_team: boolean;
};

const TIME_KEYS = [
  "weekday_open",
  "weekday_close",
  "friday_open",
  "friday_close",
  "default_start",
  "default_end",
  "opener_window_end",
  "opener_start",
  "opener_end",
  "friday_start",
  "friday_end",
  "cycle_open_time",
  "cycle_reminder_time",
  "cycle_lock_time",
] as const;

export async function getSettings(supabase: SupabaseClient): Promise<SettingsRow> {
  const { data, error } = await supabase.from("settings").select("*").single();
  if (error || !data) throw new Error("settings row missing: run supabase/migrations/0004_scheduling.sql");
  const row = { ...data } as Record<string, unknown>;
  for (const k of TIME_KEYS) row[k] = hm(String(row[k]));
  return row as SettingsRow;
}

/** People who are scheduled: reps who are not disabled. */
export async function getScheduledProfiles(supabase: SupabaseClient): Promise<Profile[]> {
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("role", "rep")
    .neq("status", "disabled")
    .order("full_name");
  return (data ?? []) as Profile[];
}

/** Last Friday each user worked in a published week before `before`. */
export async function getLastFridays(supabase: SupabaseClient, before: string): Promise<Record<string, string>> {
  const { data } = await supabase
    .from("assignments")
    .select("user_id, date, weeks!inner(status)")
    .eq("weeks.status", "published")
    .lt("date", before)
    .gte("date", addDays(before, -365))
    .order("date", { ascending: false });
  const out: Record<string, string> = {};
  for (const a of (data ?? []) as { user_id: string; date: string }[]) {
    if (dow(a.date) === 5 && !out[a.user_id]) out[a.user_id] = a.date;
  }
  return out;
}

/** Weekday openings (covering the opening window) per user in the month of `date`. */
export async function getOpeningsInMonth(
  supabase: SupabaseClient,
  date: string,
  s: ScheduleSettings,
): Promise<Record<string, number>> {
  const first = `${date.slice(0, 7)}-01`;
  const next = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 1)).toISOString().slice(0, 10);
  const { data } = await supabase
    .from("assignments")
    .select("user_id, date, start_time, end_time, status")
    .gte("date", first)
    .lt("date", next)
    .eq("status", "confirmed");
  const out: Record<string, number> = {};
  for (const a of (data ?? []) as { user_id: string; date: string; start_time: string; end_time: string }[]) {
    if (dow(a.date) <= 4 && coversWindow(hm(a.start_time), hm(a.end_time), s.weekday_open, s.opener_window_end)) {
      out[a.user_id] = (out[a.user_id] ?? 0) + 1;
    }
  }
  return out;
}

export async function getDefaults(supabase: SupabaseClient, ids: string[]): Promise<RepDefault[]> {
  if (ids.length === 0) return [];
  const { data } = await supabase.from("rep_defaults").select("*").in("user_id", ids);
  return (data ?? []) as RepDefault[];
}

export function toSchedReps(profiles: Profile[], defaults: RepDefault[], lastFridays: Record<string, string>): SchedRep[] {
  return profiles.map((p) => {
    const d: SchedRep["defaults"] = {};
    for (const r of defaults) if (r.user_id === p.id) d[r.weekday] = { start: hm(r.start_time), end: hm(r.end_time) };
    return {
      id: p.id,
      name: p.full_name || p.email,
      isFixedOpener: p.is_fixed_opener,
      fridayMode: p.friday_mode,
      defaults: d,
      lastFriday: lastFridays[p.id] ?? null,
    };
  });
}
