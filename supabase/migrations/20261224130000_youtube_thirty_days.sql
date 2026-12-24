-- YouTube's rules: a channel loaded with somebody's permission is refreshed or deleted within 30 days. The app does this when it is
-- opened (web/new/yt.js). This does the same for people who stay away. The ID and name go. What the person decided stays, under a code
-- made from the ID that cannot be turned back into it. Channels from a person's own file have no "via" and are never touched.
-- To undo: select cron.unschedule('youtube-thirty-days'); drop function public.expire_youtube(int); drop extension pg_cron;
create function public.expire_youtube(p_days int default 30) returns int
language plpgsql security definer set search_path = '' as $$
declare
  cut numeric := (extract(epoch from now()) - p_days * 86400) * 1000;
  n int := 0;
  who uuid[];
begin
  with old as (
    select d.user_id, d.path from public.documents d
    where d.path ~ '^a(3[2-9]|[45][0-9]|6[0-3])$' and jsonb_typeof(d.body -> 'rows') = 'array'
      and exists (select 1 from jsonb_array_elements(d.body -> 'rows') r where case when jsonb_typeof(r -> 'via') = 'number' then (r ->> 'via')::numeric < cut else false end)
  ), done as (
    update public.documents d set body = jsonb_build_object('rows', (
      select jsonb_agg(
        case when case when jsonb_typeof(r -> 'via') = 'number' then (r ->> 'via')::numeric < cut else false end
          then jsonb_strip_nulls(jsonb_build_object('p', 'yt', 'x', left(encode(sha256(convert_to(r ->> 'h', 'UTF8')), 'hex'), 16),
            'd', r -> 'd', 'ok', r -> 'ok', 'pr', r -> 'pr', 'at2', r -> 'at2', 't', r -> 't', 'c', r -> 'c', 'm', r -> 'm', 'k', r -> 'k', 'km', r -> 'km'))
          else r end order by i)
      from jsonb_array_elements(d.body -> 'rows') with ordinality as x(r, i)))
    from old where d.user_id = old.user_id and d.path = old.path returning d.user_id
  )
  select count(*), array_agg(distinct user_id) into n, who from done;
  -- Lists of what to look at next can name channels too.
  update public.documents d set body = jsonb_set(
      case when d.body #>> '{taste,run,ids}' like '%"yt:%' then d.body #- '{taste,run}' else d.body end,
      '{skip}', coalesce((select jsonb_agg(s) from jsonb_array_elements(case when jsonb_typeof(d.body -> 'skip') = 'array' then d.body -> 'skip' else '[]' end) s where s #>> '{}' not like 'yt:%'), '[]'))
    where d.path = 'me' and d.user_id = any (who);
  return n;
end $$;
revoke all on function public.expire_youtube(int) from public, anon, authenticated;
grant execute on function public.expire_youtube(int) to service_role;

-- Every night at 01:17 UTC. Skipped where the scheduler does not exist, as in the tests.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('youtube-thirty-days', '17 1 * * *', 'select public.expire_youtube(30)');
  end if;
end $$;
