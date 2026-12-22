#!/usr/bin/env bash
# Loads a decrypted backup into an empty, throwaway database and prints counts only. Never point this at the live project.
# Use: PGURL=postgresql://... tests/restore-check.sh backup.sql
set -euo pipefail
cd "$(dirname "$0")/.."; sql() { psql "$PGURL" -v ON_ERROR_STOP=1 -qAt "$@"; }
[[ "$PGURL" != *supabase* ]] || { echo "Refusing to run against Supabase"; exit 1; }
test "$(sql -c "select count(*) from pg_tables where schemaname in ('public', 'auth')")" = 0 || { echo "This database is not empty"; exit 1; }
sql -c "create role anon; create role authenticated; create role service_role; create schema auth; create function auth.uid() returns uuid language sql as 'select null::uuid'" >/dev/null
# Supabase owns the login tables, so stand-ins are built from the column names in the backup.
grep -E '^COPY auth\.' "$1" | while IFS= read -r l; do t=${l#COPY }; t=${t%% (*}; c=${l#*\(}; c=${c%)*}; d=$(sed -E 's/, / text, /g; s/$/ text/' <<<"$c"); [[ $t != auth.users ]] || d=$(sed -E 's/(^|, )id text/\1id uuid primary key/' <<<"$d"); sql -c "create table $t ($d)"; done
for f in supabase/migrations/*.sql; do sql -f "$f"; done
sql -f "$1" >/dev/null
for t in auth.users public.documents public.known_accounts public.ai_usage; do echo "$t: $(sql -c "select count(*) from $t") rows"; done
echo "accounts saved: $(sql -c "select count(*) from public.documents d, jsonb_path_query(d.body, '\$.rows[*]') where d.path ~ '^a'")"
test "$(sql -c "select count(*) from public.documents d left join auth.users u on u.id = d.user_id where u.id is null")" = 0
echo "The backup opens and restores."
