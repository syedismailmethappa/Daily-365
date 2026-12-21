-- Daily 365: Complete Database Schema, RPC Functions, Triggers & Row Level Security
-- Safe to run on top of the existing supabase/profiles.sql setup.
-- Run in Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. UTILITY FUNCTIONS
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 2. CORE REFERENCE TABLES
-- ============================================================================

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(trim(name)) >= 2),
  description text not null default '',
  head_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.work_schedules (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(trim(name)) >= 2),
  start_time time not null default '09:30',
  end_time time not null default '18:30',
  is_overnight boolean not null default false,
  break_duration_minutes integer not null default 60 check (break_duration_minutes >= 0 and break_duration_minutes <= 240),
  weekly_working_days integer[] not null default array[1,2,3,4,5,6],
  grace_period_minutes integer not null default 10 check (grace_period_minutes >= 0 and grace_period_minutes <= 120),
  late_threshold_minutes integer not null default 15 check (late_threshold_minutes >= 0 and late_threshold_minutes <= 240),
  half_day_threshold_minutes integer not null default 240 check (half_day_threshold_minutes >= 60 and half_day_threshold_minutes <= 720),
  department_id uuid references public.departments (id) on delete set null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.company_settings (
  id integer primary key default 1 check (id = 1),
  company_name text not null default 'Daily 365',
  company_logo_url text not null default '',
  timezone text not null default 'Asia/Kolkata',
  default_work_start time not null default '09:30',
  default_work_end time not null default '18:30',
  default_break_minutes integer not null default 60 check (default_break_minutes >= 0 and default_break_minutes <= 240),
  weekly_off_days integer[] not null default array[7],
  grace_period_minutes integer not null default 10 check (grace_period_minutes >= 0 and grace_period_minutes <= 120),
  late_threshold_minutes integer not null default 15 check (late_threshold_minutes >= 0 and late_threshold_minutes <= 240),
  half_day_threshold_minutes integer not null default 240 check (half_day_threshold_minutes >= 60 and half_day_threshold_minutes <= 720),
  casual_leave_quota integer not null default 12 check (casual_leave_quota >= 0),
  sick_leave_quota integer not null default 12 check (sick_leave_quota >= 0),
  personal_leave_quota integer not null default 6 check (personal_leave_quota >= 0),
  email_notifications_enabled boolean not null default true,
  attendance_notifications_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

insert into public.company_settings (id)
values (1)
on conflict (id) do nothing;

insert into public.work_schedules (
  name, start_time, end_time, is_overnight, break_duration_minutes,
  weekly_working_days, grace_period_minutes, late_threshold_minutes,
  half_day_threshold_minutes, is_default
)
values (
  'Standard Day Shift', '09:30', '18:30', false, 60,
  array[1,2,3,4,5,6], 10, 15, 240, true
)
on conflict (name) do nothing;

-- ============================================================================
-- 3. PROFILES (UPGRADES EXISTING TABLE IN-PLACE)
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists employee_id text,
  add column if not exists email text,
  add column if not exists phone text not null default '',
  add column if not exists department_id uuid references public.departments (id) on delete set null,
  add column if not exists designation text not null default '',
  add column if not exists role text not null default 'employee',
  add column if not exists joining_date date not null default current_date,
  add column if not exists employment_status text not null default 'active',
  add column if not exists work_schedule_id uuid references public.work_schedules (id) on delete set null,
  add column if not exists avatar_url text not null default '',
  add column if not exists notification_preferences jsonb not null default '{"email_leave": true, "email_attendance": false, "in_app": true}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_role_check'
  ) then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('admin', 'employee'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_employment_status_check'
  ) then
    alter table public.profiles
      add constraint profiles_employment_status_check check (employment_status in ('active', 'inactive', 'invited'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_employee_id_key'
  ) then
    alter table public.profiles
      add constraint profiles_employee_id_key unique (employee_id);
  end if;
end $$;

-- Backfill email from auth.users for pre-existing profiles
update public.profiles p
set email = lower(u.email)
from auth.users u
where p.id = u.id and (p.email is null or p.email = '');

create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_department on public.profiles (department_id);
create index if not exists idx_profiles_status on public.profiles (employment_status);
create index if not exists idx_profiles_email on public.profiles (lower(email));

-- Role check helper (SECURITY DEFINER avoids RLS recursion)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
      and employment_status = 'active'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Prevent non-admin employees from escalating privileges or altering HR fields
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    if new.role is distinct from old.role then
      raise exception 'Only administrators can change user roles.';
    end if;
    if new.employment_status is distinct from old.employment_status then
      raise exception 'Only administrators can change employment status.';
    end if;
    if new.employee_id is distinct from old.employee_id then
      raise exception 'Only administrators can change employee ID.';
    end if;
    if new.department_id is distinct from old.department_id then
      raise exception 'Only administrators can change department assignment.';
    end if;
    if new.designation is distinct from old.designation then
      raise exception 'Only administrators can change designation.';
    end if;
    if new.joining_date is distinct from old.joining_date then
      raise exception 'Only administrators can change joining date.';
    end if;
    if new.work_schedule_id is distinct from old.work_schedule_id then
      raise exception 'Only administrators can change work schedule.';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Email cannot be changed directly from profile settings.';
    end if;
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_escalation on public.profiles;
create trigger trg_prevent_profile_escalation
  before update on public.profiles
  for each row execute procedure public.prevent_profile_privilege_escalation();

-- Updated new-user trigger: ALWAYS assigns 'employee' role (never trusts client metadata for role!)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_default_schedule uuid;
begin
  select id into v_default_schedule
  from public.work_schedules
  where is_default = true
  order by created_at asc
  limit 1;

  insert into public.profiles (id, full_name, email, role, employment_status, work_schedule_id)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, ''), '@', 1)),
    lower(coalesce(new.email, '')),
    'employee',
    'active',
    v_default_schedule
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- 4. HOLIDAYS, ATTENDANCE, LEAVE REQUESTS, NOTIFICATIONS, AUDIT LOGS
-- ============================================================================

create table if not exists public.holidays (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2),
  holiday_date date not null unique,
  holiday_type text not null default 'public' check (holiday_type in ('public', 'company', 'optional')),
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_holidays_date on public.holidays (holiday_date);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.profiles (id) on delete cascade,
  work_date date not null,
  check_in_at timestamptz,
  check_out_at timestamptz,
  scheduled_start_at timestamptz,
  scheduled_end_at timestamptz,
  break_duration_minutes integer not null default 60 check (break_duration_minutes >= 0),
  total_work_minutes integer not null default 0 check (total_work_minutes >= 0),
  overtime_minutes integer not null default 0 check (overtime_minutes >= 0),
  late_minutes integer not null default 0 check (late_minutes >= 0),
  early_departure_minutes integer not null default 0 check (early_departure_minutes >= 0),
  status text not null check (status in ('present', 'late', 'absent', 'half_day', 'leave', 'holiday', 'weekly_off')),
  is_late boolean not null default false,
  is_early_departure boolean not null default false,
  is_overnight boolean not null default false,
  notes text not null default '',
  corrected_by uuid references public.profiles (id) on delete set null,
  corrected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_unique_employee_date unique (employee_id, work_date),
  constraint attendance_checkout_after_checkin check (check_out_at is null or check_in_at is null or check_out_at >= check_in_at)
);

create index if not exists idx_attendance_employee_date on public.attendance (employee_id, work_date desc);
create index if not exists idx_attendance_work_date on public.attendance (work_date desc);
create index if not exists idx_attendance_status on public.attendance (status);
create index if not exists idx_attendance_open_shift on public.attendance (employee_id) where check_in_at is not null and check_out_at is null;

create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.profiles (id) on delete cascade,
  leave_type text not null check (leave_type in ('casual', 'sick', 'personal', 'unpaid')),
  start_date date not null,
  end_date date not null,
  number_of_days numeric(5,1) not null check (number_of_days > 0),
  reason text not null check (char_length(trim(reason)) >= 5),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_comment text not null default '',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leave_valid_date_range check (end_date >= start_date)
);

create index if not exists idx_leave_employee on public.leave_requests (employee_id, start_date desc);
create index if not exists idx_leave_status on public.leave_requests (status, created_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'system' check (type in ('attendance', 'leave', 'employee', 'system')),
  is_read boolean not null default false,
  link text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_recipient on public.notifications (recipient_id, is_read, created_at desc);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_entity on public.audit_logs (entity_type, entity_id);

-- updated_at triggers
drop trigger if exists trg_departments_updated_at on public.departments;
create trigger trg_departments_updated_at before update on public.departments for each row execute procedure public.set_updated_at();

drop trigger if exists trg_work_schedules_updated_at on public.work_schedules;
create trigger trg_work_schedules_updated_at before update on public.work_schedules for each row execute procedure public.set_updated_at();

drop trigger if exists trg_holidays_updated_at on public.holidays;
create trigger trg_holidays_updated_at before update on public.holidays for each row execute procedure public.set_updated_at();

drop trigger if exists trg_attendance_updated_at on public.attendance;
create trigger trg_attendance_updated_at before update on public.attendance for each row execute procedure public.set_updated_at();

drop trigger if exists trg_leave_requests_updated_at on public.leave_requests;
create trigger trg_leave_requests_updated_at before update on public.leave_requests for each row execute procedure public.set_updated_at();

drop trigger if exists trg_company_settings_updated_at on public.company_settings;
create trigger trg_company_settings_updated_at before update on public.company_settings for each row execute procedure public.set_updated_at();

-- ============================================================================
-- 5. ATOMIC SERVER-SIDE RPC FUNCTIONS (NO RACE CONDITIONS, UTC TIMESTAMPS)
-- ============================================================================

-- Resolve effective schedule for an employee
create or replace function public.get_effective_schedule(p_employee_id uuid)
returns table (
  start_time time,
  end_time time,
  is_overnight boolean,
  break_duration_minutes integer,
  weekly_working_days integer[],
  grace_period_minutes integer,
  late_threshold_minutes integer,
  half_day_threshold_minutes integer,
  timezone text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_sched public.work_schedules%rowtype;
  v_profile public.profiles%rowtype;
  v_settings public.company_settings%rowtype;
begin
  select * into v_settings from public.company_settings where id = 1;
  v_tz := coalesce(nullif(v_settings.timezone, ''), 'Asia/Kolkata');

  select * into v_profile from public.profiles where id = p_employee_id;

  if v_profile.work_schedule_id is not null then
    select * into v_sched from public.work_schedules where id = v_profile.work_schedule_id;
  end if;

  if v_sched.id is null and v_profile.department_id is not null then
    select * into v_sched from public.work_schedules where department_id = v_profile.department_id order by created_at asc limit 1;
  end if;

  if v_sched.id is null then
    select * into v_sched from public.work_schedules where is_default = true order by created_at asc limit 1;
  end if;

  return query select
    coalesce(v_sched.start_time, v_settings.default_work_start, '09:30'::time),
    coalesce(v_sched.end_time, v_settings.default_work_end, '18:30'::time),
    coalesce(v_sched.is_overnight, coalesce(v_sched.end_time, v_settings.default_work_end, '18:30'::time) <= coalesce(v_sched.start_time, v_settings.default_work_start, '09:30'::time)),
    coalesce(v_sched.break_duration_minutes, v_settings.default_break_minutes, 60),
    coalesce(v_sched.weekly_working_days, array[1,2,3,4,5,6]),
    coalesce(v_sched.grace_period_minutes, v_settings.grace_period_minutes, 10),
    coalesce(v_sched.late_threshold_minutes, v_settings.late_threshold_minutes, 15),
    coalesce(v_sched.half_day_threshold_minutes, v_settings.half_day_threshold_minutes, 240),
    v_tz;
end;
$$;

-- Employee Check-In
create or replace function public.employee_check_in(p_notes text default '')
returns public.attendance
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_now timestamptz := now();
  v_profile public.profiles%rowtype;
  v_sched record;
  v_work_date date;
  v_scheduled_start timestamptz;
  v_scheduled_end timestamptz;
  v_minutes_past_start integer;
  v_late_minutes integer := 0;
  v_is_late boolean := false;
  v_status text := 'present';
  v_existing public.attendance%rowtype;
  v_result public.attendance%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if v_profile.id is null or v_profile.employment_status <> 'active' then
    raise exception 'Your employee account is not active.';
  end if;

  select * into v_sched from public.get_effective_schedule(v_uid);

  -- Compute workday date in company timezone (Asia/Kolkata by default)
  v_work_date := (v_now at time zone v_sched.timezone)::date;

  -- Prevent duplicate open shift across midnight (overnight shifts)
  select * into v_existing
  from public.attendance
  where employee_id = v_uid
    and check_in_at is not null
    and check_out_at is null
  order by check_in_at desc
  limit 1;

  if v_existing.id is not null then
    raise exception 'You already have an active check-in for %. Please check out first.', v_existing.work_date;
  end if;

  -- Check if already checked in today
  select * into v_existing
  from public.attendance
  where employee_id = v_uid
    and work_date = v_work_date
  for update;

  if v_existing.id is not null and v_existing.check_in_at is not null then
    raise exception 'You have already checked in today (%).', v_work_date;
  end if;

  v_scheduled_start := (v_work_date + v_sched.start_time) at time zone v_sched.timezone;
  if v_sched.is_overnight or v_sched.end_time <= v_sched.start_time then
    v_scheduled_end := ((v_work_date + 1) + v_sched.end_time) at time zone v_sched.timezone;
  else
    v_scheduled_end := (v_work_date + v_sched.end_time) at time zone v_sched.timezone;
  end if;

  v_minutes_past_start := floor(extract(epoch from (v_now - v_scheduled_start)) / 60.0)::integer;
  if v_minutes_past_start > v_sched.grace_period_minutes then
    v_late_minutes := v_minutes_past_start;
    if v_minutes_past_start >= v_sched.late_threshold_minutes then
      v_is_late := true;
      v_status := 'late';
    end if;
  end if;

  insert into public.attendance (
    employee_id, work_date, check_in_at, scheduled_start_at, scheduled_end_at,
    break_duration_minutes, late_minutes, is_late, is_overnight, status, notes
  )
  values (
    v_uid, v_work_date, v_now, v_scheduled_start, v_scheduled_end,
    v_sched.break_duration_minutes, v_late_minutes, v_is_late, v_sched.is_overnight, v_status,
    coalesce(left(trim(p_notes), 500), '')
  )
  on conflict (employee_id, work_date) do update
    set check_in_at = excluded.check_in_at,
        scheduled_start_at = excluded.scheduled_start_at,
        scheduled_end_at = excluded.scheduled_end_at,
        break_duration_minutes = excluded.break_duration_minutes,
        late_minutes = excluded.late_minutes,
        is_late = excluded.is_late,
        is_overnight = excluded.is_overnight,
        status = excluded.status,
        notes = case when excluded.notes <> '' then excluded.notes else public.attendance.notes end
    where public.attendance.check_in_at is null
  returning * into v_result;

  if v_result.id is null then
    raise exception 'You have already checked in today (%).', v_work_date;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_uid, 'check_in', 'attendance', v_result.id,
    jsonb_build_object('work_date', v_work_date, 'check_in_at', v_now, 'status', v_result.status, 'late_minutes', v_result.late_minutes)
  );

  return v_result;
end;
$$;

revoke all on function public.employee_check_in(text) from public;
grant execute on function public.employee_check_in(text) to authenticated;

-- Employee Check-Out (handles overnight shifts seamlessly)
create or replace function public.employee_check_out(p_notes text default '')
returns public.attendance
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_now timestamptz := now();
  v_row public.attendance%rowtype;
  v_sched record;
  v_raw_minutes integer;
  v_break integer;
  v_net_minutes integer;
  v_scheduled_net integer;
  v_overtime integer := 0;
  v_early integer := 0;
  v_is_early boolean := false;
  v_status text;
  v_result public.attendance%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  -- Lock the latest open shift (supports overnight shifts)
  select * into v_row
  from public.attendance
  where employee_id = v_uid
    and check_in_at is not null
    and check_out_at is null
  order by check_in_at desc
  limit 1
  for update;

  if v_row.id is null then
    raise exception 'No active check-in found. Please check in first.';
  end if;

  select * into v_sched from public.get_effective_schedule(v_uid);

  v_raw_minutes := greatest(0, floor(extract(epoch from (v_now - v_row.check_in_at)) / 60.0)::integer);
  v_break := case when v_raw_minutes > v_row.break_duration_minutes then v_row.break_duration_minutes else 0 end;
  v_net_minutes := greatest(0, v_raw_minutes - v_break);

  if v_row.scheduled_start_at is not null and v_row.scheduled_end_at is not null then
    v_scheduled_net := greatest(
      0,
      floor(extract(epoch from (v_row.scheduled_end_at - v_row.scheduled_start_at)) / 60.0)::integer
        - v_row.break_duration_minutes
    );
    v_overtime := greatest(0, v_net_minutes - v_scheduled_net);
    v_early := greatest(0, floor(extract(epoch from (v_row.scheduled_end_at - v_now)) / 60.0)::integer);
    v_is_early := v_early > 0;
  end if;

  v_status := v_row.status;
  if v_net_minutes < v_sched.half_day_threshold_minutes then
    v_status := 'half_day';
  end if;

  update public.attendance
  set check_out_at = v_now,
      total_work_minutes = v_net_minutes,
      overtime_minutes = v_overtime,
      early_departure_minutes = v_early,
      is_early_departure = v_is_early,
      status = v_status,
      notes = case
        when coalesce(trim(p_notes), '') <> '' then
          case when notes <> '' then notes || E'\n' || left(trim(p_notes), 500) else left(trim(p_notes), 500) end
        else notes
      end
  where id = v_row.id
  returning * into v_result;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_uid, 'check_out', 'attendance', v_result.id,
    jsonb_build_object(
      'work_date', v_result.work_date,
      'check_out_at', v_now,
      'total_work_minutes', v_net_minutes,
      'overtime_minutes', v_overtime,
      'status', v_result.status
    )
  );

  return v_result;
end;
$$;

revoke all on function public.employee_check_out(text) from public;
grant execute on function public.employee_check_out(text) to authenticated;

-- Admin audited attendance correction / manual entry
create or replace function public.admin_upsert_attendance(
  p_employee_id uuid,
  p_work_date date,
  p_check_in_at timestamptz,
  p_check_out_at timestamptz,
  p_status text,
  p_notes text default ''
)
returns public.attendance
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_old public.attendance%rowtype;
  v_sched record;
  v_raw_minutes integer := 0;
  v_net_minutes integer := 0;
  v_break integer := 0;
  v_scheduled_start timestamptz;
  v_scheduled_end timestamptz;
  v_scheduled_net integer := 0;
  v_overtime integer := 0;
  v_late_minutes integer := 0;
  v_early_minutes integer := 0;
  v_result public.attendance%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can modify attendance records.';
  end if;

  if p_status not in ('present', 'late', 'absent', 'half_day', 'leave', 'holiday', 'weekly_off') then
    raise exception 'Invalid attendance status.';
  end if;

  if p_check_in_at is not null and p_check_out_at is not null and p_check_out_at < p_check_in_at then
    raise exception 'Check-out time cannot be earlier than check-in time.';
  end if;

  select * into v_old from public.attendance where employee_id = p_employee_id and work_date = p_work_date;
  select * into v_sched from public.get_effective_schedule(p_employee_id);

  v_scheduled_start := (p_work_date + v_sched.start_time) at time zone v_sched.timezone;
  if v_sched.is_overnight or v_sched.end_time <= v_sched.start_time then
    v_scheduled_end := ((p_work_date + 1) + v_sched.end_time) at time zone v_sched.timezone;
  else
    v_scheduled_end := (p_work_date + v_sched.end_time) at time zone v_sched.timezone;
  end if;

  v_break := v_sched.break_duration_minutes;

  if p_check_in_at is not null then
    v_late_minutes := greatest(0, floor(extract(epoch from (p_check_in_at - v_scheduled_start)) / 60.0)::integer);
    if v_late_minutes <= v_sched.grace_period_minutes then
      v_late_minutes := 0;
    end if;
  end if;

  if p_check_in_at is not null and p_check_out_at is not null then
    v_raw_minutes := greatest(0, floor(extract(epoch from (p_check_out_at - p_check_in_at)) / 60.0)::integer);
    v_net_minutes := greatest(0, v_raw_minutes - case when v_raw_minutes > v_break then v_break else 0 end);
    v_scheduled_net := greatest(0, floor(extract(epoch from (v_scheduled_end - v_scheduled_start)) / 60.0)::integer - v_break);
    v_overtime := greatest(0, v_net_minutes - v_scheduled_net);
    v_early_minutes := greatest(0, floor(extract(epoch from (v_scheduled_end - p_check_out_at)) / 60.0)::integer);
  end if;

  insert into public.attendance (
    employee_id, work_date, check_in_at, check_out_at,
    scheduled_start_at, scheduled_end_at, break_duration_minutes,
    total_work_minutes, overtime_minutes, late_minutes, early_departure_minutes,
    is_late, is_early_departure, is_overnight, status, notes, corrected_by, corrected_at
  )
  values (
    p_employee_id, p_work_date, p_check_in_at, p_check_out_at,
    v_scheduled_start, v_scheduled_end, v_break,
    v_net_minutes, v_overtime, v_late_minutes, v_early_minutes,
    (v_late_minutes >= v_sched.late_threshold_minutes and p_status in ('present', 'late')),
    (v_early_minutes > 0 and p_check_out_at is not null),
    v_sched.is_overnight, p_status, coalesce(left(trim(p_notes), 500), ''),
    v_admin_id, now()
  )
  on conflict (employee_id, work_date) do update
    set check_in_at = excluded.check_in_at,
        check_out_at = excluded.check_out_at,
        scheduled_start_at = excluded.scheduled_start_at,
        scheduled_end_at = excluded.scheduled_end_at,
        break_duration_minutes = excluded.break_duration_minutes,
        total_work_minutes = excluded.total_work_minutes,
        overtime_minutes = excluded.overtime_minutes,
        late_minutes = excluded.late_minutes,
        early_departure_minutes = excluded.early_departure_minutes,
        is_late = excluded.is_late,
        is_early_departure = excluded.is_early_departure,
        is_overnight = excluded.is_overnight,
        status = excluded.status,
        notes = excluded.notes,
        corrected_by = v_admin_id,
        corrected_at = now()
  returning * into v_result;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_admin_id, 'admin_attendance_correction', 'attendance', v_result.id,
    jsonb_build_object(
      'employee_id', p_employee_id,
      'work_date', p_work_date,
      'previous_status', v_old.status,
      'new_status', v_result.status,
      'previous_check_in', v_old.check_in_at,
      'new_check_in', v_result.check_in_at,
      'previous_check_out', v_old.check_out_at,
      'new_check_out', v_result.check_out_at,
      'notes', v_result.notes
    )
  );

  return v_result;
end;
$$;

revoke all on function public.admin_upsert_attendance(uuid, date, timestamptz, timestamptz, text, text) from public;
grant execute on function public.admin_upsert_attendance(uuid, date, timestamptz, timestamptz, text, text) to authenticated;

-- Submit leave request with overlap check & working day calculation
create or replace function public.submit_leave_request(
  p_leave_type text,
  p_start_date date,
  p_end_date date,
  p_reason text
)
returns public.leave_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_profile public.profiles%rowtype;
  v_sched record;
  v_overlap_count integer;
  v_day date;
  v_days integer := 0;
  v_result public.leave_requests%rowtype;
  v_admin record;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if v_profile.id is null or v_profile.employment_status <> 'active' then
    raise exception 'Your employee account is not active.';
  end if;

  if p_leave_type not in ('casual', 'sick', 'personal', 'unpaid') then
    raise exception 'Invalid leave type.';
  end if;

  if p_end_date < p_start_date then
    raise exception 'End date cannot be before start date.';
  end if;

  if char_length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Please provide a brief reason (at least 5 characters).';
  end if;

  select count(*) into v_overlap_count
  from public.leave_requests
  where employee_id = v_uid
    and status in ('pending', 'approved')
    and start_date <= p_end_date
    and end_date >= p_start_date;

  if v_overlap_count > 0 then
    raise exception 'You already have a pending or approved leave request overlapping these dates.';
  end if;

  select * into v_sched from public.get_effective_schedule(v_uid);

  v_day := p_start_date;
  while v_day <= p_end_date loop
    if extract(isodow from v_day)::integer = any(v_sched.weekly_working_days)
       and not exists (select 1 from public.holidays where holiday_date = v_day) then
      v_days := v_days + 1;
    end if;
    v_day := v_day + 1;
  end loop;

  if v_days = 0 then
    raise exception 'Selected dates only contain holidays or weekly off days.';
  end if;

  insert into public.leave_requests (
    employee_id, leave_type, start_date, end_date, number_of_days, reason, status
  )
  values (
    v_uid, p_leave_type, p_start_date, p_end_date, v_days, left(trim(p_reason), 1000), 'pending'
  )
  returning * into v_result;

  for v_admin in
    select id from public.profiles where role = 'admin' and employment_status = 'active'
  loop
    insert into public.notifications (recipient_id, title, message, type, link)
    values (
      v_admin.id,
      'New Leave Request',
      format('%s requested %s day(s) of %s leave (%s to %s).', v_profile.full_name, v_days, p_leave_type, p_start_date, p_end_date),
      'leave',
      '/leave'
    );
  end loop;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_uid, 'leave_submitted', 'leave_requests', v_result.id,
    jsonb_build_object('leave_type', p_leave_type, 'start_date', p_start_date, 'end_date', p_end_date, 'days', v_days)
  );

  return v_result;
end;
$$;

revoke all on function public.submit_leave_request(text, date, date, text) from public;
grant execute on function public.submit_leave_request(text, date, date, text) to authenticated;

-- Admin Approve / Reject Leave Request
create or replace function public.review_leave_request(
  p_leave_id uuid,
  p_decision text,
  p_comment text default ''
)
returns public.leave_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_req public.leave_requests%rowtype;
  v_sched record;
  v_day date;
  v_result public.leave_requests%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can review leave requests.';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected.';
  end if;

  select * into v_req from public.leave_requests where id = p_leave_id for update;
  if v_req.id is null then
    raise exception 'Leave request not found.';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'This leave request has already been %.', v_req.status;
  end if;

  update public.leave_requests
  set status = p_decision,
      admin_comment = coalesce(left(trim(p_comment), 500), ''),
      reviewed_by = v_admin_id,
      reviewed_at = now()
  where id = p_leave_id
  returning * into v_result;

  if p_decision = 'approved' then
    select * into v_sched from public.get_effective_schedule(v_req.employee_id);
    v_day := v_req.start_date;
    while v_day <= v_req.end_date loop
      if extract(isodow from v_day)::integer = any(v_sched.weekly_working_days)
         and not exists (select 1 from public.holidays where holiday_date = v_day) then
        insert into public.attendance (employee_id, work_date, status, notes, corrected_by, corrected_at)
        values (
          v_req.employee_id, v_day, 'leave',
          format('Approved %s leave', v_req.leave_type), v_admin_id, now()
        )
        on conflict (employee_id, work_date) do update
          set status = 'leave',
              notes = excluded.notes,
              corrected_by = v_admin_id,
              corrected_at = now()
          where public.attendance.check_in_at is null;
      end if;
      v_day := v_day + 1;
    end loop;
  end if;

  insert into public.notifications (recipient_id, title, message, type, link)
  values (
    v_req.employee_id,
    format('Leave Request %s', initcap(p_decision)),
    format('Your %s leave (%s to %s) has been %s.%s',
      v_req.leave_type, v_req.start_date, v_req.end_date, p_decision,
      case when coalesce(trim(p_comment), '') <> '' then ' Note: ' || trim(p_comment) else '' end
    ),
    'leave',
    '/leave'
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_admin_id, 'leave_' || p_decision, 'leave_requests', v_result.id,
    jsonb_build_object('employee_id', v_req.employee_id, 'decision', p_decision, 'comment', v_result.admin_comment)
  );

  return v_result;
end;
$$;

revoke all on function public.review_leave_request(uuid, text, text) from public;
grant execute on function public.review_leave_request(uuid, text, text) to authenticated;

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.departments enable row level security;
alter table public.work_schedules enable row level security;
alter table public.company_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.holidays enable row level security;
alter table public.attendance enable row level security;
alter table public.leave_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Lock down default grants
revoke all on public.departments, public.work_schedules, public.company_settings,
  public.profiles, public.holidays, public.attendance, public.leave_requests,
  public.notifications, public.audit_logs from anon, authenticated;

grant select, insert, update, delete on public.departments to authenticated;
grant select, insert, update, delete on public.work_schedules to authenticated;
grant select, update on public.company_settings to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.holidays to authenticated;
grant select on public.attendance to authenticated;
grant select, insert, update on public.leave_requests to authenticated;
grant select, insert, update, delete on public.notifications to authenticated;
grant select on public.audit_logs to authenticated;

-- departments
drop policy if exists "Authenticated read departments" on public.departments;
create policy "Authenticated read departments" on public.departments for select to authenticated using (true);
drop policy if exists "Admin manage departments" on public.departments;
create policy "Admin manage departments" on public.departments for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- work_schedules
drop policy if exists "Authenticated read schedules" on public.work_schedules;
create policy "Authenticated read schedules" on public.work_schedules for select to authenticated using (true);
drop policy if exists "Admin manage schedules" on public.work_schedules;
create policy "Admin manage schedules" on public.work_schedules for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- company_settings
drop policy if exists "Authenticated read settings" on public.company_settings;
create policy "Authenticated read settings" on public.company_settings for select to authenticated using (true);
drop policy if exists "Admin update settings" on public.company_settings;
create policy "Admin update settings" on public.company_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- profiles
drop policy if exists "Users can read their own profile" on public.profiles;
drop policy if exists "Users read own profile or admin reads all" on public.profiles;
create policy "Users read own profile or admin reads all" on public.profiles for select to authenticated
  using ((select auth.uid()) = id or public.is_admin());

drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "Users update own profile or admin updates all" on public.profiles;
create policy "Users update own profile or admin updates all" on public.profiles for update to authenticated
  using ((select auth.uid()) = id or public.is_admin())
  with check ((select auth.uid()) = id or public.is_admin());

-- holidays
drop policy if exists "Authenticated read holidays" on public.holidays;
create policy "Authenticated read holidays" on public.holidays for select to authenticated using (true);
drop policy if exists "Admin manage holidays" on public.holidays;
create policy "Admin manage holidays" on public.holidays for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- attendance (read-only directly; all mutations go through SECURITY DEFINER RPCs)
drop policy if exists "Employee reads own attendance or admin reads all" on public.attendance;
create policy "Employee reads own attendance or admin reads all" on public.attendance for select to authenticated
  using (employee_id = (select auth.uid()) or public.is_admin());

-- leave_requests
drop policy if exists "Employee reads own leave or admin reads all" on public.leave_requests;
create policy "Employee reads own leave or admin reads all" on public.leave_requests for select to authenticated
  using (employee_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Admin updates leave requests" on public.leave_requests;
create policy "Admin updates leave requests" on public.leave_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- notifications
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()));

drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

drop policy if exists "Users delete own notifications" on public.notifications;
create policy "Users delete own notifications" on public.notifications for delete to authenticated
  using (recipient_id = (select auth.uid()));

drop policy if exists "Admin create notifications" on public.notifications;
create policy "Admin create notifications" on public.notifications for insert to authenticated
  with check (public.is_admin());

-- audit_logs (admin read-only, immutable)
drop policy if exists "Admin reads audit logs" on public.audit_logs;
create policy "Admin reads audit logs" on public.audit_logs for select to authenticated
  using (public.is_admin());

-- ============================================================================
-- 7. BOOTSTRAP FIRST ADMIN (RUN MANUALLY IN SQL EDITOR WITH YOUR EMAIL)
-- ============================================================================
-- update public.profiles
-- set role = 'admin', employment_status = 'active'
-- where lower(email) = 'your-admin-email@company.com';
