// Pure logic: platforms, topics, scoring, and reading export files. No DOM here.
// To add a platform, add one entry to PLATFORMS (and a branch in readJson if its export is unusual).
const PLATFORMS = {
  ig: {name: 'Instagram', url: h => 'https://www.instagram.com/' + h + '/', max: 30,
    how: ['In Instagram, open your profile menu, then Accounts Center.', 'Your information and permissions, then Export your information.', 'Create export for your Instagram profile, Export to device.', 'Pick Followers and following only, All time, format JSON.', 'When Instagram says it is ready, download the ZIP and drop it here as it is.']},
  tt: {name: 'TikTok', url: h => 'https://www.tiktok.com/@' + h, max: 24,
    how: ['In TikTok, open Settings and privacy, then Account.', 'Download your data, choose JSON, request it.', 'Come back to the same screen when it is ready and download the ZIP.', 'Drop the ZIP here. Your Following and Followers lists are both inside.']},
  x: {name: 'X', url: h => 'https://x.com/' + h, max: 15,
    how: ['The X archive lists account numbers, not usernames, so it cannot be used here.', 'Open your profile, tap Following, and take screenshots as you scroll.', 'Add all the screenshots here at once. They are read on this device and never uploaded.', 'Check the usernames it found, then import. You can also type or paste them.']},
  th: {name: 'Threads', url: h => 'https://www.threads.com/@' + h, max: 30,
    how: ['If your Meta export contains a Threads following file, drop that ZIP here.', 'Or open your profile, tap your followers, then Following, and take screenshots as you scroll.', 'Add them all here. They are read on this device and never uploaded.', 'Check the usernames it found, then import.']},
  yt: {name: 'YouTube', url: h => 'https://www.youtube.com/channel/' + h, max: 24,
    how: ['Open Google Takeout and choose only YouTube.', 'Under All YouTube data, choose only subscriptions, then create the export.', 'Drop the ZIP here as it is.']}
};
const TOPICS = ['AI', 'Data & analytics', 'Technology', 'Programming', 'Football', 'Other sports', 'Gaming', 'Books', 'Education', 'Science', 'Business', 'Money', 'News', 'Politics', 'Music', 'Film & TV', 'Anime', 'Comedy & memes', 'Art & design', 'Photography', 'Fashion & beauty', 'Food', 'Fitness', 'Health', 'Travel', 'Nature', 'Faith', 'Motivation', 'Shopping & promos', 'Gossip', 'Drama', 'Clickbait'];
const START = {AI: 1, 'Data & analytics': 1, Technology: 1, Football: 1, Books: 1, Gossip: -1, Drama: -1, Clickbait: -1};

const idOf = (p, h) => p + ':' + h.toLowerCase();
// Accounts are saved in 64 parts. YouTube has the second half to itself, so a copy of the app from before YouTube,
// still open somewhere, never saves over a part that holds channels it does not know about.
const BUCKETS = 64;
const bucketOf = id => { let n = 7; for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n % 32 + (id.startsWith('yt:') ? 32 : 0); };

// Official accounts, matched on platform and exact username only. Each was checked against the owner's own site
// or announcement in December 2026: help.openai.com/articles/11725090, claude.com, gemini.google/about,
// Anthropic's launch post for @claudeai on X, and Google's launch of @GeminiApp on X.
const DIRECTORY = new Map(`ig|openai|OpenAI
ig|chatgpt|ChatGPT
tt|openai|OpenAI
tt|chatgpt|ChatGPT
x|openai|OpenAI
x|openaidevs|OpenAI Developers
x|chatgptapp|ChatGPT
ig|claudeai|Claude
th|claudeai|Claude
x|claudeai|Claude
x|anthropicai|Anthropic
ig|googlegemini|Google Gemini
tt|googlegemini|Google Gemini
x|geminiapp|Google Gemini App`.split('\n').map(l => { const [p, h, n] = l.split('|'); return [p + ':' + h, {n, t: ['AI', 'Technology']}]; }));
// Labels an account from the directory unless the person has already corrected it. Returns true when it changed.
function applyDirectory(a) {
  if (a.m || a.km) return false;
  const e = DIRECTORY.get(idOf(a.p, a.h));
  if (!e) { if (a.s !== 'dir') return false; delete a.s; a.t = []; a.c = 0; return true; }
  if (a.s === 'dir' && a.t?.join() === e.t.join()) return false;
  Object.assign(a, {t: [...e.t], c: 3, k: 'public', s: 'dir', n: a.n || e.n}); return true;
}
// What a label rests on. Only "you" and "dir" count as confirmed.
const EVIDENCE = {
  you: ['Confirmed by you', 'You set these topics.'],
  dir: ['Official account', 'This exact username is on the list of official accounts.'],
  ai: ['AI suggestion', 'It can be wrong.'],
  hint: ['Name hint only', 'Not confirmed. Open the profile first.'],
  guess: ['No evidence', 'The AI could not tell what this account posts.'],
  none: ['Not read yet', 'Nothing has been worked out yet.']
};
const evidenceOf = a => a.m ? 'you' : a.s === 'dir' ? 'dir' : !a.c ? 'none' : a.c >= 3 ? 'ai' : a.c === 2 ? 'hint' : 'guess';
const confirmed = a => ['you', 'dir'].includes(evidenceOf(a));
const both = (l, w) => l.join(' and ') + (l.length > 1 ? ' are' : ' is') + ' on your ' + w + ' list';

// What should happen to an account, given the topic dials and protection rules. The person's own decision always wins.
// rules.back: treat accounts that follow the person back as friends.
function judge(a, w, rules) {
  if (a.d === 'done') return {v: 'gone', why: 'You marked this account as unfollowed.'};
  // Personal accounts stay out of the score even when kept or protected, so each account counts once.
  if (a.k === 'person') return {v: 'person', why: (a.km ? 'You marked this as someone you know' : 'Looks like someone you know') + ', so it is never suggested for unfollowing.'};
  if (a.pr) return {v: 'kept', why: 'You protected this account, so it stays off every unfollow list.'};
  if (a.d === 'keep') return {v: 'kept', why: 'You chose to keep this one.'};
  if (rules?.back && a.b && a.d !== 'queue') return {v: 'person', why: 'Follows you back, and your rule protects those accounts.'};
  if (!a.c) return {v: 'unread', why: 'The AI has not looked at this one yet.'};
  const t = a.t || [];
  if (a.c < 2 || !t.length) return {v: 'unsure', why: 'Not enough to go on. Open the profile, or set its topics yourself.'};
  const up = t.filter(x => w[x] > 0), down = t.filter(x => w[x] < 0);
  if (up.length && down.length) return {v: 'unsure', why: 'Mixed: ' + both(up, 'more') + ', but ' + both(down, 'less') + '.', up, down};
  if (up.length) return {v: 'fits', why: 'You want more ' + up.join(' and ') + '.', up, down};
  if (down.length) return {v: 'off', why: 'You want less ' + down.join(' and ') + '.', up, down};
  return {v: 'neutral', why: t[0] + ' is neither on your more list nor your less list.', up, down};
}
// Protected accounts, name-only guesses, mixed accounts and unread ones never enter the queue in bulk.
const canBulk = (a, w, rules) => !a.pr && !['keep', 'queue', 'done'].includes(a.d) && evidenceOf(a) !== 'hint' && judge(a, w, rules).v === 'off';
// Every account lands in exactly one group. Personal and unfollowed accounts are left out of the score.
function tally(list, w, rules) {
  const n = {fits: 0, kept: 0, off: 0, unsure: 0, neutral: 0, person: 0, unread: 0, gone: 0, queue: 0, queueOff: 0, hints: 0};
  for (const a of list) { const v = judge(a, w, rules).v; n[v]++; if ((v === 'fits' || v === 'off') && evidenceOf(a) === 'hint') n.hints++; if (a.d === 'queue') { n.queue++; if (v === 'off') n.queueOff++; } }
  n.all = list.length; n.total = list.length - n.gone;
  const pool = n.total - n.person, read = pool - n.unread;
  n.read = read; n.pool = pool;
  n.enough = pool > 0 && read / pool >= .6;           // below 60% read, no score is shown
  n.score = read ? Math.round((n.fits + n.kept) * 100 / read) : null;
  n.after = read - n.off ? Math.round((n.fits + n.kept) * 100 / (read - n.off)) : null;
  n.goal = n.enough && n.off > 0 && n.after != null;  // a projection is shown only alongside a score
  return n;
}

// ---- Follower and following totals ----
// Each total keeps the time and source it was last seen, so updating one never makes the other look fresh.
function addReading(list, x, at) {
  const ok = v => Number.isInteger(v) && v >= 0, last = list.at(-1);
  if (x.estimate || (!ok(x.fol) && !ok(x.fans))) return list;
  const r = {at, src: x.src};
  for (const k of ['fol', 'fans']) {
    const old = readingOf(list, k), now = ok(x[k]);
    r[k] = now ? x[k] : old ? old.n : null; r[k + 'At'] = now ? at : old ? old.at : null; r[k + 'Src'] = now ? x[k + 'Src'] || x.src : old ? old.src : null;
  }
  return [...list, r].slice(-60);
}
// Readings saved by version 9 have one date for both totals.
const readingOf = (list, k) => { const l = list?.at(-1); return l?.[k] == null ? null : {n: l[k], at: l[k + 'At'] ?? l.at, src: l[k + 'Src'] ?? l.src}; };
const observed = (list, k) => (list || []).filter(r => r[k] != null && (r[k + 'At'] == null || r[k + 'At'] === r.at));

// ---- Reading files ----
// A YouTube channel is known by its ID, which never changes. Its name is what people see.
const CHANNEL = /^UC[\w-]{22}$/;
function cleanHandle(v, p) {
  if (typeof v !== 'string') return '';
  let s = v.trim();
  if (p === 'yt') { s = s.match(/^https?:\/\/(?:www\.|m\.)?youtube\.com\/channel\/([\w-]+)/i)?.[1] || s; return CHANNEL.test(s) ? s : ''; }
  if (/^https?:/i.test(s)) {
    try { const u = new URL(s); if (!/(^|\.)(instagram|tiktok|threads|x|twitter)\.(com|net)$/i.test(u.hostname)) return ''; s = u.pathname.replace(/^\/(_u\/)?/, '').split('/')[0]; } catch { return ''; }
  }
  s = s.replace(/^@/, '');
  if (!/^[a-z0-9_][a-z0-9._]*$/i.test(s) || s.length > PLATFORMS[p].max || s.includes('..') || s.endsWith('.')) return '';
  if (p === 'x' && s.includes('.')) return '';
  return s;
}
const reject = (out, x) => { out.skipped++; if (out.bad.length < 5) out.bad.push(String(x).slice(0, 40)); };
function readJson(name, text, p) {
  let doc;
  text = text.replace(/^\uFEFF/, '');
  if (/^\s*window\.YTD\./.test(text)) throw Error('The X archive only holds account numbers, not usernames. Add screenshots of your Following list, or paste your usernames.');
  try { doc = JSON.parse(text); } catch { throw Error(name + ' is not readable JSON. Drop the original file from the platform.'); }
  const out = {fol: [], fans: [], hasFol: false, hasFans: false, skipped: 0, bad: []};
  const take = (arr, fans) => {
    out[fans ? 'hasFans' : 'hasFol'] = true;
    for (const it of arr) {
      const s = Array.isArray(it?.string_list_data) ? it.string_list_data[0] : null;
      const tries = typeof it === 'string' ? [it] : [s?.value, s?.href, it?.title, it?.UserName, it?.Username, it?.username, it?.handle, it?.screen_name];
      const h = tries.map(x => cleanHandle(x, p)).find(Boolean);
      if (!h) { reject(out, tries.find(x => typeof x === 'string' && x) || 'A row with no username'); continue; }
      const n = it?.full_name || it?.display_name || it?.name || '';
      out[fans ? 'fans' : 'fol'].push({h, n: typeof n === 'string' ? n.slice(0, 80) : ''});
    }
  };
  const fansFile = /^followers?([_-]\d+)?\./i.test(name);
  if (Array.isArray(doc)) take(doc, fansFile);
  else (function walk(o, depth) {
    if (!o || typeof o !== 'object' || depth > 6) return;
    for (const [k, v] of Object.entries(o)) {
      if (Array.isArray(v)) {
        if (/^(relationships_followers|FansList|followers|Fans)$/i.test(k)) take(v, true);
        else if (/^(relationships_following|Following|text_post_app_text_post_app_following|data)$/i.test(k)) take(v, false);
      } else walk(v, depth + 1);
    }
  })(doc, 0);
  return out;
}
function splitRow(l) {
  const out = ['']; let q = false;
  for (let i = 0; i < l.length; i++) { const c = l[i]; if (c === '"') { if (q && l[i + 1] === '"') { out[out.length - 1] += '"'; i++; } else q = !q; } else if (!q && /[,\t;]/.test(c)) out.push(''); else out[out.length - 1] += c; }
  return out.map(x => x.trim());
}
// Google Takeout: channel ID, its address, its name. The header and the file name are in the person's own language, so neither is relied on.
// Other files in the same export also hold channel IDs, so a row counts only when the address beside the ID agrees with it.
function readChannels(text) {
  const out = {fol: [], fans: [], hasFol: false, hasFans: false, skipped: 0, bad: []};
  for (const l of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = l.match(/^"?(UC[\w-]{22})"?,"?https?:\/\/(?:www\.)?youtube\.com\/channel\/(UC[\w-]{22})"?,(.*)$/i); if (!m || m[1] !== m[2]) continue;
    const n = m[3].trim().replace(/^"([\s\S]*)"$/, (_, x) => x.replace(/""/g, '"')).trim();
    out.fol.push({h: m[1], n: n.slice(0, 80)});
  }
  out.hasFol = out.fol.length > 0; return out;
}
function readText(name, text, p) {
  if (p === 'yt') return readChannels(text);
  if (/\.(json|js)$/i.test(name)) return readJson(name, text, p);
  const out = {fol: [], fans: [], hasFol: false, hasFans: false, skipped: 0, bad: []};
  const fans = /follower|fans/i.test(name), key = fans ? 'fans' : 'fol';
  out[fans ? 'hasFans' : 'hasFol'] = true;
  if (/\.html?$/i.test(name)) {
    for (const m of text.matchAll(/<a\b[^>]*?\bhref\s*=\s*["'](https?:[^"']+)["']/gi)) { const h = cleanHandle(m[1], p); if (h) out[key].push({h, n: ''}); }
  } else {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()), head = splitRow(lines[0] || '').map(x => x.toLowerCase());
    // A header row says which column holds the username. Without one, the first column is used.
    const at = head.length > 1 ? head.findIndex(x => /^(user ?_?name|handle|screen_name)$/.test(x)) : -1, nameAt = at < 0 ? 1 : head.findIndex(x => /^((full|display)[ _]?)?name$/.test(x)), platAt = at < 0 ? -1 : head.indexOf('platform');
    for (const line of at < 0 ? lines : lines.slice(1)) {
      const l = line.trim().replace(/^Username:\s*/i, '');
      if (at < 0 && /^(date|handle|username)\b/i.test(l)) continue;
      const row = splitRow(l), h = cleanHandle(row[Math.max(0, at)], p);
      if (platAt >= 0 && row[platAt] && row[platAt].toLowerCase() !== PLATFORMS[p].name.toLowerCase()) reject(out, l); 
      else if (h) out[key].push({h, n: (row[nameAt] || '').slice(0, 80)}); else reject(out, l);
    }
  }
  return out;
}
// Reads the ZIP directory and only the follower files, so a large media export stays fast.
// Counts what really comes out while unpacking, because a crafted ZIP can claim to be small.
async function textUpTo(stream, left) {
  const r = stream.getReader(), dec = new TextDecoder(); let s = '';
  for (;;) { const {done, value} = await r.read(); if (done) return s + dec.decode(); left.n -= value.length; if (left.n < 0) { r.cancel().catch(() => {}); throw Error('That ZIP unpacks to far more than an export should, so it was not read.'); } s += dec.decode(value, {stream: true}); }
}
async function readZip(file, p, most = 300e6) {
  const bad = 'This ZIP could not be opened. Unzip it and drop the following file itself.';
  const view = async (at, n) => { if (at < 0 || at + n > file.size) throw Error(bad); return new DataView(await file.slice(at, at + n).arrayBuffer()); };
  const tail = Math.min(file.size, 65557), end = await view(file.size - tail, tail);
  let i = tail - 22; while (i >= 0 && end.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw Error(bad);
  const size = end.getUint32(i + 12, true), offset = end.getUint32(i + 16, true);
  if (size > 32e6) throw Error(bad);
  const dir = await view(offset, size), dec = new TextDecoder(), found = [];
  for (let at = 0; at + 46 <= size;) {
    if (dir.getUint32(at, true) !== 0x02014b50) throw Error(bad);
    const len = dir.getUint16(at + 28, true), path = dec.decode(new Uint8Array(dir.buffer, at + 46, len)), name = path.split('/').pop();
    const ok = p === 'yt' ? /\.csv$/i.test(name) : p === 'tt' ? /(user_data.*\.json|^(following|followers?)( list)?\.txt)$/i.test(name)
      : /^(following|followers?)([_-]\d+)?\.(json|html?)$/i.test(name) && (p === 'th') === /threads/i.test(path);
    if (ok && !path.startsWith('__MACOSX')) found.push({name, at: dir.getUint32(at + 42, true), bytes: dir.getUint32(at + 20, true), raw: dir.getUint32(at + 24, true), how: dir.getUint16(at + 10, true)});
    at += 46 + len + dir.getUint16(at + 30, true) + dir.getUint16(at + 32, true);
  }
  if (!found.length && p === 'yt') throw Error('No subscriptions in this ZIP. In Google Takeout, choose YouTube, then subscriptions.');
  if (!found.length) throw Error('No ' + PLATFORMS[p].name + ' following list in this ZIP. Check that the platform chosen above matches the file.');
  const left = {n: most}, json = found.some(f => /json$/i.test(f.name)), out = [];
  for (const f of found.filter(f => !json || /json$/i.test(f.name)).slice(0, 100)) {
    if (f.raw > 200e6) throw Error(bad);
    const h = await view(f.at, 30), from = f.at + 30 + h.getUint16(26, true) + h.getUint16(28, true);
    let s = file.slice(from, from + f.bytes).stream();
    if (f.how === 8) s = s.pipeThrough(new DecompressionStream('deflate-raw'));
    out.push(readText(f.name, await textUpTo(s, left), p));
  }
  if (p === 'yt' && !out.some(x => x.hasFol)) throw Error('No subscriptions in this ZIP. In Google Takeout, choose YouTube, then subscriptions.');
  return out;
}
function mergeReads(parts) {
  const r = {fol: new Map(), fans: new Map(), hasFol: false, hasFans: false, skipped: 0, dupes: 0, bad: []};
  for (const x of parts) {
    r.hasFol ||= x.hasFol; r.hasFans ||= x.hasFans; r.skipped += x.skipped || 0; r.bad = [...r.bad, ...(x.bad || [])].slice(0, 5);
    for (const k of ['fol', 'fans']) for (const a of x[k]) { const id = a.h.toLowerCase(); if (r[k].has(id)) r.dupes++; else r[k].set(id, a); }
  }
  return r;
}
// Applies an import. complete = the file is the whole following list, so absences mean something.
// Anything the person decided, protected or corrected stays saved even when the account is missing from a new list.
const worthKeeping = a => a.d === 'done' || a.d === 'keep' || a.pr || a.m || a.km;
function applyImport(acc, p, r, complete, now) {
  const info = {added: 0, confirmed: 0, reopened: 0, left: 0}, touched = new Set();
  if (r.hasFol) {
    if (complete) for (const [id, a] of acc) if (a.p === p && a.f && !r.fol.has(a.h.toLowerCase())) {
      if (a.d === 'done') { info.confirmed++; a.ok = 1; } else info.left++;
      a.f = 0; touched.add(id); if (!a.b && !worthKeeping(a)) acc.delete(id);
    }
    for (const [k, x] of r.fol) {
      const id = p + ':' + k, a = acc.get(id);
      if (!a) { acc.set(id, {p, h: x.h, n: x.n, f: 1, at: now}); info.added++; }
      else { if (p === 'yt' && x.n) a.n = x.n; if (!a.f) { info.added++; if (a.d === 'done') { a.d = ''; a.ok = 0; } } else if (a.d === 'done' && complete) { a.d = 'queue'; info.reopened++; } a.f = 1; if (x.n && !a.n) a.n = x.n; }
      touched.add(id);
    }
  }
  if (r.hasFans) {
    if (complete) for (const [id, a] of acc) if (a.p === p && a.b && !r.fans.has(a.h.toLowerCase())) { a.b = 0; touched.add(id); if (!a.f && !worthKeeping(a)) acc.delete(id); }
    for (const [k, x] of r.fans) { const id = p + ':' + k, a = acc.get(id); if (a) a.b = 1; else acc.set(id, {p, h: x.h, n: x.n, f: 0, b: 1, at: now}); touched.add(id); }
  }
  return {info, touched};
}
// The same import on a copy, so the person can see what would change before anything does.
function planImport(acc, p, r, complete) {
  const copy = new Map(); for (const [id, a] of acc) if (a.p === p) copy.set(id, {...a});
  const {info} = applyImport(copy, p, r, complete, 0); return {...info, same: r.hasFol ? r.fol.size - info.added : 0};
}
// Joins two sets of edits made from the same starting point, field by field. Where both changed the same field, this device wins.
function merge3(base, mine, theirs) {
  const j = JSON.stringify, plain = x => x && typeof x === 'object' && !Array.isArray(x);
  if (j(mine) === j(base)) return theirs; if (j(theirs) === j(base) || !plain(mine) || !plain(theirs)) return mine;
  const out = {}; for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = merge3(plain(base) ? base[k] : undefined, mine[k], theirs[k]); if (v !== undefined) out[k] = v; }
  return out;
}
// A row with x and no h is a YouTube decision kept without its channel (see new/yt.js).
const byId = b => Object.fromEntries((b?.rows || []).filter(a => a && typeof (a.h ?? a.x) === 'string').map(a => [a.h == null ? 'x:' + a.x : idOf(a.p, a.h), a]));
const mergeDoc = (base, mine, theirs) => mine?.rows ? {rows: Object.values(merge3(byId(base), byId(mine), byId(theirs)))} : merge3(base, mine, theirs);
if (typeof module !== 'undefined') module.exports = {merge3, mergeDoc, PLATFORMS, TOPICS, START, DIRECTORY, EVIDENCE, applyDirectory, evidenceOf, confirmed, canBulk, addReading, readingOf, observed, planImport, judge, tally, cleanHandle, readText, readZip, textUpTo, mergeReads, applyImport, idOf, bucketOf};
