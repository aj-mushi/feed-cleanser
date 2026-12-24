import {test} from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs'; import {PGlite} from '@electric-sql/pglite';
const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b';
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$; grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated; create publication supabase_realtime;
insert into auth.users values ('${A}'), ('${B}');`);
for (const f of ['20261222073102_feed_cleanser', '20261222073225_close_guard_function', '20261222075806_waits_do_not_count', '20261223134000_thirty_ai_requests_a_day', '20261223150000_missing_accounts', '20261224130000_youtube_thirty_days']) await db.exec(readFileSync(new URL(`../supabase/migrations/${f}.sql`, import.meta.url), 'utf8'));
const as = async (role, uid, sql, args) => { await db.exec(`reset role; select set_config('request.uid', '${uid || ''}', false); set role ${role}`); try { return (await db.query(sql, args)).rows; } finally { await db.exec('reset role'); } };
const put = "insert into public.documents(path, body) values ($1, $2) on conflict (user_id, path) do update set body = excluded.body";
test('people reach only their own documents', async () => {
  await as('authenticated', A, put, ['me', {secret: 'a'}]); await as('authenticated', A, put, ['me', {secret: 'a2'}]); await as('authenticated', B, put, ['me', {secret: 'b'}]);
  assert.deepEqual((await as('authenticated', B, 'select body from public.documents')).map(r => r.body.secret), ['b']);
  assert.equal((await as('authenticated', B, `update public.documents set body = '{}' where user_id = '${A}' returning 1`)).length, 0);
  assert.equal((await as('authenticated', B, `delete from public.documents where user_id = '${A}' returning 1`)).length, 0);
  await assert.rejects(as('authenticated', B, `insert into public.documents(user_id, path, body) values ('${A}', 'a1', '{}')`), /row-level security/);
  await assert.rejects(as('authenticated', B, `update public.documents set user_id = '${A}', path = 'a2'`), /row-level security/);
});
test('visitors without a login reach nothing', async () => { for (const t of ['documents', 'known_accounts', 'ai_usage']) await assert.rejects(as('anon', '', `select * from public.${t}`), /permission denied/); await assert.rejects(as('anon', '', 'select public.delete_my_account()'), /permission denied/); });
test('people cannot touch the shared memory or their allowance', async () => { for (const t of ['known_accounts', 'ai_usage']) await assert.rejects(as('authenticated', A, `select * from public.${t}`), /permission denied/); await assert.rejects(as('authenticated', A, `select public.take_ai_turn('${A}', 9)`), /permission denied/); });
test('only known paths and sensible sizes are stored', async () => { await assert.rejects(as('authenticated', A, put, ['../x', {}]), /check constraint/); await assert.rejects(as('authenticated', A, put, ['a1', {s: 'x'.repeat(400001)}]), /check constraint/); await as('authenticated', A, put, ['vault/p1797920040837-0', {s: 'x'}]); });
test('the daily allowance stops at the limit', async () => { const r = []; for (let i = 0; i < 4; i++) r.push((await as('service_role', '', `select public.take_ai_turn('${A}', 3) as ok`))[0].ok); assert.deepEqual(r, [true, true, true, false]);
  await as('service_role', '', `select public.give_back_ai_turn('${A}')`); assert.equal((await as('service_role', '', `select public.take_ai_turn('${A}', 3) as ok`))[0].ok, true);
  await assert.rejects(as('authenticated', A, `select public.give_back_ai_turn('${A}')`), /permission denied/);
  await db.exec('update public.ai_usage set waits = 200'); await as('service_role', '', `select public.give_back_ai_turn('${A}')`); assert.equal((await as('service_role', '', `select public.take_ai_turn('${A}', 3) as ok`))[0].ok, false); });
test('deleting an account removes everything of theirs and nothing else', async () => { await as('authenticated', A, 'select public.delete_my_account()'); assert.deepEqual((await db.query('select user_id from public.documents')).rows.map(r => r.user_id), [B]); assert.equal((await db.query(`select * from auth.users`)).rows.length, 1); assert.equal((await db.query('select * from public.ai_usage')).rows.length, 0); });
test('nobody gets more than 30 AI requests a day', async () => { const U = '00000000-0000-0000-0000-00000000000c'; await db.exec(`insert into auth.users values ('${U}')`); let n = 0; for (let i = 0; i < 35; i++) n += (await as('service_role', '', `select public.take_ai_turn('${U}', 90) as ok`))[0].ok; assert.equal(n, 30); });
test('an account is hidden only after three different people report it', async () => {
  const P = [1, 2, 3].map(n => `00000000-0000-0000-0000-0000000000d${n}`); for (const u of P) await db.exec(`insert into auth.users values ('${u}')`);
  const tell = (u, h) => as('service_role', '', `select public.report_missing('${u}', 'ig', '${h}') as ok`), hidden = async () => (await as('service_role', '', `select * from public.missing_accounts('ig', array['made.up', 'real.one'])`)).length;
  for (let i = 0; i < 5; i++) await tell(P[0], 'Made.Up'); assert.equal(await hidden(), 0, 'one person cannot'); await tell(P[1], 'made.up'); assert.equal(await hidden(), 0); await tell(P[2], 'made.up'); assert.equal(await hidden(), 1);
  await db.exec(`delete from auth.users where id = '${P[2]}'`); assert.equal(await hidden(), 0, 'deleting an account removes its reports');
  for (let i = 0; i < 60; i++) await tell(P[0], 'x' + i); assert.equal((await tell(P[0], 'more'))[0].ok, false); assert.equal((await db.query(`select count(*)::int n from public.missing_reports where user_id = '${P[0]}'`)).rows[0].n, 50);
  for (const q of ['select * from public.missing_reports', `select public.report_missing('${P[0]}', 'ig', 'a')`, `select public.missing_accounts('ig', array['a'])`]) for (const r of ['authenticated', 'anon']) await assert.rejects(as(r, P[0], q), /permission denied/);
});

test('YouTube: after 30 days the ID and name go, the decision stays under a code, and nothing else changes', async () => {
  const {createHash} = await import('node:crypto'), id = n => 'UC' + String(n).padStart(20, '0') + '-_', day = 864e5, now = Date.now(), code = createHash('sha256').update(id(1)).digest('hex').slice(0, 16);
  const old = {p: 'yt', h: id(1), n: 'Old Channel', y: 'about', f: 1, at: 1, via: now - 31 * day, d: 'keep', t: ['AI'], c: 3}, young = {p: 'yt', h: id(2), n: 'Young', f: 1, via: now - 29 * day}, file = {p: 'yt', h: id(3), n: 'From a file', f: 1, at: 1}, odd = {p: 'yt', h: id(4), n: 'Odd', via: 'x'}, ig = {p: 'ig', h: 'somebody', f: 1, via: 1};
  await as('authenticated', B, put, ['a40', {rows: [young, old, file, odd]}]); await as('authenticated', B, put, ['a41', {rows: [young]}]); await as('authenticated', B, put, ['a3', {rows: [ig]}]); await as('authenticated', B, put, ['a42', {rows: 'broken'}]); await as('authenticated', B, put, ['me', {taste: {w: {AI: 1}, run: {ids: ['yt:uc1', 'ig:a']}}, skip: ['yt:uc1', 'ig:b'], look: {name: 'S'}}]);
  assert.equal((await as('service_role', '', 'select public.expire_youtube(30) as n'))[0].n, 1); const get = async p => (await as('authenticated', B, 'select body from public.documents where path = $1', [p]))[0].body;
  assert.deepEqual((await get('a40')).rows, [young, {p: 'yt', x: code, d: 'keep', t: ['AI'], c: 3}, file, odd]); assert.deepEqual([(await get('a41')).rows, (await get('a3')).rows, (await get('a42')).rows], [[young], [ig], 'broken']); assert.deepEqual(await get('me'), {taste: {w: {AI: 1}}, skip: ['ig:b'], look: {name: 'S'}});
  assert.equal((await as('service_role', '', 'select public.expire_youtube(30) as n'))[0].n, 0, 'nothing left to do'); await assert.rejects(as('authenticated', B, 'select public.expire_youtube(0)'), /permission denied/);
});
