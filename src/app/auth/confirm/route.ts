import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing route for every auth email (invite, password reset, email change).
 * The email templates link here with ?token_hash=…&type=… (see README).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  const supabase = await createClient();
  let ok = false;

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  if (!ok) return NextResponse.redirect(`${origin}/login?error=link`);

  let next = "/";
  if (type === "invite") next = "/set-password?mode=invite";
  else if (type === "recovery") next = "/set-password?mode=reset";
  else if (type === "email_change" || type === "email") next = "/profile?email=changed";
  else {
    const requested = searchParams.get("next") ?? "/";
    next = requested.startsWith("/") && !requested.startsWith("//") ? requested : "/";
  }
  return NextResponse.redirect(`${origin}${next}`);
}
