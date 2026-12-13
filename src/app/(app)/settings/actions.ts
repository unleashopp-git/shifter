"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/auth";
import { isValidTime, toMin } from "@/lib/scheduling/time";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/types";
import { he } from "@/messages/he";

const TIMES = [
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
] as const;
const INTS = ["opener_min", "friday_min", "friday_max", "friday_openers"] as const;
const BOOLS = ["friday_fill_from_rotation", "auto_approve_constraints", "email_includes_team"] as const;
const PAIRS: [string, string][] = [
  ["weekday_open", "weekday_close"],
  ["friday_open", "friday_close"],
  ["default_start", "default_end"],
  ["opener_start", "opener_end"],
  ["friday_start", "friday_end"],
  ["weekday_open", "opener_window_end"],
];

export async function saveSettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentProfile();
  if (me.role !== "admin") return { error: he.settings.adminOnly };

  const row: Record<string, string | number | boolean> = {};
  for (const k of TIMES) {
    const v = String(fd.get(k) ?? "");
    if (!isValidTime(v)) return { error: he.settings.invalid };
    row[k] = v;
  }
  for (const k of INTS) {
    const n = Number(fd.get(k));
    if (!Number.isInteger(n) || n < 0 || n > 50) return { error: he.settings.invalid };
    row[k] = n;
  }
  for (const k of BOOLS) row[k] = fd.get(k) === "on";
  if (PAIRS.some(([a, b]) => toMin(String(row[b])) <= toMin(String(row[a])))) return { error: he.settings.invalid };
  if (Number(row.friday_max) < Number(row.friday_min)) return { error: he.settings.invalid };

  const supabase = await createClient();
  const { error } = await supabase.from("settings").update(row).eq("id", true);
  if (error) return { error: he.errors.generic };
  revalidatePath("/settings");
  revalidatePath("/board");
  return { ok: true, message: he.settings.saved };
}
