"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/auth";
import { validTimes } from "@/lib/scheduling/week";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/types";
import { he } from "@/messages/he";

export async function requestChange(weekId: string, date: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentProfile();
  const kind = fd.get("kind") === "hours" ? "hours" : "off";
  const start = String(fd.get("start") ?? "");
  const end = String(fd.get("end") ?? "");
  if (kind === "hours" && !validTimes(start, end)) return { error: he.userEdit.badHours };
  const supabase = await createClient();
  const { error } = await supabase.from("change_requests").insert({
    week_id: weekId,
    user_id: me.id,
    date,
    kind,
    start_time: kind === "hours" ? start : null,
    end_time: kind === "hours" ? end : null,
    note: String(fd.get("note") ?? "").trim().slice(0, 500) || null,
  });
  if (error) return { error: he.errors.generic };
  revalidatePath("/schedule");
  revalidatePath("/board");
  return { ok: true, message: he.schedule.changeSent };
}

export async function respondToRequest(id: string, accept: boolean): Promise<ActionState> {
  await getCurrentProfile();
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_manager_request", { request_id: id, accept });
  if (error) return { error: he.errors.generic };
  revalidatePath("/inbox");
  revalidatePath("/schedule");
  revalidatePath("/board");
  return { ok: true };
}
