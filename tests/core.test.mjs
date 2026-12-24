// Version 10, priority 1: scoring, evidence, protection, totals and imports. All accounts are invented except the official directory.
import {test} from 'node:test'; import assert from 'node:assert/strict'; import {createRequire} from 'node:module'; import {readFileSync} from 'node:fs'; import {deflateRawSync} from 'node:zlib'; import vm from 'node:vm';
const core = createRequire(import.meta.url)('../web/core.js'), {START, judge, tally, canBulk, evidenceOf, confirmed, applyDirectory, DIRECTORY, addReading, readingOf, observed, readText, readZip, mergeReads, applyImport, planImport, idOf} = core;
const SAMPLE = JSON.parse(vm.runInNewContext(readFileSync(new URL('../web/sample.js', import.meta.url), 'utf8') + ';JSON.stringify(SAMPLE)'));
const A = (h, x = {}) => ({p: 'ig', h, n: h, f: 1, k: 'public', c: 3, t: [], ...x}), mapOf = l => new Map(l.map(a => [idOf(a.p, a.h), a]));
const many = (n, x, tag) => Array.from({length: n}, (_, i) => A(tag + i, x));

test('FC-01 sample: 60 accounts, 11 off-topic, and 26 with 5 off-topic on Instagram', () => {
  const ig = SAMPLE.filter(a => a.p === 'ig'); assert.equal(SAMPLE.length, 60); assert.equal(tally(SAMPLE, START).off, 11); assert.equal(ig.length, 26); assert.equal(tally(ig, START).off, 5);
});
test('FC-02 sample: 25 of 56 is 45%, groups add up to 60, and 56% only if all 11 leave', () => {
  const n = tally(SAMPLE, START); assert.deepEqual([n.fits, n.kept, n.off, n.unsure, n.neutral, n.person, n.unread, n.gone], [25, 0, 11, 5, 15, 4, 0, 0]);
  assert.equal(n.fits + n.kept + n.off + n.unsure + n.neutral + n.person + n.unread + n.gone, n.all); assert.deepEqual([n.all, n.pool, n.read, n.score, n.after, n.goal], [60, 56, 56, 45, 56, true]);
});
test('FC-02 removed and personal accounts are never eligible, even when also kept', () => {
  const n = tally([A('a', {t: ['AI']}), A('b', {d: 'done', t: ['AI']}), A('c', {k: 'person', d: 'keep'}), A('d', {k: 'person', pr: 1})], START); assert.deepEqual([n.pool, n.person, n.gone, n.kept, n.score], [1, 2, 1, 0, 100]);
});
test('FC-02 nothing is scored below 60% read or with nothing eligible; 6 of 10 is scored', () => {
  const un = many(5, {c: 0}, 'u'), n5 = tally([...many(5, {t: ['AI']}, 'f'), ...un], START); assert.deepEqual([n5.enough, n5.goal], [false, false]);
  const n6 = tally([...many(3, {t: ['AI']}, 'f'), A('k', {t: ['Food'], d: 'keep'}), ...many(2, {t: ['Gossip']}, 'g'), ...many(4, {c: 0}, 'u')], START); assert.deepEqual([n6.enough, n6.score, n6.read, n6.pool], [true, 67, 6, 10]);
  for (const l of [[], [A('p', {k: 'person'})], [A('x', {d: 'done'})]]) { const z = tally(l, START); assert.deepEqual([z.enough, z.goal, z.score], [false, false, null]); }
  assert.equal(tally(many(3, {t: ['Gossip']}, 'g'), START).goal, false, 'no projection when nothing would be left');
});
test('FC-03 official accounts match on exact username and platform; lookalikes do not', () => {
  const w = {AI: 1, Gossip: -1};
  for (const [p, h] of [['ig', 'OpenAI'], ['x', 'ChatGPTapp'], ['ig', 'chatgpt'], ['x', 'claudeai'], ['ig', 'googlegemini'], ['x', 'GeminiApp']]) { const a = {p, h, n: '', f: 1}; assert.ok(applyDirectory(a), h); assert.equal(evidenceOf(a), 'dir'); assert.equal(judge(a, w).v, 'fits'); assert.ok(confirmed(a)); }
  for (const [p, h] of [['ig', 'openai_official'], ['ig', '0penai'], ['ig', 'claude.ai.tz'], ['tt', 'claudeai'], ['x', 'gemini_app']]) { const a = {p, h, n: 'OpenAI', f: 1}; assert.equal(applyDirectory(a), false, h); assert.equal(judge(a, w).v, 'unread'); assert.ok(!a.pr); }
  assert.ok([...DIRECTORY.keys()].every(k => k === k.toLowerCase()));
});
test('FC-03 a correction is never replaced by the directory, and a dropped entry is unread again', () => {
  const a = A('openai', {t: ['Business'], m: 1}); assert.equal(applyDirectory(a), false); assert.deepEqual(a.t, ['Business']);
  const b = A('not.listed.now', {s: 'dir', t: ['AI']}); applyDirectory(b); assert.deepEqual([b.s, b.c, judge(b, START).v], [undefined, 0, 'unread']);
});
test('FC-03 a name hint is never confirmed and never queued in bulk', () => {
  const fiona = A('fionaapple', {n: 'Fiona Apple', c: 2, t: ['Technology']}); assert.equal(applyDirectory(fiona), false); assert.equal(evidenceOf(fiona), 'hint'); assert.equal(confirmed(fiona), false);
  const off = A('gossip_name', {c: 2, t: ['Gossip']}); assert.equal(judge(off, START).v, 'off'); assert.equal(canBulk(off, START), false); assert.equal(canBulk(A('g', {t: ['Gossip']}), START), true); assert.equal(tally([fiona, off], START).hints, 2);
});
test('FC-03 AI plus gossip shows both reasons and stays out of bulk', () => { const a = A('mix', {t: ['AI', 'Gossip']}), j = judge(a, START); assert.equal(j.v, 'unsure'); assert.match(j.why, /AI is on your more list, but Gossip is on your less list/); assert.equal(canBulk(a, START), false); });
test('FC-04 protection beats topics, survives preference edits, and is per platform', () => {
  const ig = A('same', {t: ['Gossip'], pr: 1}), x = {...A('same', {t: ['Gossip']}), p: 'x'};
  for (const w of [START, {Gossip: -1}, {}]) assert.equal(judge(ig, w).v, 'kept'); assert.equal(canBulk(ig, START), false); assert.equal(judge(x, START).v, 'off'); assert.equal(canBulk(x, START), true);
  delete ig.pr; assert.equal(judge(ig, START).v, 'off'); assert.ok(!ig.d);
});
test('FC-04 the follow-back rule protects those accounts, and an explicit choice still wins', () => { const a = A('friend', {t: ['Gossip'], b: 1}); assert.equal(judge(a, START).v, 'off'); assert.equal(judge(a, START, {back: true}).v, 'person'); assert.equal(canBulk(a, START, {back: true}), false); a.d = 'queue'; assert.equal(judge(a, START, {back: true}).v, 'off'); });
test('FC-06 each total keeps its own date and source', () => {
  const d1 = 1e12, d2 = d1 + 864e5, l = addReading(addReading([], {fans: 1240, fol: 386, src: 'Typed by you'}, d1), {fol: 380, src: 'Screenshot'}, d2);
  assert.deepEqual(readingOf(l, 'fans'), {n: 1240, at: d1, src: 'Typed by you'}); assert.deepEqual(readingOf(l, 'fol'), {n: 380, at: d2, src: 'Screenshot'}); assert.equal(observed(l, 'fans').length, 1); assert.equal(observed(l, 'fol').length, 2);
});
test('FC-06 unknown stays blank, zero stays zero, estimates and failed reads change nothing', () => {
  const l = addReading([], {fans: 0, src: 'Typed by you'}, 5); assert.deepEqual([readingOf(l, 'fans').n, readingOf(l, 'fol')], [0, null]);
  for (const x of [{fans: 9, estimate: true}, {fans: null, fol: null}, {}, {fans: NaN}, {fans: -1}]) assert.equal(addReading(l, x, 9), l);
  let m = addReading([], {fans: 7, src: 'Import'}, 1); for (let i = 2; i < 90; i++) m = addReading(m, {fol: i, src: 'Typed by you'}, i); assert.equal(m.length, 60); assert.deepEqual(readingOf(m, 'fans'), {n: 7, at: 1, src: 'Import'});
});
test('FC-06 readings saved by version 9 still open', () => { const old = [{at: 10, fol: 1982, fans: 3448, src: 'From your import'}]; assert.deepEqual(readingOf(old, 'fans'), {n: 3448, at: 10, src: 'From your import'}); const l = addReading(old, {fol: 1980, src: 'Typed by you'}, 20); assert.equal(readingOf(l, 'fans').at, 10); assert.deepEqual([l.at(-1).fol, l.at(-1).fans], [1980, 3448], 'version 9 can still read the new entry'); });

// A small ZIP writer, so the files here are built the way Instagram builds them: parts, folders and compression.
function zip(files) {
  const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
  const local = [], dir = []; let at = 0;
  for (const [name, text] of files) { const n = Buffer.from(name), raw = Buffer.from(text), z = deflateRawSync(raw), h = Buffer.alloc(30), d = Buffer.alloc(46); h.writeUInt32LE(0x04034b50); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc(raw), 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26); d.writeUInt32LE(0x02014b50); d.writeUInt16LE(8, 10); d.writeUInt32LE(crc(raw), 16); d.writeUInt32LE(z.length, 20); d.writeUInt32LE(raw.length, 24); d.writeUInt16LE(n.length, 28); d.writeUInt32LE(at, 42); local.push(h, n, z); dir.push(d, n); at += 30 + n.length + z.length; }
  const D = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(D.length, 12); e.writeUInt32LE(at, 16); return new Blob([...local, D, e]);
}
const igRow = h => ({title: '', string_list_data: [{href: 'https://www.instagram.com/' + h, value: h, timestamp: 1}]});
const EXPORT = () => zip([['connections/followers_and_following/following.json', JSON.stringify({relationships_following: ['one.fc', 'two.fc', 'Two.FC', 'three.fc'].map(igRow).concat({title: '', string_list_data: []})})], ['connections/followers_and_following/followers_1.json', JSON.stringify([igRow('one.fc'), igRow('fan.a')])], ['connections/followers_and_following/followers_2.json', JSON.stringify([igRow('fan.b'), igRow('FAN.A')])], ['media/posts/1.json', '[]']]);
test('FC-07 a multi-part ZIP twice: no duplicates, and decisions, protection and topics stay', async () => {
  const acc = new Map(), first = mergeReads(await readZip(EXPORT(), 'ig')); assert.deepEqual([first.fol.size, first.fans.size, first.dupes, first.skipped, first.bad], [3, 3, 2, 1, ['A row with no username']]);
  applyImport(acc, 'ig', first, true, 1); assert.equal(acc.size, 5); Object.assign(acc.get('ig:one.fc'), {d: 'keep'}); Object.assign(acc.get('ig:two.fc'), {pr: 1}); Object.assign(acc.get('ig:three.fc'), {t: ['AI'], c: 3, m: 1, d: 'queue'});
  const before = JSON.stringify([...acc]), again = mergeReads(await readZip(EXPORT(), 'ig')), plan = planImport(acc, 'ig', again, true); assert.equal(JSON.stringify([...acc]), before, 'the preview changes nothing');
  assert.deepEqual([plan.added, plan.same, plan.left], [0, 3, 0]); applyImport(acc, 'ig', again, true, 2); assert.equal(JSON.stringify([...acc]), before);
});
test('FC-07 decisions, protection and corrections outlast a list that leaves the account out', () => {
  const acc = mapOf([A('kept', {d: 'keep'}), A('safe', {pr: 1}), A('fixed', {m: 1, t: ['AI']}), A('plain')]), r = mergeReads([readText('following.txt', 'new.one', 'ig')]);
  assert.deepEqual([planImport(acc, 'ig', r, true).left, planImport(acc, 'ig', r, false).left], [4, 0]); applyImport(acc, 'ig', r, true, 1); assert.deepEqual([...acc.keys()].sort(), ['ig:fixed', 'ig:kept', 'ig:new.one', 'ig:safe']);
  applyImport(acc, 'ig', mergeReads([readText('following.txt', 'safe\nkept', 'ig')]), true, 2); assert.deepEqual([acc.get('ig:safe').pr, acc.get('ig:safe').f, acc.get('ig:kept').d], [1, 1, 'keep']);
});
test('FC-07 JSON, HTML, CSV and TXT all read the same accounts', () => {
  const want = ['asha.fc', 'juma_fc'], got = (n, t, p = 'ig') => mergeReads([readText(n, t, p)]).fol;
  assert.deepEqual([...got('following.json', JSON.stringify({relationships_following: want.map(igRow)})).keys()], want);
  assert.deepEqual([...got('following.html', want.map(h => `<a target="_blank" href="https://www.instagram.com/_u/${h}">x</a>`).join('') + '<a href="https://example.com/x">no</a>').keys()], want);
  assert.deepEqual([...got('following.txt', 'Date: 2026-01-01\nUsername: asha.fc\n\n@juma_fc\n').keys()], want);
  const csv = got('following.csv', '\uFEFFname,username\n"Asha, M.",asha.fc\nJuma,@juma_fc\n'); assert.deepEqual([...csv.keys()], want); assert.equal(csv.get('asha.fc').n, 'Asha, M.');
  const own = mergeReads([readText('unfollow-list.csv', 'platform,username,name,topics,link\n"Instagram","asha.fc","Asha","AI","x"\n"X","other","O","","x"\n', 'ig')]); assert.deepEqual([[...own.fol.keys()], own.skipped], [['asha.fc'], 1]);
  assert.deepEqual([...got('Following List.txt', 'Date: 1\nUsername: juma_fc\n', 'tt').keys()], ['juma_fc']);
});
test('FC-07 the same username on two platforms stays separate', () => { const acc = new Map(); for (const p of ['ig', 'tt']) applyImport(acc, p, mergeReads([readText('following.txt', 'same.name', p)]), true, 1); acc.get('ig:same.name').pr = 1; assert.equal(acc.size, 2); assert.ok(!acc.get('tt:same.name').pr); });
test('FC-07 malformed files are refused', async () => { assert.throws(() => readText('following.json', '{"relationships_following": [', 'ig'), /not readable JSON/); await assert.rejects(readZip(new Blob(['not a zip']), 'ig'), /could not be opened/); await assert.rejects(readZip(zip([['notes.json', '[]']]), 'ig'), /No Instagram following list/); });
test('FC-11 edits from two devices join field by field, and this device wins a real clash', () => {
  const {mergeDoc, merge3} = core, base = {rows: [A('a', {d: ''}), A('b'), A('c')]};
  const mine = {rows: [A('a', {d: 'queue'}), A('b', {pr: 1})]}, theirs = {rows: [A('a', {d: '', t: ['AI']}), A('b'), A('c'), A('d')]};
  const out = Object.fromEntries(mergeDoc(base, mine, theirs).rows.map(a => [a.h, a])); assert.deepEqual(Object.keys(out).sort(), ['a', 'b', 'd'], 'removed here stays removed, added there arrives');
  assert.deepEqual([out.a.d, out.a.t, out.b.pr], ['queue', ['AI'], 1]); assert.deepEqual(merge3({w: {AI: 1}}, {w: {AI: -1}}, {w: {AI: 1, Food: 1}}), {w: {AI: -1, Food: 1}}); assert.equal(merge3({x: 1}, {x: 2}, {x: 3}).x, 2); assert.deepEqual(mergeDoc(null, {rows: [A('m')]}, {rows: [A('t')]}).rows.map(a => a.h).sort(), ['m', 't']);
});
test('the app and the AI service know the same platforms and topics', async () => { const h = await import('../supabase/functions/ai/handler.js'), c = (await import('../web/core.js')).default; assert.deepEqual(h.TOPICS, c.TOPICS); assert.deepEqual(Object.entries(h.PLATFORMS).map(([k, v]) => [k, ...v]), Object.entries(c.PLATFORMS).map(([k, v]) => [k, v.name, v.max])); });
test('unpacking stops when a ZIP holds more than it claims', async () => { const c = (await import('../web/core.js')).default, {deflateRawSync} = await import('node:zlib'), big = deflateRawSync(Buffer.alloc(3e6, 32)); assert.ok(big.length < 5000); const open = () => new Blob([big]).stream().pipeThrough(new DecompressionStream('deflate-raw')); assert.equal((await c.textUpTo(open(), {n: 3e6})).length, 3e6); await assert.rejects(c.textUpTo(open(), {n: 1e6}), /far more/); });
test('the main address and /new/ open the same page', () => { const at = f => readFileSync(new URL('../web/' + f, import.meta.url), 'utf8').replace('<base href="../">', '').replace('<meta name="robots" content="noindex">', '').replace('new/manifest', 'manifest').replace(/\s+/g, ' '); assert.equal(at('index.html'), at('new/index.html')); });

const yid = n => 'UC' + String(n).padStart(20, '0') + '-_', yrow = (n, name) => `${yid(n)},http://www.youtube.com/channel/${yid(n)},${name}`;
test('YouTube: reads the Takeout list in any language, with commas and quotes in names', () => {
  const r = readText('subscripciones.csv', '\uFEFFID del canal,URL del canal,T\u00edtulo\r\n' + [yrow(1, 'Plain'), yrow(2, '"Maps, Charts; and more"'), yrow(3, '"The ""Quiet"" Lab"'), yrow(4, '')].join('\r\n') + '\r\n', 'yt');
  assert.deepEqual(r.fol.map(x => x.n), ['Plain', 'Maps, Charts; and more', 'The "Quiet" Lab', '']); assert.equal(r.fol[0].h, yid(1), 'the ID keeps its capitals'); assert.ok(r.hasFol && !r.hasFans);
});
test('YouTube: other files with channel IDs in the same export are not mistaken for subscriptions', () => {
  for (const t of [`Channel ID,Channel Country\n${yid(1)},TZ`, `Comment ID,Channel ID,Text\nabc,${yid(1)},hello`, `${yid(1)},https://www.youtube.com/channel/${yid(2)},Mismatch`, '']) assert.equal(readText('x.csv', t, 'yt').hasFol, false, t);
  assert.equal(core.cleanHandle('https://www.youtube.com/channel/' + yid(7), 'yt'), yid(7)); for (const x of ['somebody', '@handle', 'UCshort', 'https://evil.example/channel/' + yid(7)]) assert.equal(core.cleanHandle(x, 'yt'), '', x);
});
test('YouTube: a new list updates names, and channels are saved apart from every other app', () => {
  const m = mapOf([{p: 'yt', h: yid(1), n: 'Old', f: 1, d: 'keep'}, {p: 'yt', h: yid(2), n: 'Gone', f: 1}, A('ig.one')]); applyImport(m, 'yt', mergeReads([readText('s.csv', yrow(1, 'New') + '\n' + yrow(3, 'Third'), 'yt')]), true, 1);
  assert.deepEqual([...m.values()].map(a => [a.n, a.d]), [['New', 'keep'], ['ig.one', undefined], ['Third', undefined]]);
  for (let n = 0; n < 300; n++) { const b = core.bucketOf(idOf('yt', yid(n))); assert.ok(b >= 32 && b < 64); for (const p of ['ig', 'tt', 'x', 'th']) assert.ok(core.bucketOf(idOf(p, 'user' + n)) < 32); }
});
