-- Accounts people say do not exist. An account is hidden from everyone's suggestions only after three different people report it,
-- so one person cannot remove a real one. Reports go when the person deletes their account.
-- To undo: drop function public.missing_accounts(text, text[]); drop function public.report_missing(uuid, text, text); drop table public.missing_reports;
create table public.missing_reports (
  platform text not null check (platform in ('ig', 'tt', 'x', 'th')),
  handle text not null check (handle = lower(handle) and length(handle) between 1 and 30),
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (platform, handle, user_id)
);
create index missing_reports_user on public.missing_reports (user_id, at);
alter table public.missing_reports enable row level security;
revoke all on public.missing_reports from anon, authenticated;
grant all on public.missing_reports to service_role;

-- At most 50 reports a person a day. Reporting the same account twice counts once.
create function public.report_missing(p_user uuid, p_platform text, p_handle text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.missing_reports where user_id = p_user and at > now() - interval '1 day') >= 50 then return false; end if;
  insert into public.missing_reports (platform, handle, user_id) values (p_platform, lower(p_handle), p_user) on conflict do nothing;
  return true;
end $$;
-- Reports older than 180 days no longer count, because a username can be taken again.
create function public.missing_accounts(p_platform text, p_handles text[]) returns setof text
language sql stable security definer set search_path = '' as $$
  select handle from public.missing_reports where platform = p_platform and handle = any (p_handles) and at > now() - interval '180 days' group by handle having count(*) >= 3
$$;
revoke all on function public.report_missing(uuid, text, text), public.missing_accounts(text, text[]) from public, anon, authenticated;
grant execute on function public.report_missing(uuid, text, text), public.missing_accounts(text, text[]) to service_role;
