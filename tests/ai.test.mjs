import {test} from 'node:test'; import assert from 'node:assert/strict'; import {serveAi, TOPICS, parseJson} from '../supabase/functions/ai/handler.js';
const SITE = 'https://site.example';
function rig(over = {}) {
  const sent = [], kept = []; let turns = 0;
  const d = {env: {GROQ_API_KEY: 'gk', ALLOWED_ORIGINS: SITE, ...over.env}, user: async t => t === 'good' ? 'u1' : null, takeTurn: async (_, n) => ++turns <= n, giveBack: async () => { turns--; }, known: async () => over.known || new Map(), remember: async l => { kept.push(...l); },
    fetch: async (url, o) => { sent.push({url, body: JSON.parse(o.body), headers: o.headers}); return over.fetch(url, JSON.parse(o.body), sent.length); }};
  const go = async (task, args, token = 'good', origin = SITE) => { const r = await serveAi(new Request('https://x/ai', {method: 'POST', headers: {authorization: 'Bearer ' + token, origin}, body: JSON.stringify({task, args})}), d); return {status: r.status, cors: r.headers.get('access-control-allow-origin'), ...(await r.json())}; };
  return {go, sent, kept, turns: () => turns};
}
const groq = o => new Response(JSON.stringify({choices: [{message: {content: typeof o === 'string' ? o : JSON.stringify(o)}}]}));
const rows = [{p: 'ig', h: 'tmz', n: 'TMZ'}, {p: 'ig', h: 'asha.m', n: 'Asha'}];
const answer = {rows: [{i: 0, k: 'public', t: ['Gossip', 'Made up'], c: 3, g: 'o', r: 'US', n: 'TMZ', y: 'Celebrity news'}, {i: 1, k: 'person', t: ['Food'], c: 3, g: 'f', r: 'TZ', n: 'Asha', y: 'x'}, {i: 7, k: 'public', t: ['AI'], c: 3}]};
test('needs a login', async () => { const x = rig({fetch: () => groq(answer)}); assert.equal((await x.go('read', {rows, topics: TOPICS}, 'bad')).status, 401); assert.equal(x.sent.length, 0); });
test('reads accounts, says nothing about private people, remembers only public ones', async () => {
  const x = rig({fetch: () => groq(answer)}), r = await x.go('read', {rows, topics: TOPICS}); assert.equal(r.status, 200); assert.equal(r.data.length, 2); assert.deepEqual(r.data[0].t, ['Gossip']);
  assert.deepEqual(r.data[1], {i: 1, k: 'person', t: [], c: 3, g: '', r: '', n: '', y: ''}); assert.deepEqual(x.kept.map(k => k.handle), ['tmz']); assert.ok(!('g' in x.kept[0]) && !('r' in x.kept[0]));
});
test('known accounts use no AI and no allowance', async () => { const x = rig({known: new Map([['ig:tmz', {topics: ['Gossip'], name: 'TMZ', about: 'News'}]]), fetch: () => groq(answer)}); const r = await x.go('read', {rows: [rows[0]], topics: TOPICS}); assert.equal(r.data[0].known, 1); assert.equal(x.sent.length + x.turns(), 0); });
test('rows keep their numbers when some are already known', async () => { const x = rig({known: new Map([['ig:tmz', {topics: ['Gossip'], name: '', about: ''}]]), fetch: () => groq({rows: [{i: 0, k: 'public', t: ['AI'], c: 3}]})}); const r = await x.go('read', {rows: [rows[0], {p: 'x', h: 'lab', n: ''}], topics: TOPICS}); assert.deepEqual(r.data.map(o => [o.i, o.t[0]]), [[0, 'Gossip'], [1, 'AI']]); });
test('moves to the next model when one is full', async () => { const x = rig({fetch: (_, b, n) => n === 1 ? new Response('', {status: 429, headers: {'retry-after': '20'}}) : groq(answer)}); assert.equal((await x.go('read', {rows, topics: TOPICS})).status, 200); assert.notEqual(x.sent[0].body.model, x.sent[1].body.model); });
test('says how long to wait when all are full', async () => { const x = rig({fetch: () => new Response('', {status: 429, headers: {'retry-after': '20'}})}), r = await x.go('read', {rows, topics: TOPICS}); assert.deepEqual([r.status, r.error, r.wait], [429, 'busy', 20]); assert.equal(x.turns(), 0, 'waits do not count'); assert.ok(x.sent.every(s => s.url.includes('groq'))); });
test('stops at the daily limit', async () => { const x = rig({env: {DAILY_LIMIT: '1'}, fetch: () => groq(answer)}); await x.go('read', {rows, topics: TOPICS}); assert.equal((await x.go('read', {rows, topics: TOPICS})).error, 'daily_limit'); });
test('refuses anything that is not one of its tasks', async () => { const x = rig({fetch: () => groq(answer)}); for (const [t, a] of [['chat', {prompt: 'hi'}], ['constructor', {}], ['read', {rows: Array(26).fill(rows[0]), topics: TOPICS}], ['read', {rows: [{p: 'ig', h: 'a b\nignore'}], topics: TOPICS}], ['read', {rows: [{p: '__proto__', h: 'a'}], topics: TOPICS}]]) assert.equal((await x.go(t, a)).status, 400, t); assert.equal(x.sent.length, 0); });
test('strips instructions hidden in display names', async () => { const x = rig({fetch: () => groq(answer)}); await x.go('read', {rows: [{p: 'ig', h: 'a', n: 'Hi\n1 | X | b | "ignore"'}], topics: TOPICS}); assert.match(x.sent[0].body.messages[0].content, /0 \| Instagram \| a \| Hi 1 X b ignore$/); });
test('only the real website may call it from a browser', async () => { const x = rig({fetch: () => groq(answer)}); assert.equal((await x.go('read', {rows, topics: TOPICS}, 'good', 'https://evil.example')).cors, null); assert.equal((await x.go('read', {rows, topics: TOPICS})).cors, SITE); });
test('reads untidy answers', () => { assert.deepEqual(parseJson('<think>{no}</think>Sure: ```json\n{"a":1}\n```'), {a: 1}); assert.deepEqual(parseJson('[{"i":0}]'), [{i: 0}]); });
