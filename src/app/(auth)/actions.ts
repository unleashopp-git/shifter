"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { SESSION_ONLY_COOKIE } from "@/lib/supabase/cookies";
import { SITE_URL } from "@/lib/env";
import { isValidPassword } from "@/lib/format";
import type { ActionState } from "@/lib/types";
import { he } from "@/messages/he";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function signIn(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const remember = fd.get("remember") === "on";
  if (!email || !password) return { error: he.login.badCredentials };

  const cookieStore = await cookies();
  if (remember) cookieStore.delete(SESSION_ONLY_COOKIE);
  else cookieStore.set(SESSION_ONLY_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });

  const supabase = await createClient({ sessionOnly: !remember });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "user_banned") return { error: he.login.disabled };
    if (error.code === "invalid_credentials") return { error: he.login.badCredentials };
    return { error: he.login.genericError };
  }
  redirect("/");
}

export async function requestReset(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, "email").toLowerCase();
  if (!email) return { error: he.login.genericError };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${SITE_URL()}/auth/confirm?next=/set-password`,
  });
  // Same answer whether or not the address exists.
  return { ok: true, message: he.login.resetSent };
}

export async function setPassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (!isValidPassword(password) || password !== confirm) return { error: he.setPassword.invalid };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) redirect("/login?error=link");

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "הסיסמה החדשה זהה לישנה" };
    if (error.code === "weak_password") return { error: he.setPassword.invalid };
    return { error: he.errors.generic };
  }

  // First password after an invite activates the account.
  const admin = createAdminClient();
  await admin.from("profiles").update({ status: "active" }).eq("id", uid).eq("status", "invited");

  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(SESSION_ONLY_COOKIE);
  redirect("/login");
}
