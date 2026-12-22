-- Feed Cleanser: private storage per person, a shared memory of public accounts, and a daily AI allowance.

-- 1. Each person's saved work. Only they can read or change it.
create table public.documents (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  path text not null check (path ~ '^(me|a[0-9]{1,2}|vault/p[0-9]{10,16}-[0-9]{1,3})$'),
  body jsonb not null check (octet_length(body::text) < 400000),
  updated_at timestamptz not null default now(),
  primary key (user_id, path)
);
alter table public.documents enable row level security;
revoke all on public.documents from anon, authenticated;
grant select, insert, update, delete on public.documents to authenticated;
create policy "own documents" on public.documents for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create function public.guard_documents() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' and (select count(*) from public.documents where user_id = new.user_id) >= 400 then
    raise exception 'too many documents';
  end if;
  return new;
end $$;
create trigger guard_documents before insert or update on public.documents for each row execute function public.guard_documents();

-- 2. What well-known public accounts post about, so the AI reads each once.
--    Nothing here says who follows them. Only the server can touch it.
create table public.known_accounts (
  platform text not null check (platform in ('ig', 'tt', 'x', 'th')),
  handle text not null check (handle = lower(handle) and length(handle) <= 30),
  topics text[] not null,
  name text not null default '',
  about text not null default '',
  read_at timestamptz not null default now(),
  primary key (platform, handle)
);
alter table public.known_accounts enable row level security;
revoke all on public.known_accounts from anon, authenticated;
grant all on public.known_accounts to service_role;

-- 3. How many AI requests each person has used today.
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  requests int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant all on public.ai_usage to service_role;

create function public.take_ai_turn(p_user uuid, p_limit int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into public.ai_usage as u (user_id, requests) values (p_user, 1)
  on conflict (user_id, day) do update set requests = u.requests + 1 where u.requests < p_limit
  returning requests into n;
  delete from public.ai_usage where user_id = p_user and day < (now() at time zone 'utc')::date - 30;
  return n is not null;
end $$;
revoke all on function public.take_ai_turn(uuid, int) from public, anon, authenticated;
grant execute on function public.take_ai_turn(uuid, int) to service_role;

-- 4. Delete my account: removes the login, and with it everything saved.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 5. Tell other open devices when something changes.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.documents;
  end if;
end $$;
