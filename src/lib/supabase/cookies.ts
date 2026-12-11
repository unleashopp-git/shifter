import type { CookieOptions } from "@supabase/ssr";

/** Cookie set at login when "stay signed in" is unchecked. */
export const SESSION_ONLY_COOKIE = "sm_session_only";

/** Drop the expiry so the browser forgets auth cookies when it closes. */
export function applyRemember(options: CookieOptions, sessionOnly: boolean): CookieOptions {
  if (!sessionOnly || options.maxAge === 0) return options;
  const rest = { ...options };
  delete rest.maxAge;
  delete rest.expires;
  return rest;
}
