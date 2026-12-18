-- Seed Master Data: Generations 1 to 65
insert into public.generations (id, label)
select gs, 'รุ่น ' || gs
from generate_series(1, 65) as gs
on conflict (id) do nothing;
