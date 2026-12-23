"use server";

import { revalidatePath } from "next/cache";
import { canManage, getCurrentProfile, requireStaff } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { isValidPassword } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionState, FridayMode, Profile, Role } from "@/lib/types";
import { he } from "@/messages/he";

const ROLES: Role[] = ["rep", "manager", "admin"];
const FRIDAY: FridayMode[] = ["none", "rotation", "fixed_opener"];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const confirmUrl = () => `${SITE_URL()}/auth/confirm?next=/set-password`;

/** Weekday hours, fixed opener and Friday from the form, or null when the hours are invalid. */
function readTerms(fd: FormData) {
  const hours = [0, 1, 2, 3, 4].map((weekday) => ({
    weekday,
    start_time: String(fd.get(`start_${weekday}`) ?? ""),
    end_time: String(fd.get(`end_${weekday}`) ?? ""),
  }));
  if (hours.some((h) => !TIME.test(h.start_time) || !TIME.test(h.end_time) || h.end_time <= h.start_time)) return null;
  return { hours, isFixedOpener: fd.get("is_fixed_opener") === "on" };
}

async function loadTarget(id: string) {
  const actor = await requireStaff();
  const supabase = await createClient();
  const { data: target } = await supabase.from("profiles").select("*").eq("id", id).single<Profile>();
  if (!target) return { error: he.userEdit.notFound } as const;
  if (!canManage(actor, target)) return { error: he.userEdit.notAllowed } as const;
  return { actor, target, supabase } as const;
}

export async function inviteUser(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireStaff();
  const fullName = String(fd.get("full_name") ?? "").trim();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const role = String(fd.get("role") ?? "rep") as Role;
  if (!fullName || !email || !ROLES.includes(role)) return { error: he.users.inviteMissing };
  if (role !== "rep" && actor.role !== "admin") return { error: he.users.onlyAdminRoles };

  // Admins are not scheduled, so the form has no terms for them.
  const fridayMode = String(fd.get("friday_mode") ?? "") as FridayMode;
  const terms = role === "admin" ? null : readTerms(fd);
  if (role !== "admin") {
    if (!terms) return { error: he.userEdit.badHours };
    if (!FRIDAY.includes(fridayMode)) return { error: he.errors.generic };
  }

  const admin = createAdminClient();
  const data = { full_name: fullName, role };
  // With a password the account is active right away and no email is sent.
  const withPassword = fd.get("method") === "password";
  const password = String(fd.get("password") ?? "");
  if (withPassword && !isValidPassword(password)) return { error: he.users.badPassword };

  const { data: created, error } = withPassword
    ? await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: data })
    : await admin.auth.admin.inviteUserByEmail(email, { data, redirectTo: confirmUrl() });
  if (error) {
    if (error.code === "email_exists") return { error: he.users.inviteExists };
    if (error.code === "weak_password") return { error: he.users.badPassword };
    if (!withPassword && error.status === 422) return { error: he.users.inviteExists };
    return { error: he.errors.generic };
  }

  // The database trigger has already made the profile with default hours.
  if (terms) {
    const id = created.user.id;
    const supabase = await createClient();
    const [profile, hours] = await Promise.all([
      supabase.from("profiles").update({ is_fixed_opener: terms.isFixedOpener, friday_mode: fridayMode }).eq("id", id),
      supabase.from("rep_defaults").upsert(terms.hours.map((h) => ({ ...h, user_id: id }))),
    ]);
    if (profile.error || hours.error) {
      revalidatePath("/users");
      return { error: he.users.termsNotSaved };
    }
  }

  revalidatePath("/users");
  return { ok: true, message: withPassword ? he.users.created(email) : he.users.inviteSent(email) };
}

export async function saveUser(id: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const r = await loadTarget(id);
  if ("error" in r) return { error: r.error };
  const { actor, target, supabase } = r;

  const fullName = String(fd.get("full_name") ?? "").trim();
  const phone = String(fd.get("phone") ?? "").trim() || null;
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const startDate = String(fd.get("start_date") ?? "") || null;
  const fridayMode = String(fd.get("friday_mode") ?? target.friday_mode) as FridayMode;
  const role = String(fd.get("role") ?? target.role) as Role;
  if (!fullName || !email) return { error: he.users.inviteMissing };
  if (!FRIDAY.includes(fridayMode) || !ROLES.includes(role)) return { error: he.errors.generic };
  if (role !== target.role && actor.role !== "admin") return { error: he.userEdit.roleAdminOnly };

  const terms = readTerms(fd);
  if (!terms) return { error: he.userEdit.badHours };

  // Auth email first: if it fails nothing else changes.
  if (email !== target.email) {
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.updateUserById(id, { email, email_confirm: true });
    if (error) return { error: error.code === "email_exists" ? he.users.inviteExists : he.errors.generic };
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      phone,
      start_date: startDate,
      is_fixed_opener: terms.isFixedOpener,
      friday_mode: fridayMode,
      role,
    })
    .eq("id", id);
  if (profileError) return { error: he.errors.generic };

  // Hours are kept for reps and managers (managers can be scheduled too).
  if (role !== "admin") {
    const { error: hoursError } = await supabase.from("rep_defaults").upsert(terms.hours.map((h) => ({ ...h, user_id: id })));
    if (hoursError) return { error: he.errors.generic };
  }

  revalidatePath("/users");
  revalidatePath(`/users/${id}`);
  return { ok: true, message: he.userEdit.saved };
}

export async function sendPasswordReset(id: string): Promise<ActionState> {
  const r = await loadTarget(id);
  if ("error" in r) return { error: r.error };
  const { error } = await r.supabase.auth.resetPasswordForEmail(r.target.email, { redirectTo: confirmUrl() });
  return error ? { error: he.errors.generic } : { ok: true, message: he.userEdit.resetSent };
}

export async function resendInvite(id: string): Promise<ActionState> {
  const r = await loadTarget(id);
  if ("error" in r) return { error: r.error };
  if (r.target.status !== "invited") return { error: he.errors.generic };
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.inviteUserByEmail(r.target.email, {
    data: { full_name: r.target.full_name, role: r.target.role },
    redirectTo: confirmUrl(),
  });
  return error ? { error: he.errors.generic } : { ok: true, message: he.userEdit.inviteResent };
}

export async function setDisabled(id: string, disabled: boolean): Promise<ActionState> {
  const me = await getCurrentProfile();
  if (me.id === id) return { error: he.userEdit.cannotSelf };
  const r = await loadTarget(id);
  if ("error" in r) return { error: r.error };

  const admin = createAdminClient();
  const { data: authUser } = await admin.auth.admin.getUserById(id);
  // Disabling blocks sign-in at the Auth level too; nothing is deleted.
  const { error: banError } = await admin.auth.admin.updateUserById(id, {
    ban_duration: disabled ? "876000h" : "none",
  });
  if (banError) return { error: he.errors.generic };

  const reactivatedStatus = authUser?.user?.last_sign_in_at ? "active" : "invited";
  const { error } = await r.supabase
    .from("profiles")
    .update({ status: disabled ? "disabled" : reactivatedStatus })
    .eq("id", id);
  if (error) return { error: he.errors.generic };

  revalidatePath("/users");
  revalidatePath(`/users/${id}`);
  return { ok: true, message: disabled ? he.userEdit.disabledDone : he.userEdit.enabledDone };
}
