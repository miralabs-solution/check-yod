-- Clean Check-Yod Schema Reset (Preserves public.admin_users)
-- Removes all legacy generations objects and old test data

drop view if exists public.v_event_generation_summary;
drop view if exists public.v_event_group_summary;

drop function if exists public.submit_headcount_report(uuid, int, text, int, text, text, text, text);
drop function if exists public.submit_group_headcount_report(uuid, uuid, text, int, text, text, text, text);
drop function if exists public.revert_headcount_report(uuid, text);

drop table if exists public.headcount_reports cascade;
drop table if exists public.feedbacks cascade;
drop table if exists public.event_groups cascade;
drop table if exists public.group_template_items cascade;
drop table if exists public.group_templates cascade;
drop table if exists public.generations cascade;
drop table if exists public.events cascade;

-- 1. Events
create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text,
  event_date text not null,
  venue text not null,
  seats_per_table int not null default 10 check (seats_per_table > 0),
  staff_contact text,
  group_unit_label text not null default 'กลุ่ม',
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);

-- 2. Global Group Templates
create table public.group_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  unit_label text not null default 'กลุ่ม',
  description text,
  created_at timestamptz not null default now()
);

-- 3. Global Group Template Items
create table public.group_template_items (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.group_templates(id) on delete cascade,
  code text not null,
  label text not null,
  sort_order int not null default 0,
  rep_name text,
  rep_contact text,
  unique (template_id, code)
);

create index idx_group_template_items_template_order
  on public.group_template_items (template_id, sort_order, code);

-- 4. Per-Event Groups
create table public.event_groups (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  code text not null,
  label text not null,
  sort_order int not null default 0,
  rep_name text,
  rep_contact text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (event_id, code)
);

create index idx_event_groups_event_order
  on public.event_groups (event_id, sort_order, id);

create index idx_event_groups_event_active
  on public.event_groups (event_id, sort_order)
  where is_active = true;

-- 5. Headcount Reports (Audit Log & Source of Truth)
create table public.headcount_reports (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  event_group_id uuid not null references public.event_groups(id) on delete restrict,
  action_type text not null check (action_type in ('add', 'set_total', 'revert')),
  delta int not null,
  resulting_total int not null check (resulting_total >= 0),
  note text,
  reporter_name text,
  reporter_phone text,
  source text not null default 'public' check (source in ('public', 'staff')),
  created_at timestamptz not null default now()
);

create index idx_headcount_reports_event_group_created
  on public.headcount_reports (event_id, event_group_id, created_at desc);

create index idx_headcount_reports_event_created
  on public.headcount_reports (event_id, created_at desc);

-- 6. Feedbacks
create table public.feedbacks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  rating text not null check (rating in ('easy', 'ok', 'hard')),
  comment text,
  created_at timestamptz not null default now()
);

create index idx_feedbacks_event_created
  on public.feedbacks (event_id, created_at desc);

-- 7. Summary View per Event x Event Group
create or replace view public.v_event_group_summary as
select
  eg.event_id,
  eg.id as event_group_id,
  eg.code,
  eg.label,
  eg.sort_order,
  eg.rep_name,
  eg.rep_contact,
  eg.is_active,
  coalesce(latest.resulting_total, 0) as current_headcount,
  latest.id as latest_report_id,
  latest.note as latest_note,
  latest.reporter_name as latest_reporter_name,
  latest.source as latest_source,
  latest.created_at as latest_updated_at
from public.event_groups eg
left join lateral (
  select
    r.id,
    r.resulting_total,
    r.note,
    r.reporter_name,
    r.source,
    r.created_at
  from public.headcount_reports r
  where r.event_id = eg.event_id
    and r.event_group_id = eg.id
  order by r.created_at desc, r.id desc
  limit 1
) latest on true;

-- 8. Atomic RPC: Submit Headcount Report by Event Group
create or replace function public.submit_group_headcount_report(
  p_event_id uuid,
  p_event_group_id uuid,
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
  v_group_active boolean;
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

  perform pg_advisory_xact_lock(hashtext(p_event_id::text || ':' || p_event_group_id::text));

  select status into v_event_status
  from public.events
  where id = p_event_id;

  if v_event_status is null then
    raise exception 'EVENT_NOT_FOUND';
  end if;

  if p_source = 'public' and v_event_status <> 'open' then
    raise exception 'EVENT_CLOSED';
  end if;

  select is_active into v_group_active
  from public.event_groups
  where id = p_event_group_id
    and event_id = p_event_id;

  if v_group_active is null then
    raise exception 'GROUP_NOT_FOUND';
  end if;

  if p_source = 'public' and not v_group_active then
    raise exception 'GROUP_INACTIVE';
  end if;

  select coalesce(r.resulting_total, 0)
  into v_current_total
  from public.headcount_reports r
  where r.event_id = p_event_id
    and r.event_group_id = p_event_group_id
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
    event_group_id,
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
    p_event_group_id,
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

-- 9. Atomic RPC: Revert Latest Report for an Event Group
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

  perform pg_advisory_xact_lock(hashtext(v_target.event_id::text || ':' || v_target.event_group_id::text));

  select id into v_latest_id
  from public.headcount_reports
  where event_id = v_target.event_id
    and event_group_id = v_target.event_group_id
  order by created_at desc, id desc
  limit 1;

  if v_latest_id <> v_target.id then
    raise exception 'NOT_LATEST_REPORT';
  end if;

  select coalesce(r.resulting_total, 0)
  into v_previous_total
  from public.headcount_reports r
  where r.event_id = v_target.event_id
    and r.event_group_id = v_target.event_group_id
    and r.id <> v_target.id
  order by r.created_at desc, r.id desc
  limit 1;

  v_previous_total := coalesce(v_previous_total, 0);

  insert into public.headcount_reports (
    event_id,
    event_group_id,
    action_type,
    delta,
    resulting_total,
    note,
    reporter_name,
    source
  )
  values (
    v_target.event_id,
    v_target.event_group_id,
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

-- 10. Row Level Security & Function Privileges
alter table public.events enable row level security;
alter table public.group_templates enable row level security;
alter table public.group_template_items enable row level security;
alter table public.event_groups enable row level security;
alter table public.headcount_reports enable row level security;
alter table public.feedbacks enable row level security;

revoke all on function public.submit_group_headcount_report(uuid, uuid, text, int, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_group_headcount_report(uuid, uuid, text, int, text, text, text, text) to service_role;

revoke all on function public.revert_headcount_report(uuid, text) from public, anon, authenticated;
grant execute on function public.revert_headcount_report(uuid, text) to service_role;

-- 11. Seed Starter Group Templates
do $$
declare
  v_alumni_id uuid;
  v_company_id uuid;
begin
  insert into public.group_templates (name, unit_label, description)
  values (
    'ศิษย์เก่า รุ่น 1–65',
    'รุ่น',
    'ชุดมาตรฐานสำหรับงานคืนสู่เหย้า แบ่งเป็นรุ่น 1 ถึง 65'
  )
  returning id into v_alumni_id;

  insert into public.group_template_items (template_id, code, label, sort_order)
  select v_alumni_id, gs::text, 'รุ่น ' || gs, gs
  from generate_series(1, 65) as gs;

  insert into public.group_templates (name, unit_label, description)
  values (
    'แผนกในบริษัท (6 แผนก)',
    'แผนก',
    'ชุดตัวอย่างสำหรับงานเลี้ยงบริษัทหรือ Outing แบ่งตามแผนก'
  )
  returning id into v_company_id;

  insert into public.group_template_items (template_id, code, label, sort_order)
  values
    (v_company_id, 'eng', 'วิศวกรรม (Engineering)', 1),
    (v_company_id, 'prod', 'ผลิตภัณฑ์ & ดีไซน์', 2),
    (v_company_id, 'sales', 'ฝ่ายขาย (Sales)', 3),
    (v_company_id, 'mkt', 'การตลาด (Marketing)', 4),
    (v_company_id, 'hr', 'บุคคล & ธุรการ (HR/Admin)', 5),
    (v_company_id, 'fin', 'การเงินและบัญชี', 6);
end $$;
