// How the app gets to know an account, best evidence first:
//   1. The person's own answer.  2. A public record: the exact username is listed in Wikidata.
//   3. The AI's reading of the name, which is only a guess.  What the person likes and comments on says whether they care.
// Records and exports are read on this device. No username leaves it here.
const RECORDS = 1,
  known = {};
const knownFile = f =>
  (known[f] ||= fetch('new/known/' + f)
    .then(r => {
      if (!r.ok) throw 0;
      return f.endsWith('.json') ? r.json() : r.arrayBuffer().then(b => new Uint8Array(b));
    })
    .catch(() => {
      delete known[f];
      throw Error('The records could not be loaded. Check your connection.');
    }));
const codeOf = async (p, h) =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode((p === 'th' ? 'ig' : p) + ':' + h.toLowerCase()))).subarray(
    0,
    5,
  );
// Each record is 7 bytes, in order: 5 of a one-way code, then up to two kinds.
function lookUp(file, code) {
  let lo = 0,
    hi = file.length / 7 - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    let d = 0;
    for (let q = 0; q < 5 && !d; q++) d = file[m * 7 + q] - code[q];
    if (!d) return [file[m * 7 + 5], file[m * 7 + 6]].filter(k => k !== 255);
    d < 0 ? (lo = m + 1) : (hi = m - 1);
  }
  return null;
}
async function findRecords(list) {
  const {kinds} = await knownFile('kinds.json'),
    out = [];
  for (const p of new Set(list.map(a => a.p))) {
    const files = await Promise.all((p === 'th' ? ['ig', 'th'] : [p]).map(f => knownFile(f + '.bin')));
    for (const a of list)
      if (a.p === p) {
        const c = await codeOf(p, a.h);
        for (const f of files) {
          const k = lookUp(f, c);
          if (k) {
            out.push({id: idOf(a.p, a.h), what: kinds[k[0]][0], t: [...new Set(k.map(x => kinds[x][1]).filter(Boolean))]});
            break;
          }
        }
      }
  }
  return out;
}
// The person's answers and the app's own directory always win over a record.
const settled = a => a.m || a.km || a.s === 'dir' || a.s === 'wiki';
async function checkRecords() {
  const list = [...acc.values()].filter(a => !settled(a) && !demoRows.has(a)),
    found = await findRecords(list),
    n = {found: 0, people: 0};
  for (const r of found) {
    const a = acc.get(r.id);
    if (!a || settled(a)) continue;
    n.found++;
    if (a.k === 'person') n.people++;
    const sure = a.c === 3 && a.k !== 'person';
    a.k = 'public';
    a.w = r.what;
    if (r.t.length) {
      a.t = [...new Set([...r.t, ...(sure ? a.t || [] : [])])].slice(0, 3);
      a.c = 3;
      a.s = 'wiki';
      if (!sure) a.y = '';
    }
    touchAcc(r.id);
  }
  taste.recs = {v: RECORDS, at: Date.now(), n: (taste.recs?.n || 0) + n.found};
  touch('me');
  return n;
}
const recordsDue = () => !demo && following('all').length > 0 && taste.recs?.v !== RECORDS;
// Accounts Instagram has already closed keep a place in the list under a made-up name.
const closed = a => /^_*deleted_+/i.test(a.h);

// ---------- What the person reacts to ----------
// a.e = {n: likes, comments and saves, t: the last one}. taste.act[platform] = {from, to, n} says the export was read, so silence means something.
const acted = p => taste.act?.[p],
  quiet = a => !!acted(a.p) && !a.e && !!a.f,
  month = t => new Date(t).toLocaleDateString(LOCALE, {month: 'short', year: 'numeric'});
const reacts = a =>
  a.e
    ? `${fmt(a.e.n)} ${a.e.n === 1 ? 'reaction' : 'reactions'}, last ${month(a.e.t)}`
    : quiet(a)
      ? `No reaction since ${month(acted(a.p).from)}`
      : '';
const ACTIVITY =
  /(^|\/)(liked_posts|liked_comments|story_likes|liked_reels|post_comments(_\d+)?|reels_comments|saved_posts|saved_collections|close_friends)\.json$/i;
// Takes only who and when from an activity file. Comments, links and captions are never kept.
function readActivity(name, text, out) {
  let doc;
  try {
    doc = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return out;
  }
  const close = /close_friends/i.test(name),
    when = o => {
      const t =
        o?.string_list_data?.[0]?.timestamp ??
        o?.string_map_data?.Time?.timestamp ??
        o?.string_map_data?.['Saved on']?.timestamp ??
        o?.timestamp;
      return Number(t) > 1e9 ? Number(t) * (t < 1e12 ? 1000 : 1) : 0;
    };
  const labelled = (o, d = 0) => {
    if (!o || typeof o !== 'object' || d > 8) return '';
    if (typeof o.label === 'string' && /^(user ?name|owner|media owner|author)$/i.test(o.label) && typeof o.value === 'string') {
      const h = cleanHandle(o.value, 'ig');
      if (h) return h;
    }
    for (const v of Object.values(o))
      if (v && typeof v === 'object') {
        const h = labelled(v, d + 1);
        if (h) return h;
      }
    return '';
  };
  const who = o =>
    cleanHandle(o?.string_map_data?.['Media Owner']?.value || '', 'ig') ||
    cleanHandle(o?.title || '', 'ig') ||
    (close ? cleanHandle(o?.string_list_data?.[0]?.value || '', 'ig') : '') ||
    labelled(o?.label_values || o?.string_map_data);
  const lists = Array.isArray(doc) ? [doc] : Object.values(doc || {}).filter(Array.isArray);
  for (const l of lists)
    for (const o of l) {
      const h = who(o);
      if (!h) {
        out.missed++;
        continue;
      }
      const k = h.toLowerCase();
      if (close) {
        out.close.add(k);
        continue;
      }
      const t = when(o),
        e = out.who.get(k) || {n: 0, t: 0};
      e.n++;
      e.t = Math.max(e.t, t);
      out.who.set(k, e);
      out.n++;
      if (t) {
        out.from = Math.min(out.from, t);
        out.to = Math.max(out.to, t);
      }
    }
  return out;
}
const noActivity = () => ({who: new Map(), close: new Set(), n: 0, missed: 0, from: Infinity, to: 0});
// Opens only the activity files inside a ZIP. Messages, photos and searches are never opened.
async function zipActivity(file, out, left = {n: 400e6}) {
  const view = async (at, n) => new DataView(await file.slice(at, at + n).arrayBuffer()),
    tail = Math.min(file.size, 65557),
    end = await view(file.size - tail, tail);
  let i = tail - 22;
  while (i >= 0 && end.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) return out;
  const size = end.getUint32(i + 12, true),
    dir = await view(end.getUint32(i + 16, true), Math.min(size, 32e6)),
    dec = new TextDecoder();
  for (let at = 0; at + 46 <= dir.byteLength && dir.getUint32(at, true) === 0x02014b50;) {
    const len = dir.getUint16(at + 28, true),
      path = dec.decode(new Uint8Array(dir.buffer, at + 46, len)),
      raw = dir.getUint32(at + 24, true);
    if (ACTIVITY.test(path) && !/threads/i.test(path) && !path.startsWith('__MACOSX') && raw < 2e8) {
      const off = dir.getUint32(at + 42, true),
        h = await view(off, 30),
        from = off + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      let s = file.slice(from, from + dir.getUint32(at + 20, true)).stream();
      if (dir.getUint16(at + 10, true) === 8) s = s.pipeThrough(new DecompressionStream('deflate-raw'));
      readActivity(path, await textUpTo(s, left), out);
    }
    at += 46 + len + dir.getUint16(at + 30, true) + dir.getUint16(at + 32, true);
  }
  return out;
}
function applyActivity(p, x) {
  let n = 0;
  const close = [];
  for (const [id, a] of acc)
    if (a.p === p) {
      const e = x.who.get(a.h.toLowerCase());
      const was = JSON.stringify(a.e);
      if (x.n) e ? (a.e = e) : delete a.e;
      if (x.close.has(a.h.toLowerCase()) && !a.km) {
        a.k = 'person';
        a.km = 1;
        close.push(id);
      }
      if (a.e) n++;
      if (JSON.stringify(a.e) !== was || close.at(-1) === id) touchAcc(id);
    }
  if (x.n) taste.act = {...taste.act, [p]: {from: x.from, to: x.to, n: x.n, at: Date.now()}};
  touch('me');
  return {accounts: n, close: close.length};
}

// ---------- Learning from names ----------
// A starting list of telling words, in English and Swahili. The person's own answers count for more.
const WORDS = {
  Football: 'football soccer futbol soka mpira kandanda ligi premierleague goals striker',
  'Other sports': 'basketball nba boxing ngumi rugby cricket athletics tennis olympic motorsport racing michezo',
  Gaming: 'gaming gamer esports playstation xbox nintendo fifa easports',
  Technology: 'tech technology teknolojia gadget android iphone laptop computer software electronics simu',
  Programming: 'coding coder codes developer programming javascript python github devs',
  AI: 'chatgpt openai machinelearning artificial',
  'Data & analytics': 'analytics dataviz excel powerbi tableau statistics takwimu datascience',
  Books: 'books vitabu bookstagram reading author library maktaba poetry novel',
  Education: 'academy school shule university chuo elimu college learn tuition masomo scholarship',
  Science: 'science sayansi physics space nasa biology',
  Business: 'business biashara entrepreneur startup company enterprises group limited logistics construction',
  Money: 'finance money pesa fedha invest investment bank forex trading crypto uwekezaji',
  News: 'news habari gazeti media radio magazeti breaking times',
  Politics: 'politics siasa bunge parliament government serikali wizara',
  Music: 'music muziki muziq musica records beats bongoflava singeli lyrics gospel',
  'Film & TV': 'movie movies film cinema filamu netflix series bongomovie',
  Anime: 'anime manga otaku',
  'Comedy & memes': 'comedy memes funny vichekesho kicheko jokes meme',
  'Art & design': 'design designer interior interiors architecture architect graphics sanaa drawing',
  Photography: 'photography photographer photos picha studio lens',
  'Fashion & beauty':
    'fashion mitindo beauty urembo hair salon makeup nails wear clothing nguo viatu kicks sneakers shoes perfume jewelry barber',
  Food: 'food chakula chef recipe kitchen jikoni restaurant grill cafe bakery cakes burger pizza',
  Fitness: 'fitness workout mazoezi bodybuilding crossfit yoga',
  Health: 'health afya clinic hospital medical doctor daktari pharmacy dental',
  Travel: 'travel safari tours hotel resort beach zanzibar airline flights visit utalii',
  Nature: 'nature wildlife animals wanyama ocean garden plants',
  Faith: 'church kanisa bible ministry pastor gospel islam quran mosque msikiti imani injili',
  Motivation: 'motivation quotes mindset success hustle inspire',
  'Shopping & promos': 'shop store duka mall market sokoni accessories furniture deals sales discount gifts online',
};
const WORD = new Map(Object.entries(WORDS).flatMap(([t, l]) => l.split(' ').map(w => [w, t]))),
  LONG = [...WORD.keys()].filter(w => w.length > 4),
  DULL = new Set(
    'official real page the and for with your from tanzania tanzanian africa kenya east world global daily best king queen baby life love team club home'.split(
      ' ',
    ),
  );
function wordsOf(a) {
  const s = (a.p === 'yt' ? '' : a.h) + ' ' + (a.n || ''),
    l = s
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .filter(w => w.length > 2),
    whole = s.toLowerCase();
  return new Set([...l, ...LONG.filter(w => whole.includes(w))]);
}
let lessons = null;
const forget = () => {
  lessons = null;
};
function learned() {
  if (lessons) return lessons;
  const m = new Map();
  for (const a of acc.values())
    if (a.m && a.c === 3)
      for (const w of wordsOf(a))
        if (!DULL.has(w))
          for (const t of a.t) {
            const c = m.get(w) || {};
            c[t] = (c[t] || 0) + 1;
            m.set(w, c);
          }
  return (lessons = m);
}
// The most likely topics, best first.
function guess(a) {
  const s = {},
    add = (t, n) => {
      s[t] = (s[t] || 0) + n;
    },
    L = learned();
  for (const w of wordsOf(a)) {
    const c = L.get(w);
    if (c) for (const t in c) add(t, 2 + Math.min(4, c[t]));
    if (WORD.has(w)) add(WORD.get(w), 2.5);
  }
  (a.t || []).forEach((t, q) => add(t, (a.c === 2 ? 1.8 : 0.8) - q * 0.2));
  return Object.entries(s)
    .filter(x => !a.no?.includes(x[0]))
    .sort((x, y) => y[1] - x[1])
    .map(x => x[0]);
}
// What still needs the person: public accounts without a record, a confident reading or an answer.
const unsorted = () =>
    following().filter(a => a.k !== 'person' && a.c && a.c < 3 && !a.m && !a.pr && !closed(a) && !['queue', 'done'].includes(a.d)),
  closedOnes = () => following().filter(a => closed(a) && !['queue', 'done'].includes(a.d));
// Accounts with the same telling word in their name.
function alike(a, t) {
  const L = [...wordsOf(a)].filter(w => w.length > 3 && !DULL.has(w)),
    rest = unsorted().filter(b => b !== a);
  let best = [];
  for (const w of L) {
    const l = rest.filter(b => wordsOf(b).has(w));
    if (l.length > best.length && l.length < 60) {
      best = l;
      best.word = w;
    }
  }
  return best;
}
const answer = (a, t) => {
  if (!a.m && !a.o) a.o = {t: [...(a.t || [])], c: a.c || 0, k: a.k || '', s: a.s || ''};
  delete a.s;
  a.t = t;
  a.c = t.length ? 3 : 1;
  a.m = 1;
  a.k = 'public';
  touchAcc(idOf(a.p, a.h));
  forget();
};
// How well the list is known, for the bar on Insights.
function knowledge(l = following()) {
  const n = {you: 0, rec: 0, ai: 0, guess: 0, none: 0};
  for (const a of l)
    if (a.k !== 'person' && a.d !== 'done')
      n[a.m ? 'you' : ['wiki', 'dir'].includes(a.s) ? 'rec' : a.c === 3 ? 'ai' : a.c === 2 ? 'guess' : 'none']++;
  n.all = Object.values(n).reduce((x, y) => x + y, 0);
  n.sure = n.you + n.rec + n.ai;
  return n;
}

// ---------- Verified accounts to follow ----------
let picks = [];
const home0 = () => /Dar_es_Salaam/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
const loadPicks = () =>
  knownFile('picks.json')
    .then(l => {
      picks = l;
    })
    .catch(() => {});
function officials(t) {
  const no = new Set([...(taste.no || []), ...sugs.map(s => (s.p + ':' + s.h).toLowerCase())]),
    want = ui.plat === 'all' ? apps() : [ui.plat],
    out = [];
  for (const x of picks)
    if (x.t.includes(t)) {
      const p = want.find(k => x[k]);
      if (!p) continue;
      const id = idOf(p, x[p]);
      if (no.has(id) || ['ig', 'tt', 'x', 'th'].some(k => x[k] && acc.get(idOf(k, x[k]))?.f)) continue;
      out.push({p, h: x[p], n: x.n, y: x.y ? x.y[0].toUpperCase() + x.y.slice(1) : '', t: x.t, ok: 1, z: x.z});
    }
  return home0() ? out : out.sort((a, b) => a.z - b.z);
}
