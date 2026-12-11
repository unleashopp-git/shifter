-- Stages 2–5: center settings, weekly submissions, assignments (draft and
-- published schedule), manager requests, change requests, load forecast.
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- This project gives the API roles no default table privileges, so every
-- table below gets explicit GRANTs at the end. RLS decides which rows.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.week_status as enum ('open', 'locked', 'draft', 'approved', 'published');
create type public.request_kind as enum ('work', 'constraint', 'off', 'friday_request', 'friday_no');
create type public.approval_status as enum ('pending', 'approved', 'rejected');
create type public.assignment_source as enum ('default', 'constraint', 'opener_request', 'manual');
create type public.assignment_status as enum ('confirmed', 'pending');
create type public.manager_request_status as enum ('pending', 'accepted', 'declined', 'cancelled');
create type public.change_kind as enum ('off', 'hours');

-- ---------------------------------------------------------------------------
-- settings: a single row. Every rule is a setting, not a hard-coded number.
-- ---------------------------------------------------------------------------
create table public.settings (
  id boolean primary key default true check (id),
  -- Center hours
  weekday_open time not null default '07:00',
  weekday_close time not null default '17:00',
  friday_open time not null default '07:00',
  friday_close time not null default '13:00',
  -- Default rep hours (used when a rep has no personal fixed hours)
  default_start time not null default '08:00',
  default_end time not null default '17:00',
  -- Weekday opening window (weekday_open → opener_window_end)
  opener_window_end time not null default '08:00',
  opener_min smallint not null default 2 check (opener_min between 0 and 20),
  opener_start time not null default '07:00',
  opener_end time not null default '16:00',
  -- Friday
  friday_start time not null default '08:00',
  friday_end time not null default '13:00',
  friday_min smallint not null default 6 check (friday_min between 0 and 50),
  friday_max smallint not null default 8 check (friday_max between 0 and 50),
  friday_openers smallint not null default 1 check (friday_openers between 0 and 10),
  friday_fill_from_rotation boolean not null default true,
  -- Constraints that do not hurt coverage are approved automatically
  auto_approve_constraints boolean not null default true,
  -- Weekly cycle (0 = Sunday). Used by the scheduled jobs in stage 6.
  cycle_open_dow smallint not null default 0 check (cycle_open_dow between 0 and 6),
  cycle_open_time time not null default '09:00',
  cycle_reminder_dow smallint not null default 3 check (cycle_reminder_dow between 0 and 6),
  cycle_reminder_time time not null default '18:00',
  cycle_lock_dow smallint not null default 4 check (cycle_lock_dow between 0 and 6),
  cycle_lock_time time not null default '12:00',
  email_includes_team boolean not null default true,
  updated_at timestamptz not null default now(),
  check (weekday_close > weekday_open),
  check (friday_close > friday_open),
  check (default_end > default_start),
  check (opener_end > opener_start),
  check (friday_end > friday_start),
  check (friday_max >= friday_min)
);

insert into public.settings (id) values (true);

-- ---------------------------------------------------------------------------
-- weeks: one row per scheduled week, start_date is a Sunday.
-- ---------------------------------------------------------------------------
create table public.weeks (
  id uuid primary key default gen_random_uuid(),
  start_date date not null unique check (extract(dow from start_date) = 0),
  status public.week_status not null default 'open',
  generated_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- submissions: a rep handed in the week (with an optional note).
create table public.submissions (
  week_id uuid not null references public.weeks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  note text,
  submitted_by uuid references public.profiles (id),
  submitted_at timestamptz not null default now(),
  primary key (week_id, user_id)
);

-- requests: one per rep per day of the submission.
create table public.requests (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.weeks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  date date not null,
  kind public.request_kind not null,
  start_time time,
  end_time time,
  note text,
  status public.approval_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (week_id, user_id, date),
  check (kind <> 'constraint' or (start_time is not null and end_time is not null and end_time > start_time))
);
create index requests_week_idx on public.requests (week_id);

-- assignments: the draft and, once published, the schedule. No row = not working.
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.weeks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  date date not null,
  start_time time not null,
  end_time time not null,
  source public.assignment_source not null default 'default',
  status public.assignment_status not null default 'confirmed',
  updated_at timestamptz not null default now(),
  unique (week_id, user_id, date),
  check (end_time > start_time)
);
create index assignments_date_idx on public.assignments (date);

-- manager_requests: the manager asks a rep to take other hours (e.g. open at 07:00).
create table public.manager_requests (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.weeks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  date date not null,
  start_time time not null,
  end_time time not null,
  reason text,
  status public.manager_request_status not null default 'pending',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (end_time > start_time)
);
create index manager_requests_week_idx on public.manager_requests (week_id);
create index manager_requests_user_idx on public.manager_requests (user_id, status);

-- change_requests: after publishing, a rep asks to change a day.
create table public.change_requests (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.weeks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete restrict,
  date date not null,
  kind public.change_kind not null,
  start_time time,
  end_time time,
  note text,
  status public.approval_status not null default 'pending',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id),
  check (kind <> 'hours' or (start_time is not null and end_time is not null and end_time > start_time))
);
create index change_requests_week_idx on public.change_requests (week_id);

-- load_forecast: expected reps per slot (chat volume). UI comes in stage 7.
create table public.load_forecast (
  id uuid primary key default gen_random_uuid(),
  date date,
  weekday smallint check (weekday between 0 and 6),
  slot_start time not null,
  slot_end time not null,
  expected_reps numeric(5, 2) not null check (expected_reps >= 0),
  created_at timestamptz not null default now(),
  check ((date is null) <> (weekday is null)),
  check (slot_end > slot_start)
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.week_status_of(wid uuid)
returns public.week_status
language sql stable security definer set search_path = ''
as $$
  select w.status from public.weeks w where w.id = wid
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();
create trigger weeks_touch before update on public.weeks for each row execute function public.touch_updated_at();
create trigger requests_touch before update on public.requests for each row execute function public.touch_updated_at();
create trigger assignments_touch before update on public.assignments for each row execute function public.touch_updated_at();

-- Reps see team names (not emails or phones) in the published schedule.
create or replace function public.team_directory()
returns table (id uuid, full_name text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.full_name from public.profiles p
  where (select auth.uid()) is not null and public.my_role() is not null
$$;

-- A rep answers a manager request. Accepting moves her assignment to the
-- requested hours; declining changes nothing else.
create or replace function public.respond_manager_request(request_id uuid, accept boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  r public.manager_requests;
begin
  select * into r from public.manager_requests where id = request_id for update;
  if r.id is null or r.user_id <> (select auth.uid()) then
    raise exception 'not found';
  end if;
  if r.status <> 'pending' then
    raise exception 'already answered';
  end if;

  update public.manager_requests
     set status = case when accept then 'accepted'::public.manager_request_status else 'declined'::public.manager_request_status end,
         responded_at = now()
   where id = request_id;

  if accept then
    insert into public.assignments (week_id, user_id, date, start_time, end_time, source, status)
    values (r.week_id, r.user_id, r.date, r.start_time, r.end_time, 'opener_request', 'confirmed')
    on conflict (week_id, user_id, date) do update
      set start_time = excluded.start_time, end_time = excluded.end_time,
          source = 'opener_request', status = 'confirmed';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.settings enable row level security;
alter table public.weeks enable row level security;
alter table public.submissions enable row level security;
alter table public.requests enable row level security;
alter table public.assignments enable row level security;
alter table public.manager_requests enable row level security;
alter table public.change_requests enable row level security;
alter table public.load_forecast enable row level security;

-- settings: everyone signed in reads; only admins change.
create policy "settings: read" on public.settings for select to authenticated using (true);
create policy "settings: admin update" on public.settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- weeks: everyone signed in reads; staff manage.
create policy "weeks: read" on public.weeks for select to authenticated using (true);
create policy "weeks: staff write" on public.weeks for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- submissions + requests: a rep reads hers and writes them while the week is open.
create policy "submissions: read own" on public.submissions for select to authenticated
  using (user_id = (select auth.uid()));
create policy "submissions: write own while open" on public.submissions for insert to authenticated
  with check (user_id = (select auth.uid()) and public.week_status_of(week_id) = 'open');
create policy "submissions: update own while open" on public.submissions for update to authenticated
  using (user_id = (select auth.uid()) and public.week_status_of(week_id) = 'open')
  with check (user_id = (select auth.uid()) and public.week_status_of(week_id) = 'open');
create policy "submissions: staff all" on public.submissions for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

create policy "requests: read own" on public.requests for select to authenticated
  using (user_id = (select auth.uid()));
create policy "requests: insert own while open" on public.requests for insert to authenticated
  with check (user_id = (select auth.uid()) and public.week_status_of(week_id) = 'open' and status = 'pending');
create policy "requests: update own while open" on public.requests for update to authenticated
  using (user_id = (select auth.uid()) and public.week_status_of(week_id) = 'open')
  with check (user_id = (select auth.uid()) and public.week_status_of(week_id) = 'open' and status = 'pending');
create policy "requests: staff all" on public.requests for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- assignments: the team reads a published week; staff manage everything.
create policy "assignments: read published" on public.assignments for select to authenticated
  using (public.week_status_of(week_id) = 'published');
create policy "assignments: staff all" on public.assignments for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- manager_requests: a rep reads hers (answers through respond_manager_request); staff manage.
create policy "manager_requests: read own" on public.manager_requests for select to authenticated
  using (user_id = (select auth.uid()));
create policy "manager_requests: staff all" on public.manager_requests for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- change_requests: a rep reads hers and asks for a change in a published week.
create policy "change_requests: read own" on public.change_requests for select to authenticated
  using (user_id = (select auth.uid()));
create policy "change_requests: insert own" on public.change_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and public.week_status_of(week_id) = 'published');
create policy "change_requests: staff all" on public.change_requests for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- load_forecast: staff only.
create policy "load_forecast: staff all" on public.load_forecast for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on public.settings, public.weeks, public.submissions, public.requests, public.assignments,
  public.manager_requests, public.change_requests, public.load_forecast from anon, authenticated;

grant select, update on public.settings to authenticated;
grant select, insert, update, delete on public.weeks, public.submissions, public.requests, public.assignments,
  public.manager_requests, public.change_requests, public.load_forecast to authenticated;
grant select, insert, update, delete on public.settings, public.weeks, public.submissions, public.requests,
  public.assignments, public.manager_requests, public.change_requests, public.load_forecast to service_role;

revoke execute on function public.week_status_of(uuid), public.touch_updated_at(), public.team_directory(),
  public.respond_manager_request(uuid, boolean) from public, anon, authenticated;
grant execute on function public.week_status_of(uuid), public.team_directory(),
  public.respond_manager_request(uuid, boolean) to authenticated;
