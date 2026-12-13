import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { uniformHours } from "@/lib/format";
import type { Profile, RepDefault } from "@/lib/types";
import { he } from "@/messages/he";

/** Header data for a rep page: fixed hours text and open manager requests. */
export async function repHeaderData(supabase: SupabaseClient, me: Profile) {
  const [{ data: defaults }, { count }] = await Promise.all([
    supabase.from("rep_defaults").select("*").eq("user_id", me.id),
    supabase.from("manager_requests").select("id", { count: "exact", head: true }).eq("user_id", me.id).eq("status", "pending"),
  ]);
  return {
    hours: uniformHours((defaults ?? []) as RepDefault[]) ?? he.profile.variesByDay,
    inboxCount: count ?? 0,
  };
}
