import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** The signed-in user's profile, or a redirect to /login. One read per request. */
export const getCurrentProfile = cache(async (): Promise<Profile> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", uid).single<Profile>();
  if (!profile || profile.status === "disabled") {
    await supabase.auth.signOut();
    redirect("/login?error=disabled");
  }
  return profile;
});

export const isStaff = (p: Profile) => p.role === "manager" || p.role === "admin";

/** Managers and admins only; reps are sent home. */
export async function requireStaff(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!isStaff(profile)) redirect("/");
  return profile;
}

/** Can `actor` edit `target`? Admins edit anyone; managers edit reps. */
export function canManage(actor: Profile, target: Pick<Profile, "role" | "id">) {
  if (actor.role === "admin") return true;
  return actor.role === "manager" && target.role === "rep" && target.id !== actor.id;
}
