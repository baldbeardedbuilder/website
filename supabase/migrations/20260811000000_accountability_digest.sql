create function public.accountability_daily_digest()
returns jsonb
language sql stable security definer set search_path = '' as $$
  with day as (
    select (now() at time zone 'America/Chicago')::date - 1 as date
  ), bounds as (
    select date,
      date::timestamp at time zone 'America/Chicago' as starts_at,
      (date + 1)::timestamp at time zone 'America/Chicago' as ends_at
    from day
  )
  select jsonb_build_object(
    'date', b.date,
    'cheers', (select count(*) from public.accountability_cheers c
      where c.created_at >= b.starts_at and c.created_at < b.ends_at),
    'messages', coalesce((select jsonb_agg(jsonb_build_object(
      'date', m.date, 'name', m.display_name, 'body', m.body
    ) order by m.created_at, m.id)
      from public.accountability_messages m
      where m.created_at >= b.starts_at and m.created_at < b.ends_at), '[]'::jsonb)
  ) from bounds b;
$$;

revoke all on function public.accountability_daily_digest() from public, anon, authenticated;
grant execute on function public.accountability_daily_digest() to service_role;
