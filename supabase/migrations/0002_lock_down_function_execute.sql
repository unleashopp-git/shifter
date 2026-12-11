-- Trigger functions never need to be callable through the API, and anon
-- needs none of the helpers. Signed-in users keep the helpers that RLS
-- policies call.
revoke execute on function public.guard_profile_update(), public.handle_new_user(), public.handle_user_email_change(), public.my_role(), public.is_staff(), public.is_admin(), public.role_of(uuid) from public, anon, authenticated;
grant execute on function public.my_role(), public.is_staff(), public.is_admin(), public.role_of(uuid) to authenticated;
