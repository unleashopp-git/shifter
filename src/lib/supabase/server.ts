import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";
import { SESSION_ONLY_COOKIE, applyRemember } from "./cookies";

/** Supabase client acting as the signed-in user (RLS applies). */
export async function createClient(opts: { sessionOnly?: boolean } = {}) {
  const cookieStore = await cookies();
  // Supabase reads Date.now() while loading the session. Tell Cache Components
  // this is request-time work so it doesn't fail the prerender.
  await io();
  const sessionOnly = opts.sessionOnly ?? cookieStore.get(SESSION_ONLY_COOKIE)?.value === "1";

  return createServerClient(SUPABASE_URL(), SUPABASE_PUBLISHABLE_KEY(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, applyRemember(options, sessionOnly)),
          );
        } catch {
          // Called from a Server Component: cookies are read-only there.
          // The proxy refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}
