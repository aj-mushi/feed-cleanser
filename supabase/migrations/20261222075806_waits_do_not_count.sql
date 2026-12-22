-- A request that Groq was too busy to answer does not use up the person's daily allowance.
-- At most 200 are given back a day, so this cannot be used to send requests without end.
alter table public.ai_usage add column waits int not null default 0;

create function public.give_back_ai_turn(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update public.ai_usage set requests = requests - 1, waits = waits + 1
  where user_id = p_user and day = (now() at time zone 'utc')::date and requests > 0 and waits < 200;
$$;
revoke all on function public.give_back_ai_turn(uuid) from public, anon, authenticated;
grant execute on function public.give_back_ai_turn(uuid) to service_role;
