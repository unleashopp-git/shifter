"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile, isStaff } from "@/lib/auth";
import { getSettings } from "@/lib/scheduling/data";
import { addDays, isValidTime, toMin } from "@/lib/scheduling/time";
import { createClient } from "@/lib/supabase/server";
import type { ActionState, Week } from "@/lib/types";
import { he } from "@/messages/he";

/** Saves a weekly submission: one request per day (Sun–Thu) + Friday + note. */
export async function saveSubmission(weekId: string, userId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentProfile();
  if (userId !== me.id && !isStaff(me)) return { error: he.userEdit.notAllowed };

  const supabase = await createClient();
  const { data: week } = await supabase.from("weeks").select("*").eq("id", weekId).single<Week>();
  if (!week || week.status !== "open") return { error: he.submit.closed };
  const s = await getSettings(supabase);

  const rows = [];
  for (let i = 0; i < 5; i++) {
    const mode = String(fd.get(`mode_${i}`) ?? "work");
    const date = addDays(week.start_date, i);
    if (mode === "constraint") {
      const start = String(fd.get(`start_${i}`) ?? "");
      const end = String(fd.get(`end_${i}`) ?? "");
      const ok =
        isValidTime(start) &&
        isValidTime(end) &&
        toMin(end) > toMin(start) &&
        toMin(start) >= toMin(s.weekday_open) &&
        toMin(end) <= toMin(s.weekday_close);
      if (!ok) return { error: he.submit.badHours(s.weekday_open, s.weekday_close) };
      rows.push({ kind: "constraint", date, start_time: start, end_time: end });
    } else {
      rows.push({ kind: mode === "off" ? "off" : "work", date, start_time: null, end_time: null });
    }
  }
  rows.push({
    kind: fd.get("friday") === "request" ? "friday_request" : "friday_no",
    date: addDays(week.start_date, 5),
    start_time: null,
    end_time: null,
  });

  const { error } = await supabase.from("requests").upsert(
    rows.map((r) => ({ ...r, week_id: weekId, user_id: userId, status: "pending" })),
    { onConflict: "week_id,user_id,date" },
  );
  if (error) return { error: he.errors.generic };

  const note = String(fd.get("note") ?? "").trim().slice(0, 1000) || null;
  const { error: subError } = await supabase.from("submissions").upsert(
    { week_id: weekId, user_id: userId, note, submitted_by: me.id, submitted_at: new Date().toISOString() },
    { onConflict: "week_id,user_id" },
  );
  if (subError) return { error: he.errors.generic };

  revalidatePath("/");
  revalidatePath("/board");
  return { ok: true, message: he.submit.sent };
}
