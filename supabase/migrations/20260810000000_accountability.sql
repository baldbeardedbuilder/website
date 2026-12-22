create table public.accountability_entries (
  date date primary key,
  prayer_completed boolean,
  steps integer check (steps >= 0),
  weight_lbs numeric check (weight_lbs > 0),
  updated_at timestamptz not null default now()
);

create table public.accountability_cheers (
  date date not null references public.accountability_entries(date),
  browser_token uuid not null,
  created_at timestamptz not null default now(),
  primary key (date, browser_token)
);

create table public.accountability_messages (
  id bigint generated always as identity primary key,
  date date not null references public.accountability_entries(date),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  body text not null check (char_length(btrim(body)) between 1 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table public.accountability_rate_events (
  ip_hash text not null,
  kind text not null,
  created_at timestamptz not null default now()
);
create index accountability_rate_events_lookup on public.accountability_rate_events (ip_hash, kind, created_at);
create index accountability_messages_date_status on public.accountability_messages (date, status, created_at);

alter table public.accountability_entries enable row level security;
alter table public.accountability_cheers enable row level security;
alter table public.accountability_messages enable row level security;
alter table public.accountability_rate_events enable row level security;
revoke all on public.accountability_entries, public.accountability_cheers,
  public.accountability_messages, public.accountability_rate_events from anon, authenticated;

create function public.accountability_update(p_date date, p_update jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.accountability_entries (date, prayer_completed, steps, weight_lbs)
  values (p_date, (p_update->>'prayer_completed')::boolean, (p_update->>'steps')::integer,
    (p_update->>'weight_lbs')::numeric)
  on conflict (date) do update set
    prayer_completed = case when p_update ? 'prayer_completed' then excluded.prayer_completed else accountability_entries.prayer_completed end,
    steps = case when p_update ? 'steps' then excluded.steps else accountability_entries.steps end,
    weight_lbs = case when p_update ? 'weight_lbs' then excluded.weight_lbs else accountability_entries.weight_lbs end,
    updated_at = now();
end $$;

create function public.accountability_feed(p_offset integer, p_limit integer)
returns table (date date, prayer_completed boolean, steps integer, weight_lbs numeric, cheers bigint, messages bigint)
language sql stable security definer set search_path = '' as $$
  select e.date, e.prayer_completed, e.steps, e.weight_lbs,
    (select count(*) from public.accountability_cheers c where c.date = e.date),
    (select count(*) from public.accountability_messages m where m.date = e.date and m.status = 'approved')
  from public.accountability_entries e
  where e.prayer_completed is not null or e.steps is not null or e.weight_lbs is not null
    or exists (select 1 from public.accountability_cheers c where c.date = e.date)
    or exists (select 1 from public.accountability_messages m where m.date = e.date and m.status = 'approved')
  order by e.date desc offset greatest(p_offset, 0) limit least(greatest(p_limit, 1), 100);
$$;

create function public.accountability_cheer(p_token uuid, p_ip_hash text, p_toggle boolean)
returns table (date date, cheers bigint, liked boolean)
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'America/Chicago')::date;
  present boolean;
begin
  if p_toggle then
    perform pg_advisory_xact_lock(hashtextextended('accountability:cheer:' || p_ip_hash, 0));
    perform pg_advisory_xact_lock(hashtextextended('accountability:token:' || p_token::text, 0));
    delete from public.accountability_rate_events r
      where r.ip_hash = p_ip_hash and r.kind = 'cheer' and r.created_at <= now() - interval '1 hour';
    if (select count(*) from public.accountability_rate_events r
        where r.ip_hash = p_ip_hash and r.kind = 'cheer' and r.created_at > now() - interval '1 hour') >= 60 then
      raise exception 'rate limit' using errcode = 'P0001';
    end if;
    insert into public.accountability_rate_events (ip_hash, kind) values (p_ip_hash, 'cheer');
    insert into public.accountability_entries (date) values (today) on conflict on constraint accountability_entries_pkey do nothing;
    delete from public.accountability_cheers c where c.date = today and c.browser_token = p_token;
    if not found then
      insert into public.accountability_cheers (date, browser_token) values (today, p_token);
    end if;
  end if;
  select exists (select 1 from public.accountability_cheers c where c.date = today and c.browser_token = p_token) into present;
  return query select today, (select count(*) from public.accountability_cheers c where c.date = today), present;
end $$;

create function public.accountability_send_message(p_date date, p_token uuid, p_ip_hash text, p_name text, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if char_length(btrim(p_name)) not between 1 and 60 or char_length(btrim(p_body)) not between 1 and 500 then
    raise exception 'invalid message' using errcode = '22023';
  end if;
  if not exists (select 1 from public.accountability_cheers c where c.date = p_date and c.browser_token = p_token) then
    raise exception 'cheer required' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('accountability:message:' || p_ip_hash, 0));
  delete from public.accountability_rate_events r
    where r.ip_hash = p_ip_hash and r.kind = 'message' and r.created_at <= now() - interval '1 hour';
  if (select count(*) from public.accountability_rate_events r
      where r.ip_hash = p_ip_hash and r.kind = 'message' and r.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate limit' using errcode = 'P0001';
  end if;
  insert into public.accountability_rate_events (ip_hash, kind) values (p_ip_hash, 'message');
  insert into public.accountability_messages (date, display_name, body) values (p_date, btrim(p_name), btrim(p_body));
end $$;

create function public.accountability_approved_messages(p_date date)
returns table (display_name text, body text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.display_name, m.body, m.created_at from public.accountability_messages m
  where m.date = p_date and m.status = 'approved' order by m.created_at;
$$;

revoke all on function public.accountability_update(date, jsonb),
  public.accountability_feed(integer, integer), public.accountability_cheer(uuid, text, boolean),
  public.accountability_send_message(date, uuid, text, text, text),
  public.accountability_approved_messages(date) from public, anon, authenticated;
grant execute on function public.accountability_update(date, jsonb),
  public.accountability_feed(integer, integer), public.accountability_cheer(uuid, text, boolean),
  public.accountability_send_message(date, uuid, text, text, text),
  public.accountability_approved_messages(date) to service_role;
