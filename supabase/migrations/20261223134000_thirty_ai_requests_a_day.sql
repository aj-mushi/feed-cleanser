-- Everyone gets at most 30 AI requests a day, whatever DAILY_LIMIT says. Groq's free allowance is shared by all users.
-- To undo: run the same statement with "p_limit" in place of "least(p_limit, 30)".
create or replace function public.take_ai_turn(p_user uuid, p_limit int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into public.ai_usage as u (user_id, requests) values (p_user, 1)
  on conflict (user_id, day) do update set requests = u.requests + 1 where u.requests < least(p_limit, 30)
  returning requests into n;
  delete from public.ai_usage where user_id = p_user and day < (now() at time zone 'utc')::date - 30;
  return n is not null;
end $$;
