create index accountability_messages_pending_idx
  on public.accountability_messages (created_at, id)
  where status = 'pending';

create function public.accountability_pending_messages()
returns table (id bigint, date date, display_name text, body text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.date, m.display_name, m.body, m.created_at
  from public.accountability_messages m
  where m.status = 'pending'
  order by m.created_at, m.id;
$$;

create function public.accountability_approve_message(p_id bigint)
returns table (id bigint)
language sql security definer set search_path = '' as $$
  update public.accountability_messages m
  set status = 'approved'
  where m.id = p_id and m.status = 'pending'
  returning m.id;
$$;

revoke all on function public.accountability_pending_messages(),
  public.accountability_approve_message(bigint) from public, anon, authenticated;
grant execute on function public.accountability_pending_messages(),
  public.accountability_approve_message(bigint) to service_role;
