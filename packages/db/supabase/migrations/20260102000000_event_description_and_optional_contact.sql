-- Add optional event description and allow optional staff_contact
alter table public.events
  add column if not exists description text;

alter table public.events
  alter column staff_contact drop not null;
