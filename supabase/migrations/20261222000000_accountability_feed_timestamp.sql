drop function public.accountability_feed(integer, integer);

create function public.accountability_feed(p_offset integer, p_limit integer)
returns table (
  date date,
  prayer_completed boolean,
  steps integer,
  weight_lbs numeric,
  updated_at timestamptz,
  cheers bigint,
  messages bigint
)
language sql stable security definer set search_path = '' as $$
  select e.date, e.prayer_completed, e.steps, e.weight_lbs, e.updated_at,
    (select count(*) from public.accountability_cheers c where c.date = e.date),
    (select count(*) from public.accountability_messages m where m.date = e.date and m.status = 'approved')
  from public.accountability_entries e
  where e.prayer_completed is not null or e.steps is not null or e.weight_lbs is not null
    or exists (select 1 from public.accountability_cheers c where c.date = e.date)
    or exists (select 1 from public.accountability_messages m where m.date = e.date and m.status = 'approved')
  order by e.date desc offset greatest(p_offset, 0) limit least(greatest(p_limit, 1), 100);
$$;

revoke all on function public.accountability_feed(integer, integer) from public, anon, authenticated;
grant execute on function public.accountability_feed(integer, integer) to service_role;
