'use strict';
// Everything the preview knows and saves. These functions are the live app's own, copied from ../app.js,
// so both read and write the same list in the same way. What the person sees is in app.js.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = n => (n == null ? 'Not set' : Number(n).toLocaleString());
const day = t => new Date(t).toLocaleDateString(LOCALE, {day: 'numeric', month: 'short', year: 'numeric'});
const LABEL = {
  fits: 'Fits',
  kept: 'Kept by you',
  off: 'Off-topic',
  unsure: 'Needs review',
  neutral: 'Neutral',
  person: 'Personal',
  unread: 'Not read yet',
  gone: 'Unfollowed',
};
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b || a + 's');
// Sample accounts are copied, so trying things out never changes the originals.
let demoRows;
const demoAcc = () => {
  demoRows = new Set();
  return new Map(
    SAMPLE.map(a => {
      const c = {...a, t: [...a.t]};
      demoRows.add(c);
      return [idOf(a.p, a.h), c];
    }),
  );
};
let acc = demoAcc(),
  demo = true;
let taste = {w: {...START}, custom: []},
  counts = {},
  sugs = [];
let ui = {
  view: 'mix',
  plat: 'all',
  step: 'decide',
  filter: 'off',
  q: '',
  topic: '',
  imp: 'ig',
  shown: 60,
  skip: [],
  qskip: [],
  opened: '',
  sel: null,
};
let look = {name: '', theme: 'auto'},
  me = {};
let points = [];
let undo = null,
  sample = null,
  store = null,
  reading = null,
  loaded = false;
// YouTube decisions waiting for their channels: code -> {b: which saved part, row}.
const held = new Map();
const dials = {}; // Only here because the copied code resets dials.order.
const topicsAll = () => [...new Set([...TOPICS, ...taste.custom])];
// "All" means the apps this person chose. A list for an app they took away stays saved, out of sight.
const seen = (p = ui.plat) => {
  const on = p === 'all' && shownApps();
  return a => (on ? on.has(a.p) : a.p === p);
};
const following = (p = ui.plat) => {
  const ok = seen(p);
  return [...acc.values()].filter(a => a.f && ok(a));
};
const J = a => judge(a, taste.w, taste.rules),
  T = l => tally(l, taste.w, taste.rules),
  bulk = a => canBulk(a, taste.w, taste.rules);
const nameOf = a => a.n || (a.p === 'yt' ? 'YouTube channel' : a.h);
// What goes under a name. A YouTube channel has an ID in place of a username, which says nothing to anybody.
const underOf = a => (a.p === 'yt' ? 'YouTube' : a.h);
// ---------- Saving: private to each person who opens the app ----------
const dirty = new Set(),
  lastSaved = {};
let saving = false,
  failing = false,
  saveTimer;
function touch(...keys) {
  for (const k of keys) dirty.add(k);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 500);
  showSaved();
}
const touchAcc = id => {
  if (!demo) touch('a' + bucketOf(id));
};
function bodyOf(k) {
  if (k === 'me') return {taste, counts, sugs: sugs.slice(-120), demo, look, points, skip: ui.skip.slice(-300)};
  const n = +k.slice(1),
    rows = [];
  for (const [id, a] of acc) if (bucketOf(id) === n) rows.push(a);
  for (const k of held.values()) if (k.b === n) rows.push(k.row);
  return {rows};
}
async function flush() {
  if (!store || saving || !dirty.size) return;
  stash();
  if (!loaded) return;
  saving = true;
  const keys = [...dirty];
  dirty.clear();
  let failed = null;
  const work = async () => {
    while (keys.length) {
      const k = keys.pop(),
        body = JSON.parse(JSON.stringify(bodyOf(k)));
      try {
        await store.doc(k).set(body);
        lastSaved[k] = JSON.stringify(body);
      } catch (e) {
        dirty.add(k);
        failed = e;
      }
    }
  };
  await Promise.all([work(), work(), work()]);
  saving = false;
  failing = !!failed;
  stash();
  if (dirty.size) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, failed ? 8000 : 400);
  }
}
// Keeps unsaved edits on this device, with what they started from, so closing the app offline loses nothing.
function stash() {
  const o = {};
  for (const k of dirty) o[k] = {base: lastSaved[k] || 'null', mine: JSON.parse(JSON.stringify(bodyOf(k)))};
  store?.stash?.(o);
  showSaved(!loaded);
}
addEventListener('offline', () => showSaved());
addEventListener('online', () => {
  showSaved();
  flush();
});
// Puts one saved document on screen.
function adopt(k, c) {
  if (k === 'me') {
    taste = c.taste || taste;
    counts = c.counts || {};
    sugs = c.sugs || [];
    points = c.points || [];
    if (Array.isArray(c.skip)) ui.skip = c.skip;
    if (c.look) {
      look = {...look, ...c.look};
      applyLook();
    }
    if (c.demo === false && demo) {
      demo = false;
      for (const [id, a] of acc) if (demoRows.has(a)) acc.delete(id);
    }
    if (demo) delete taste.run;
    return;
  }
  const n = +k.slice(1),
    rows = c.rows || [];
  if (rows.length && demo) {
    demo = false;
    acc = new Map();
  }
  if (demo) return;
  for (const id of [...acc.keys()]) if (bucketOf(id) === n) acc.delete(id);
  for (const [x, k] of held) if (k.b === n) held.delete(x);
  for (const a of rows)
    if (a?.p === 'yt' && typeof a.x === 'string' && a.h == null) held.set(a.x, {b: n, row: a});
    else if (a && PLATFORMS[a.p] && typeof a.h === 'string') {
      applyDirectory(a);
      acc.set(idOf(a.p, a.h), a);
    }
}
function loadDocs(docs) {
  let changed = false;
  if (saving) return changed;
  for (const d of [...docs].sort((a, b) => (b.id === 'me') - (a.id === 'me'))) {
    const k = d.id,
      b = d.data();
    if (!b || !/^(me|a\d+)$/.test(k)) continue;
    const s = JSON.stringify(b);
    if (lastSaved[k] === s) continue;
    changed = true;
    adopt(
      k,
      dirty.has(k) ? mergeDoc(JSON.parse(lastSaved[k] || 'null'), JSON.parse(JSON.stringify(bodyOf(k))), JSON.parse(s)) : JSON.parse(s),
    );
    lastSaved[k] = s;
  }
  return changed;
}
// ---------- Restore points: automatic copies, newest three ----------
const vault = i => store.doc('vault').collection('parts').doc(i),
  PART = 60000;
const packed = (all = true) => ({
  app: 'feed-cleanser',
  v: 10,
  taste,
  counts,
  sugs,
  accounts: demo ? [] : [...acc.values()].filter(a => all || !a.via),
});
async function keepPoint(why) {
  if (demo || !store || !loaded) return false;
  // Channels loaded from Google may not be kept beyond 30 days, so a restore point leaves them out, and going back leaves them alone.
  const text = JSON.stringify(packed(false)),
    at = Date.now(),
    n = Math.ceil(text.length / PART),
    p = {id: 'p' + at, at, why, n: acc.size, parts: n};
  try {
    for (let i = 0; i < n; i++) await vault(p.id + '-' + i).set({s: text.slice(i * PART, (i + 1) * PART)});
    points = [p, ...points];
    const old = points.splice(3);
    touch('me');
    for (const o of old) for (let i = 0; i < o.parts; i++) await vault(o.id + '-' + i).delete();
  } catch {
    return points.includes(p);
  }
  return true;
}
function applyBackup(b) {
  if (b?.app !== 'feed-cleanser' || !Array.isArray(b.accounts)) throw Error('bad');
  taste = {
    w: b.taste?.w || {},
    custom: b.taste?.custom || [],
    rules: b.taste?.rules || {},
    ...(b.taste?.profiles && {profiles: b.taste.profiles}),
    ...(b.taste?.past && {past: b.taste.past}),
    ...Object.fromEntries(
      ['act', 'recs', 'no', 'log', 'rem', 'hi', 'mix', 'days', 'okAsk', 'tips', 'apps'].filter(k => b.taste?.[k]).map(k => [k, b.taste[k]]),
    ),
  };
  counts = b.counts || {};
  sugs = b.sugs || [];
  const rows = b.accounts.filter(a => PLATFORMS[a?.p] && cleanHandle(a.h, a.p)),
    stay = demo ? [] : [...acc.values()].filter(a => a.via);
  if (rows.length) {
    demo = false;
    for (const a of rows) applyDirectory(a);
    acc = new Map([...rows, ...stay].map(a => [idOf(a.p, a.h), a]));
  }
  dials.order = null;
  touch('me', ...(demo ? [] : Array.from({length: BUCKETS}, (_, i) => 'a' + i)));
}
async function usePoint(id) {
  const p = points.find(x => x.id === id);
  if (!p) return;
  toast('Restoring…');
  try {
    let text = '';
    for (let i = 0; i < p.parts; i++) {
      const d = await vault(p.id + '-' + i).get();
      if (!d.exists) throw Error('gone');
      text += d.data().s;
    }
    const b = JSON.parse(text);
    await keepPoint('Before a restore');
    applyBackup(b);
    go('mix');
    toast('Restored to ' + day(p.at));
  } catch {
    toast('That restore point could not be opened. Nothing was changed.');
  }
}
// Every change here is a note inside this app. Nothing is sent to a platform.
function change(ids, edit, text) {
  const was = ids
    .map(id => [id, acc.get(id)])
    .filter(x => x[1])
    .map(([id, a]) => [id, {d: a.d, ok: a.ok, pr: a.pr, at2: a.at2}]);
  for (const [id] of was) {
    edit(acc.get(id));
    touchAcc(id);
  }
  toast(text, () => {
    for (const [id, x] of was) {
      const a = acc.get(id);
      if (a) {
        for (const k in x) x[k] === undefined ? delete a[k] : (a[k] = x[k]);
        touchAcc(id);
      }
    }
  });
  render();
}
const decide = (ids, d, text) =>
  change(
    ids,
    a => {
      a.d = d;
      if (d === 'done') a.at2 = Date.now();
    },
    text,
  );
// Protection beats every suggestion, and takes the account off the queue.
function protect(id, on) {
  const a = acc.get(id);
  if (!a) return;
  change(
    [id],
    a => {
      if (on) {
        a.pr = 1;
        if (a.d === 'queue') a.d = '';
      } else delete a.pr;
    },
    on ? `${nameOf(a)} is protected` : `${nameOf(a)} is no longer protected, and goes back to normal review`,
  );
}
// First name from the person's own account, unless they typed one here.
const firstName = () => look.name || (me.name || '').trim().split(/\s+/)[0] || '';
function groupOf(a) {
  return a.k === 'person' ? 'People' : !a.c ? 'Not read yet' : a.c < 2 || !a.t?.length ? 'Unclear' : a.t[0];
}
// ---------- Clean ----------
const rank = {off: 0, unsure: 1, neutral: 2, unread: 3, fits: 4, person: 5, kept: 6, gone: 7};
// Everything on the Clean page comes from these, after the platform filter: headings, tabs, counts, search, queue and bulk actions.
const groups = (p = ui.plat) => {
  const l = following(p),
    ok = seen(p);
  return {
    decide: l.filter(a => !a.pr && !['keep', 'queue', 'done'].includes(a.d)),
    queue: l.filter(a => a.d === 'queue'),
    done: [...acc.values()].filter(a => a.d === 'done' && ok(a)),
    kept: l.filter(a => a.pr || a.d === 'keep'),
  };
};
const matching = g =>
  g.decide.filter(
    a =>
      (!ui.topic || groupOf(a) === ui.topic || a.t?.includes(ui.topic)) &&
      (!ui.q || (a.h + ' ' + (a.n || '') + ' ' + (a.t || []).join(' ')).toLowerCase().includes(ui.q)),
  );
// ---------- Short review sessions: Quick Clean (up to ten) and Focus (five minutes) ----------
// The session is saved with the topics, so it carries on after a reload or on another device.
const FIVE = 3e5,
  clock = ms => {
    const s = Math.ceil(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
const canReview = a => !!a && !!a.f && !a.pr && !['keep', 'queue', 'done'].includes(a.d);
const runNow = () => taste.run?.ids.find(id => !taste.run.res[id] && canReview(acc.get(id)));
const runCount = () => {
  const r = taste.run,
    seen = r.ids.filter(id => r.res[id]).length;
  return {seen, total: r.ids.filter(id => r.res[id] || canReview(acc.get(id))).length};
};
const runOpen = () => !!taste.run && !!runNow() && taste.run.left !== 0;
const saveRun = () => {
  if (!demo) touch('me');
};
// Changed here: accounts the app cannot place go to Sort, so Clean holds only what is worth a decision.
// Off-topic accounts first, then mixed ones and the ones the person never reacts to. Protected and personal accounts are never picked.
function pendingList() {
  const l = groups()
      .decide.map(a => [a, J(a).v])
      .filter(([a, v]) => v === 'off' || (v === 'unsure' && a.c > 1 && a.t?.length > 1) || (quiet(a) && ['neutral', 'unsure'].includes(v))),
    later = a => ui.skip.indexOf(idOf(a.p, a.h));
  return l
    .sort((x, y) => quiet(y[0]) - quiet(x[0]) || later(x[0]) - later(y[0]) || rank[x[1]] - rank[y[1]] || (y[0].c || 0) - (x[0].c || 0))
    .map(x => idOf(x[0].p, x[0].h));
}
// Marks the account as handled in this session, and lets Undo step back to it.
function runStep(id, what, edit) {
  const r = taste.run;
  r.res[id] = what;
  edit();
  saveRun();
  const back = undo;
  undo = () => {
    delete r.res[id];
    if (what === 'skip') ui.skip = ui.skip.filter(x => x !== id);
    taste.run = r;
    saveRun();
    back?.();
  };
}
function addCount(p, x) {
  const l = addReading(counts[p] || [], x, Date.now());
  if (l !== counts[p] && l.length) {
    counts[p] = l;
    touch('me');
  }
}
// ---------- The AI ----------
const say = e =>
  ({
    sampling_disabled: 'The AI is not set up yet.',
    rate_limited: 'You have used today’s AI allowance. Everything read so far is saved, so carry on tomorrow.',
    busy: 'The free AI is busy for everyone right now. Everything read so far is saved, so carry on a little later.',
    session_expired: 'Please sign in again.',
    image_rejected: 'One of those images could not be read. Try JPEG or PNG screenshots.',
    cancelled: 'Stopped.',
  })[e?.code] || 'The AI could not finish that. Try again.';

async function readAccounts(list, fresh = false) {
  if (reading || !sample || !list.length) return;
  const queue = [],
    topics = topicsAll();
  for (let i = 0; i < list.length; i += 25) queue.push(list.slice(i, i + 25));
  reading = {ctl: new AbortController(), total: list.length, n: 0, err: null};
  const me = reading;
  bar();
  const work = async () => {
    while (queue.length && !me.err && !me.ctl.signal.aborted) {
      const rows = queue.shift();
      try {
        const out = await sample.ask('read', {rows: rows.map(({p, h, n}) => ({p, h, n: n || ''})), topics, fresh}, me.ctl.signal);
        if (!Array.isArray(out)) throw {code: 'invalid_json'};
        for (const o of out) {
          const a0 = rows[o?.i],
            a = a0 && acc.get(idOf(a0.p, a0.h));
          if (!a) continue;
          if (a.s === 'dir') continue;
          if (!a.m && !a.km) a.k = o.k === 'person' ? 'person' : 'public';
          if (!a.m) {
            a.t = a.k === 'person' ? [] : (Array.isArray(o.t) ? o.t : []).filter(t => topics.includes(t)).slice(0, 3);
            a.c = [1, 2, 3].includes(o.c) ? o.c : 1;
          }
          if (!o.known) {
            a.g = a.k === 'public' && ['f', 'm', 'o'].includes(o.g) ? o.g : '';
            a.r = a.k === 'public' && /^[A-Z]{2}$/.test(o.r || '') ? o.r : '';
          }
          if (a.k === 'public') {
            a.y = String(o.y || '').slice(0, 120);
            if (!a.n) a.n = String(o.n || '').slice(0, 80);
          } else a.y = '';
          touchAcc(idOf(a.p, a.h));
        }
        me.n += rows.length;
        dials.order = null;
        bar();
        if (!document.activeElement?.matches('input,textarea,select')) render();
      } catch (e) {
        if (e.code !== 'cancelled') me.err ||= e;
      }
    }
  };
  await work();
  reading = null;
  render();
  bar(me.err || me.ctl.signal.aborted ? say(me.err || {code: 'cancelled'}) : '');
  if (!me.err && !me.ctl.signal.aborted) toast(`Read ${plural(me.n, 'account')}`);
}
const unreadList = () => (demo ? [] : following('all').filter(a => !a.c && a.k !== 'person' && a.d !== 'done'));
