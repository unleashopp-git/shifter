-- New Supabase projects no longer grant table privileges to the API roles by
-- default, so grant exactly what the app needs. RLS still decides which rows.
-- TRUNCATE is revoked because RLS does not apply to it.
revoke all on public.profiles, public.rep_defaults from authenticated, anon;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.rep_defaults to authenticated;
grant select, insert, update, delete on public.profiles, public.rep_defaults to service_role;
