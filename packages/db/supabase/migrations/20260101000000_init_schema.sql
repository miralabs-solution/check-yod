-- Alumni Event Headcount & Table Planner (MVP Phase 1)
-- Schema, Views, Atomic RPCs, and Row Level Security

create extension if not exists "pgcrypto";

-- 1. Events
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  event_date text not null,
  venue text not null,
  seats_per_table int not null default 10 check (seats_per_table > 0),
  staff_contact text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);

-- 2. Generations (Master Data)
create table if not exists public.generations (
  id int primary key check (id > 0),
  label text not null,
  rep_name text,
  rep_contact text
);

-- 3. Headcount Reports (Audit Log & Source of Truth)
create table if not exists public.headcount_reports (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  generation_id int not null references public.generations(id) on delete restrict,
  action_type text not null check (action_type in ('add', 'set_total', 'revert')),
  delta int not null,
  resulting_total int not null check (resulting_total >= 0),
  note text,
  reporter_name text,
  reporter_phone text,
  source text not null default 'public' check (source in ('public', 'staff')),
  created_at timestamptz not null default now()
);

create index if not exists idx_headcount_reports_event_gen_created
  on public.headcount_reports (event_id, generation_id, created_at desc);

create index if not exists idx_headcount_reports_event_created
  on public.headcount_reports (event_id, created_at desc);

-- 4. Feedbacks
create table if not exists public.feedbacks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  rating text not null check (rating in ('easy', 'ok', 'hard')),
  comment text,
  created_at timestamptz not null default now()
);

create index if not exists idx_feedbacks_event_created
  on public.feedbacks (event_id, created_at desc);

-- 5. Onboarded Admin Users (Email allowlist for Supabase Auth)
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(trim(email))),
  display_name text,
  role text not null default 'staff' check (role in ('admin', 'staff')),
  is_active boolean not null default true,
  onboarded_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 6. Summary View per Event x Generation
create or replace view public.v_event_generation_summary as
select
  e.id as event_id,
  g.id as generation_id,
  g.label,
  g.rep_name,
  g.rep_contact,
  coalesce(latest.resulting_total, 0) as current_headcount,
  latest.id as latest_report_id,
  latest.note as latest_note,
  latest.reporter_name as latest_reporter_name,
  latest.source as latest_source,
  latest.created_at as latest_updated_at
from public.events e
cross join public.generations g
left join lateral (
  select
    r.id,
    r.resulting_total,
    r.note,
    r.reporter_name,
    r.source,
    r.created_at
  from public.headcount_reports r
  where r.event_id = e.id
    and r.generation_id = g.id
  order by r.created_at desc, r.id desc
  limit 1
) latest on true;

-- 7. Atomic RPC: Submit Headcount Report (prevents concurrent race conditions)
create or replace function public.submit_headcount_report(
  p_event_id uuid,
  p_generation_id int,
  p_action_type text,
  p_amount int,
  p_note text default null,
  p_reporter_name text default null,
  p_reporter_phone text default null,
  p_source text default 'public'
)
returns public.headcount_reports
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_status text;
  v_current_total int := 0;
  v_new_total int;
  v_delta int;
  v_inserted public.headcount_reports;
begin
  if p_action_type not in ('add', 'set_total') then
    raise exception 'INVALID_ACTION_TYPE';
  end if;

  if p_source not in ('public', 'staff') then
    raise exception 'INVALID_SOURCE';
  end if;

  if p_amount < 0 then
    raise exception 'NEGATIVE_AMOUNT';
  end if;

  -- Lock this (event, generation) pair for the duration of the transaction
  perform pg_advisory_xact_lock(hashtext(p_event_id::text || ':' || p_generation_id::text));

  select status into v_event_status
  from public.events
  where id = p_event_id;

  if v_event_status is null then
    raise exception 'EVENT_NOT_FOUND';
  end if;

  if p_source = 'public' and v_event_status <> 'open' then
    raise exception 'EVENT_CLOSED';
  end if;

  if not exists (select 1 from public.generations where id = p_generation_id) then
    raise exception 'GENERATION_NOT_FOUND';
  end if;

  select coalesce(r.resulting_total, 0)
  into v_current_total
  from public.headcount_reports r
  where r.event_id = p_event_id
    and r.generation_id = p_generation_id
  order by r.created_at desc, r.id desc
  limit 1;

  v_current_total := coalesce(v_current_total, 0);

  if p_action_type = 'add' then
    v_new_total := v_current_total + p_amount;
    v_delta := p_amount;
  else
    v_new_total := p_amount;
    v_delta := p_amount - v_current_total;
  end if;

  if v_new_total < 0 then
    raise exception 'RESULTING_TOTAL_NEGATIVE';
  end if;

  insert into public.headcount_reports (
    event_id,
    generation_id,
    action_type,
    delta,
    resulting_total,
    note,
    reporter_name,
    reporter_phone,
    source
  )
  values (
    p_event_id,
    p_generation_id,
    p_action_type,
    v_delta,
    v_new_total,
    nullif(trim(coalesce(p_note, '')), ''),
    nullif(trim(coalesce(p_reporter_name, '')), ''),
    nullif(trim(coalesce(p_reporter_phone, '')), ''),
    p_source
  )
  returning * into v_inserted;

  return v_inserted;
end;
$$;

-- 8. Atomic RPC: Revert Latest Headcount Report for a Generation
create or replace function public.revert_headcount_report(
  p_report_id uuid,
  p_staff_name text default null
)
returns public.headcount_reports
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target public.headcount_reports;
  v_latest_id uuid;
  v_previous_total int := 0;
  v_inserted public.headcount_reports;
begin
  select * into v_target
  from public.headcount_reports
  where id = p_report_id;

  if v_target.id is null then
    raise exception 'REPORT_NOT_FOUND';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_target.event_id::text || ':' || v_target.generation_id::text));

  select id into v_latest_id
  from public.headcount_reports
  where event_id = v_target.event_id
    and generation_id = v_target.generation_id
  order by created_at desc, id desc
  limit 1;

  if v_latest_id <> v_target.id then
    raise exception 'NOT_LATEST_REPORT';
  end if;

  select coalesce(r.resulting_total, 0)
  into v_previous_total
  from public.headcount_reports r
  where r.event_id = v_target.event_id
    and r.generation_id = v_target.generation_id
    and r.id <> v_target.id
  order by r.created_at desc, r.id desc
  limit 1;

  v_previous_total := coalesce(v_previous_total, 0);

  insert into public.headcount_reports (
    event_id,
    generation_id,
    action_type,
    delta,
    resulting_total,
    note,
    reporter_name,
    source
  )
  values (
    v_target.event_id,
    v_target.generation_id,
    'revert',
    v_previous_total - v_target.resulting_total,
    v_previous_total,
    'ย้อนกลับรายการก่อนหน้า',
    coalesce(nullif(trim(coalesce(p_staff_name, '')), ''), 'เจ้าหน้าที่'),
    'staff'
  )
  returning * into v_inserted;

  return v_inserted;
end;
$$;

-- 9. Row Level Security (Deny direct public/anon access; Next.js server uses service_role)
alter table public.events enable row level security;
alter table public.generations enable row level security;
alter table public.headcount_reports enable row level security;
alter table public.feedbacks enable row level security;
alter table public.admin_users enable row level security;

revoke all on function public.submit_headcount_report(uuid, int, text, int, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_headcount_report(uuid, int, text, int, text, text, text, text) to service_role;

revoke all on function public.revert_headcount_report(uuid, text) from public, anon, authenticated;
grant execute on function public.revert_headcount_report(uuid, text) to service_role;
