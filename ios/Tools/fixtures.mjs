// Writes the sample accounts and the expected answers from the web app's own rules, so the iPhone app is tested against them.
// node ios/Tools/fixtures.mjs          writes both files
// node ios/Tools/fixtures.mjs --check  fails if either is out of date
import fs from 'node:fs'; import {createRequire} from 'node:module';
const root = new URL('../../', import.meta.url), core = createRequire(import.meta.url)(new URL('web/core.js', root).pathname);
const SAMPLE = new Function(fs.readFileSync(new URL('web/sample.js', root), 'utf8') + ';return SAMPLE')();
const cases = [], add = (a, back = false) => { const j = core.judge(a, core.START, {back}); cases.push({a, back, v: j.v, why: j.why, up: j.up || [], down: j.down || [], evidence: core.evidenceOf(a), bulk: core.canBulk(a, core.START, {back})}); };
SAMPLE.forEach(a => add(a));
const topics = [[], ['AI'], ['Gossip'], ['AI', 'Gossip'], ['Food'], ['AI', 'Books'], ['Gossip', 'Drama']];
for (const t of topics) for (const c of [0, 1, 2, 3]) for (const x of [{}, {d: 'queue'}, {d: 'keep'}, {d: 'done'}, {pr: 1}, {pr: 1, d: 'queue'}, {k: 'person'}, {k: 'person', km: 1, pr: 1}, {m: 1}, {s: 'dir'}, {b: 1}]) for (const back of [false, true]) add({p: 'ig', h: 'Case.One', n: 'Case', f: 1, k: 'public', c, t, ...x}, back);
const mixed = SAMPLE.map((a, i) => ({...a, ...(i % 7 === 0 ? {d: 'queue'} : i % 11 === 0 ? {d: 'keep'} : i % 13 === 0 ? {d: 'done'} : i % 5 === 0 ? {pr: 1} : i % 17 === 0 ? {c: 0} : {})}));
const unread = SAMPLE.map((a, i) => i % 2 ? {...a, c: 0} : a);
const pick = n => Object.fromEntries(['fits', 'kept', 'off', 'unsure', 'neutral', 'person', 'unread', 'gone', 'queue', 'pool', 'read', 'enough', 'score'].map(k => [k, n[k]]));
const tallies = [SAMPLE, mixed, unread, []].map(list => ({list, n: pick(core.tally(list, core.START, {}))}));
// Import: invented exports, read by the web app's own code.
import zlib from 'node:zlib';
function zip(files, how = 8) {
  const parts = [], dir = []; let at = 0;
  for (const [name, text] of files) {
    const n = Buffer.from(name), raw = Buffer.from(text), b = how ? zlib.deflateRawSync(raw) : raw, h = Buffer.alloc(30), d = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50); h.writeUInt16LE(how, 8); h.writeUInt32LE(b.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    d.writeUInt32LE(0x02014b50); d.writeUInt16LE(how, 10); d.writeUInt32LE(b.length, 20); d.writeUInt32LE(raw.length, 24); d.writeUInt16LE(n.length, 28); d.writeUInt32LE(at, 42);
    parts.push(h, n, b); dir.push(d, n); at += 30 + n.length + b.length;
  }
  const c = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(c.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, c, e]);
}
const ig = (h, href) => ({title: '', string_list_data: [{value: h, href: href || 'https://www.instagram.com/' + h, timestamp: 1}]}), J = JSON.stringify;
const following = J({relationships_following: [ig('one.fc'), ig('Two.FC'), ig('two.fc'), {title: 'titled_one', string_list_data: [{href: 'https://www.instagram.com/_u/titled_one'}]}, {title: '', string_list_data: []}, ig('bad name!', '')]}), fans = J([ig('fan.one'), ig('one.fc')]);
const flat = r => ({fol: [...r.fol.values()].map(x => [x.h, x.n]).sort(), fans: [...r.fans.values()].map(x => [x.h, x.n]).sort(), hasFol: r.hasFol, hasFans: r.hasFans, skipped: r.skipped, dupes: r.dupes});
const texts = [['following.json', following, 'ig'], ['followers_1.json', fans, 'ig'], ['user_data_tiktok.json', J({'Your Activity': {Following: {Following: [{Date: 'x', UserName: 'tt.one'}, {Date: 'x', UserName: 'tt_two'}]}, Follower: {FansList: [{UserName: 'fan_tt'}]}}}), 'tt'],
  ['following.html', '<div><a target="_blank" href="https://www.instagram.com/html.one">html.one</a><a href="https://evil.example/x">x</a><a href=\'https://www.instagram.com/_u/html_two\'>t</a></div>', 'ig'], ['list.csv', 'Platform,Username,Full name\nInstagram,csv.one,"One, Person"\nX,csv_two,Two\nInstagram,,None\n', 'ig'], ['list.txt', '@plain_one\nhttps://x.com/plain_two\nbad.dot\nUsername: plain_three\n', 'x'],
  ['Following.txt', 'Date: 2026-01-01\nUsername: tk.one\n\nDate: 2026-01-02\nUsername: tk.two\n', 'tt'], ['following.json', '{"relationships_following": [', 'ig'], ['following.js', 'window.YTD.following.part0 = []', 'x']]
  .map(([name, text, p]) => { try { return {name, text, p, out: flat(core.mergeReads([core.readText(name, text, p)]))}; } catch (e) { return {name, text, p, error: e.message}; } });
const zips = []; for (const [p, buf] of [['ig', zip([['connections/followers_and_following/following.json', following], ['connections/followers_and_following/followers_1.json', fans], ['media/huge.jpg', 'x'], ['__MACOSX/following.json', '[]'], ['threads/following.json', J({text_post_app_text_post_app_following: [ig('thread.one')]})]])], ['ig', zip([['a/following.html', '<a href="https://www.instagram.com/stored">s</a>']], 0)], ['th', zip([['your_threads_activity/threads/following.json', J({text_post_app_text_post_app_following: [ig('thread.one')]})]])], ['tt', zip([['user_data_tiktok.json', texts[2].text]])], ['x', zip([['data/following.js', '']])], ['ig', Buffer.from('not a zip at all, sorry about that')]]) {
  const b64 = buf.toString('base64'); try { zips.push({p, b64, out: flat(core.mergeReads(await core.readZip(new Blob([buf]), p)))}); } catch (e) { zips.push({p, b64, error: e.message}); }
}
const start = [{p: 'ig', h: 'stay', n: '', f: 1, d: 'queue', c: 3, k: 'public', t: ['AI']}, {p: 'ig', h: 'gone', f: 1, c: 0}, {p: 'ig', h: 'gone_kept', f: 1, d: 'keep'}, {p: 'ig', h: 'gone_done', f: 1, d: 'done'}, {p: 'ig', h: 'back_again', f: 1, d: 'done'}, {p: 'ig', h: 'fan_only', f: 0, b: 1}, {p: 'x', h: 'other', f: 1}, {p: 'ig', h: 'unfollower', f: 1, b: 1}];
const lists = [{fol: ['stay', 'back_again', 'fan_only', 'Brand.New', 'unfollower'], fans: ['fan_only', 'new.fan']}, {fol: ['stay', 'Brand.New']}, {fans: ['stay']}].flatMap(l => [true, false].map(complete => {
  const r = {fol: new Map((l.fol || []).map(h => [h.toLowerCase(), {h, n: 'N ' + h}])), fans: new Map((l.fans || []).map(h => [h.toLowerCase(), {h, n: ''}])), hasFol: !!l.fol, hasFans: !!l.fans}, acc = new Map(start.map(a => [core.idOf(a.p, a.h), {...a}]));
  const plan = core.planImport(acc, 'ig', r, complete); core.applyImport(acc, 'ig', r, complete, 5);
  return {fol: l.fol || null, fans: l.fans || null, complete, plan, after: [...acc.values()].map(a => [a.p + ':' + a.h, a.f || 0, a.b || 0, a.d || '']).sort()};
}));
const files = {'ios/App/Resources/sample.json': {topics: core.TOPICS, weights: core.START, accounts: SAMPLE}, 'ios/Tests/parity.json': {weights: core.START, cases, tallies}, 'ios/Tests/imports.json': {texts, zips, start, lists}};
// ZIP bytes differ between versions of Node, so only what was read from them is compared.
const plain = x => x.replace(/"b64":"[^"]*"/g, '');
let bad = 0; for (const [f, v] of Object.entries(files)) { const s = JSON.stringify(v) + '\n', u = new URL(f, root); if (process.argv[2] === '--check') { if (plain(fs.readFileSync(u, 'utf8')) !== plain(s)) { bad = 1; console.log(f + ' is out of date'); } } else fs.writeFileSync(u, s); }
console.log(cases.length + ' cases, ' + tallies.length + ' totals'); process.exit(bad);
