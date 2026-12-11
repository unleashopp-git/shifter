"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/auth";
import { SITE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";
import { isValidPassword } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/types";
import { he } from "@/messages/he";

export async function saveProfile(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentProfile();
  const supabase = await createClient();

  const fullName = String(fd.get("full_name") ?? "").trim();
  const phone = String(fd.get("phone") ?? "").trim() || null;
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!fullName) return { error: he.users.inviteMissing };

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      phone,
      notify_schedule_published: fd.get("notify_schedule_published") === "on",
      notify_submission_reminder: fd.get("notify_submission_reminder") === "on",
      notify_manager_requests: fd.get("notify_manager_requests") === "on",
    })
    .eq("id", me.id);
  if (error) return { error: he.errors.generic };

  let message: string = he.profile.saved;
  if (email && email !== me.email) {
    const { error: emailError } = await supabase.auth.updateUser(
      { email },
      { emailRedirectTo: `${SITE_URL()}/auth/confirm?next=/profile` },
    );
    if (emailError) return { error: emailError.code === "email_exists" ? he.users.inviteExists : he.errors.generic };
    message = he.profile.emailPending(email);
  }

  revalidatePath("/profile");
  return { ok: true, message };
}

export async function changePassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentProfile();
  const current = String(fd.get("current_password") ?? "");
  const next = String(fd.get("new_password") ?? "");
  if (!isValidPassword(next)) return { error: he.profile.passwordRules };

  // Check the current password with a throwaway client so the session cookies are not touched.
  const probe = createPlainClient(SUPABASE_URL(), SUPABASE_PUBLISHABLE_KEY(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: wrong } = await probe.auth.signInWithPassword({ email: me.email, password: current });
  if (wrong) return { error: he.profile.wrongCurrent };
  await probe.auth.signOut({ scope: "local" });

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { error: error.code === "same_password" ? "הסיסמה החדשה זהה לישנה" : he.errors.generic };
  return { ok: true, message: he.profile.passwordUpdated };
}
