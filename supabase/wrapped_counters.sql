-- Anonymous aggregate counters for Wrapped.
-- Counts events only, never people. No IP, user ID, device info, or payload.

create table if not exists public.wrapped_counters (
  day date not null,
  event text not null check (event in ('wrapped_opened', 'wrapped_completed', 'share_recap', 'share_slide')),
  count int not null default 0 check (count >= 0),
  primary key (day, event)
);

-- Enable RLS with NO policies so anon/authenticated cannot select, insert, update, or delete directly.
alter table public.wrapped_counters enable row level security;

revoke all on table public.wrapped_counters from public;
revoke all on table public.wrapped_counters from anon;
revoke all on table public.wrapped_counters from authenticated;

-- Single RPC allowing only whitelisted events and capping n per call (1..20).
create or replace function public.increment_wrapped_counter(event text, n int default 1)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  allowed_events text[] := array['wrapped_opened', 'wrapped_completed', 'share_recap', 'share_slide'];
  safe_n int;
begin
  if event is null or not (event = any(allowed_events)) then
    raise exception 'invalid event';
  end if;

  if n is null or n < 1 then
    raise exception 'invalid count';
  end if;

  safe_n := least(n, 20);

  insert into public.wrapped_counters (day, event, count)
  values (current_date, event, safe_n)
  on conflict (day, event)
  do update set count = public.wrapped_counters.count + excluded.count;
end;
$$;

revoke all on function public.increment_wrapped_counter(text, int) from public;
grant execute on function public.increment_wrapped_counter(text, int) to anon;
grant execute on function public.increment_wrapped_counter(text, int) to authenticated;

-- Read totals per event per day (run manually in Supabase SQL Editor as admin):
-- select day, event, count
-- from public.wrapped_counters
-- order by day desc, event asc;
