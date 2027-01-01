-- Daily counters for the photo reading function (supabase/functions/identify).
-- One row per day for everyone together and one per connection (a one-day fingerprint, never an address).
create table if not exists arborium.ai_turns (
  day  date not null,
  who  text not null,
  n    integer not null default 0,
  primary key (day, who)
);
alter table arborium.ai_turns enable row level security;
revoke all on arborium.ai_turns from public, anon, authenticated;

-- Takes one turn: 'ok', 'busy_you' (this connection's limit) or 'busy_all' (the day's ceiling). Refused turns are not counted.
create or replace function public.arb_ai_take(p_who text, p_who_max integer, p_all_max integer)
returns text language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'utc')::date; v_all integer; v_who integer;
begin
  if p_who is null or p_who !~ '^[0-9a-f]{32}$' then raise exception 'Invalid caller' using errcode = '22023'; end if;
  insert into arborium.ai_turns (day, who) values (v_day, 'all') on conflict do nothing;
  -- locks the day's row, so calls made at the same moment are counted one after the other
  select n into v_all from arborium.ai_turns where day = v_day and who = 'all' for update;
  if v_all >= p_all_max then return 'busy_all'; end if;
  select n into v_who from arborium.ai_turns where day = v_day and who = p_who;
  if coalesce(v_who, 0) >= p_who_max then return 'busy_you'; end if;
  insert into arborium.ai_turns as t (day, who, n) values (v_day, p_who, 1)
    on conflict (day, who) do update set n = t.n + 1;
  update arborium.ai_turns set n = n + 1 where day = v_day and who = 'all';
  if v_all = 0 then delete from arborium.ai_turns where day < v_day and who <> 'all'; end if;
  return 'ok';
end $$;

-- Only the server function may call it.
revoke all on function public.arb_ai_take(text, integer, integer) from public, anon, authenticated;
grant execute on function public.arb_ai_take(text, integer, integer) to service_role;
