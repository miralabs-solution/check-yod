-- Flexible Groups System: Group Templates + Per-Event Groups
-- Replaces hardcoded generations (1-65) with customizable templates and per-event snapshots

-- 1. Add group_unit_label to events (default 'รุ่น' for backward compatibility)
alter table public.events
  add column if not exists group_unit_label text not null default 'รุ่น';

-- 2. Global Group Templates
create table if not exists public.group_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  unit_label text not null default 'กลุ่ม',
  description text,
  created_at timestamptz not null default now()
);

-- 3. Global Group Template Items
create table if not exists public.group_template_items (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.group_templates(id) on delete cascade,
  code text not null,
  label text not null,
  sort_order int not null default 0,
  rep_name text,
  rep_contact text,
  unique (template_id, code)
);

create index if not exists idx_group_template_items_template_order
  on public.group_template_items (template_id, sort_order, code);

-- 4. Per-Event Groups (Snapshot from template or custom per event)
create table if not exists public.event_groups (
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

create index if not exists idx_event_groups_event_order
  on public.event_groups (event_id, sort_order, id);

create index if not exists idx_event_groups_event_active
  on public.event_groups (event_id, sort_order)
  where is_active = true;

-- 5. Seed default "ศิษย์เก่า รุ่น 1–65" template if no templates exist yet
do $$
declare
  v_tpl_id uuid;
  v_has_generations boolean;
begin
  if not exists (select 1 from public.group_templates) then
    insert into public.group_templates (name, unit_label, description)
    values (
      'ศิษย์เก่า รุ่น 1–65',
      'รุ่น',
      'ชุดมาตรฐานสำหรับงานคืนสู่เหย้า แบ่งเป็นรุ่น 1 ถึง 65'
    )
    returning id into v_tpl_id;

    select exists (select 1 from public.generations) into v_has_generations;

    if v_has_generations then
      insert into public.group_template_items (template_id, code, label, sort_order, rep_name, rep_contact)
      select v_tpl_id, g.id::text, g.label, g.id, g.rep_name, g.rep_contact
      from public.generations g
      order by g.id;
    else
      insert into public.group_template_items (template_id, code, label, sort_order)
      select v_tpl_id, gs::text, 'รุ่น ' || gs, gs
      from generate_series(1, 65) as gs;
    end if;
  end if;
end $$;

-- 6. Backfill event_groups for all existing events from generations
insert into public.event_groups (event_id, code, label, sort_order, rep_name, rep_contact, is_active)
select
  e.id,
  g.id::text,
  g.label,
  g.id,
  g.rep_name,
  g.rep_contact,
  true
from public.events e
cross join public.generations g
on conflict (event_id, code) do nothing;

-- 7. Update headcount_reports to reference event_groups
alter table public.headcount_reports
  add column if not exists event_group_id uuid references public.event_groups(id) on delete restrict;

-- Backfill event_group_id from existing generation_id
update public.headcount_reports r
set event_group_id = eg.id
from public.event_groups eg
where r.event_group_id is null
  and r.event_id = eg.event_id
  and r.generation_id is not null
  and eg.code = r.generation_id::text;

-- Allow generation_id to be null for flexible non-numeric groups
alter table public.headcount_reports
  alter column generation_id drop not null;

-- Enforce event_group_id not null when all existing rows are backfilled
do $$
begin
  if not exists (select 1 from public.headcount_reports where event_group_id is null) then
    alter table public.headcount_reports
      alter column event_group_id set not null;
  end if;
end $$;

create index if not exists idx_headcount_reports_event_group_created
  on public.headcount_reports (event_id, event_group_id, created_at desc);

-- 8. Summary View per Event x Event Group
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

-- 9. Atomic RPC: Submit Headcount Report by Event Group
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

  -- Lock this (event, group) pair for the duration of the transaction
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

-- 10. Update Revert RPC to operate on event_group_id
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

-- 11. Row Level Security & Function Privileges
alter table public.group_templates enable row level security;
alter table public.group_template_items enable row level security;
alter table public.event_groups enable row level security;

revoke all on function public.submit_group_headcount_report(uuid, uuid, text, int, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_group_headcount_report(uuid, uuid, text, int, text, text, text, text) to service_role;
