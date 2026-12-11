-- Stage 1: users, roles, rep defaults and Row Level Security.
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('rep', 'manager', 'admin');
create type public.user_status as enum ('invited', 'active', 'disabled');
create type public.friday_mode as enum ('none', 'rotation', 'fixed_opener');

-- ---------------------------------------------------------------------------
-- profiles: one row per auth user (id = auth.users.id)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  full_name text not null default '',
  phone text,
  email text not null,
  role public.user_role not null default 'rep',
  status public.user_status not null default 'invited',
  start_date date,
  is_fixed_opener boolean not null default false,
  friday_mode public.friday_mode not null default 'rotation',
  notify_schedule_published boolean not null default true,
  notify_submission_reminder boolean not null default true,
  notify_manager_requests boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_role_idx on public.profiles (role);
create index profiles_status_idx on public.profiles (status);

-- ---------------------------------------------------------------------------
-- rep_defaults: fixed hours per weekday (0 = Sunday … 4 = Thursday)
-- ---------------------------------------------------------------------------
create table public.rep_defaults (
  user_id uuid not null references public.profiles (id) on delete restrict,
  weekday smallint not null check (weekday between 0 and 4),
  start_time time not null default '08:00',
  end_time time not null default '17:00',
  primary key (user_id, weekday),
  check (end_time > start_time)
);

-- ---------------------------------------------------------------------------
-- Helpers (security definer so policies can read the caller's role without
-- recursing into profiles' own RLS)
-- ---------------------------------------------------------------------------
create or replace function public.my_role()
returns public.user_role
language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = (select auth.uid()) and p.status = 'active'
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.my_role() in ('manager', 'admin'), false)
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.my_role() = 'admin', false)
$$;

create or replace function public.role_of(uid uuid)
returns public.user_role
language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p where p.id = uid
$$;

-- ---------------------------------------------------------------------------
-- New auth user → profile (+ default hours). Invite metadata carries
-- full_name and role.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_role public.user_role;
begin
  v_role := coalesce(nullif(new.raw_user_meta_data ->> 'role', '')::public.user_role, 'rep');

  insert into public.profiles (id, email, full_name, role, status, start_date)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    v_role,
    case when new.invited_at is not null then 'invited'::public.user_status else 'active'::public.user_status end,
    current_date
  );

  if v_role <> 'admin' then
    insert into public.rep_defaults (user_id, weekday)
    select new.id, d from generate_series(0, 4) as d;
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in step with the confirmed auth email.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = lower(new.email) where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- ---------------------------------------------------------------------------
-- Column guard: what each role may change on a profile row.
-- RLS decides which rows; this decides which columns.
-- Service role / SQL editor (no auth.uid()) is not restricted.
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  new.updated_at := now();

  if v_me is null then
    return new;
  end if;

  if new.id is distinct from old.id or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at then
    raise exception 'id, email and created_at are managed by the system';
  end if;

  if public.is_admin() then
    if new.id = v_me and (new.role <> 'admin' or new.status <> 'active') then
      raise exception 'admins cannot demote or disable themselves';
    end if;
    return new;
  end if;

  -- Managers on a rep (not themselves): everything except promoting.
  if public.is_staff() and old.role = 'rep' and new.id <> v_me then
    if new.role <> 'rep' then
      raise exception 'only an admin can change roles';
    end if;
    return new;
  end if;

  -- Anyone on their own row: personal fields only.
  if new.id = v_me then
    if new.role is distinct from old.role
       or new.status is distinct from old.status
       or new.start_date is distinct from old.start_date
       or new.is_fixed_opener is distinct from old.is_fixed_opener
       or new.friday_mode is distinct from old.friday_mode then
      raise exception 'you can only change your own name, phone and notifications';
    end if;
    return new;
  end if;

  raise exception 'not allowed';
end;
$$;

create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.rep_defaults enable row level security;

-- profiles: read own; staff read everyone.
create policy "profiles: read own" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles: staff read all" on public.profiles
  for select to authenticated
  using ((select public.is_staff()));

-- profiles: update own (column guard limits fields); managers update reps;
-- admins update anyone. No insert (trigger only) and no delete (never).
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "profiles: manager updates reps" on public.profiles
  for update to authenticated
  using ((select public.is_staff()) and role = 'rep')
  with check ((select public.is_staff()) and role = 'rep');

create policy "profiles: admin updates all" on public.profiles
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- rep_defaults: read own; staff read all; managers write reps', admins anyone's.
create policy "rep_defaults: read own" on public.rep_defaults
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "rep_defaults: staff read all" on public.rep_defaults
  for select to authenticated
  using ((select public.is_staff()));

create policy "rep_defaults: staff write" on public.rep_defaults
  for all to authenticated
  using ((select public.is_admin()) or ((select public.is_staff()) and public.role_of(user_id) = 'rep'))
  with check ((select public.is_admin()) or ((select public.is_staff()) and public.role_of(user_id) = 'rep'));

-- Supabase exposes public tables to the API roles; keep anon out entirely.
revoke all on public.profiles from anon;
revoke all on public.rep_defaults from anon;
revoke insert, delete on public.profiles from authenticated;
