'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = n => n == null ? 'Not set' : Number(n).toLocaleString();
const day = t => new Date(t).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'});
const COLOR = {fits: '#22b35e', kept: '#7c5cff', off: '#ff5b5b', unsure: '#ffab1a', neutral: '#b4b8d0', person: '#3f82ff', unread: '#8d91ad', gone: '#b4b8d0'};
const LABEL = {fits: 'Fits', kept: 'Kept by you', off: 'Off-topic', unsure: 'Needs review', neutral: 'Neutral', person: 'Personal', unread: 'Not read yet', gone: 'Unfollowed'};
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b || a + 's');

// Sample accounts are copied, so trying things out never changes the originals.
let demoRows; const demoAcc = () => { demoRows = new Set(); return new Map(SAMPLE.map(a => { const c = {...a, t: [...a.t]}; demoRows.add(c); return [idOf(a.p, a.h), c]; })); };
let acc = demoAcc(), demo = true;
let taste = {w: {...START}, custom: []}, counts = {}, sugs = [];
let ui = {view: 'mix', plat: 'all', step: 'decide', filter: 'off', q: '', topic: '', imp: 'ig', shown: 60, skip: [], qskip: [], opened: '', sel: null};
let look = {name: '', theme: 'auto'}, me = {};
let points = [];
let undo = null, pend = null, sample = null, limits = null, store = null, reading = null, loaded = false;

const topicsAll = () => [...new Set([...TOPICS, ...taste.custom])];
// This earlier page does not show YouTube. The channels are kept as they are.
const following = (p = ui.plat) => [...acc.values()].filter(a => a.f && a.p !== 'yt' && (p === 'all' || a.p === p));
const J = a => judge(a, taste.w, taste.rules), T = l => tally(l, taste.w, taste.rules), bulk = a => canBulk(a, taste.w, taste.rules);
const where = (p = ui.plat) => p === 'all' ? '' : ' on ' + PLATFORMS[p].name;
const nameOf = a => a.n || a.h;
const av = (a, c) => `<span class="av" style="--c:${c || COLOR[J(a).v]}" aria-hidden="true">${esc([...nameOf(a).replace(/[^\p{L}\d]/gu, '')].slice(0, 2).join('') || '?')}</span>`;
const tagHtml = a => (a.t || []).map(t => `<span class="tag ${taste.w[t] > 0 ? 'up' : taste.w[t] < 0 ? 'down' : ''}">${esc(t)}</span>`).join('');
const openLink = (a, label = 'Open profile', cls = 'btn small') => demo && a.f ? `<span class="mute" style="font-size:14px">Sample account</span>` : `<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${esc(PLATFORMS[a.p].url(encodeURIComponent(a.h)))}">${label}</a>`;

const ICON = {fits: '<path d="M5 12.5l4.500 4.500L19 7.500"/>', off: '<circle cx="10" cy="8" r="4"/><path d="M3 20c0-8 14-8 14 0M16 10h6"/>', unsure: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>', up: '<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>', read: '<path d="M12 3l2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z"/>', dial: '<path d="M4 7h7M17 7h3M4 17h3M13 17h7"/><circle cx="14" cy="7" r="2.600"/><circle cx="10" cy="17" r="2.600"/>', add: '<circle cx="10" cy="8" r="4"/><path d="M3 20c0-8 14-8 14 0M19 7v6M16 10h6"/>', open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/>'};
const ico = (k, c) => `<span class="ico" style="--c:${c}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg></span>`;
const ART = {AI: ['sparkle', '#8353ee'], 'Data & analytics': ['chart-bar', '#2f7bff'], Technology: ['devices', '#12a5b8'], Programming: ['code', '#4b56d2'], Football: ['soccer-ball', '#1fa052'], 'Other sports': ['basketball', '#f07a1a'], Gaming: ['game-controller', '#7a48e0'], Books: ['book-open', '#c2571b'], Education: ['graduation-cap', '#2f6fd0'], Science: ['atom', '#0d9d8c'], Business: ['briefcase', '#8a5a34'], Money: ['coins', '#d99300'], News: ['newspaper', '#5a6478'], Politics: ['bank', '#6b6f9c'], Music: ['music-notes', '#e0348a'], 'Film & TV': ['film-slate', '#4a4660'], Anime: ['ghost', '#e0559f'], 'Comedy & memes': ['smiley', '#eda200'], 'Art & design': ['palette', '#d9468f'], Photography: ['camera', '#3a7f9e'], 'Fashion & beauty': ['dress', '#cf3aa6'], Food: ['fork-knife', '#ea6b20'], Fitness: ['barbell', '#e2592b'], Health: ['heartbeat', '#e23d57'], Travel: ['airplane-tilt', '#0aa0d6'], Nature: ['leaf', '#3a9d3f'], Faith: ['hands-praying', '#9a7436'], Motivation: ['flame', '#f2641d'], 'Shopping & promos': ['shopping-bag', '#189f74'], Gossip: ['chat-circle-dots', '#e0417a'], Drama: ['lightning', '#e69a00'], Clickbait: ['cursor-click', '#dd3b3b']};
const art = t => { const [i, c] = ART[t] || ['hash', '#8353ee']; return `<span class="ico" style="--c:${c}"><i class="ph-fill ph-${i}" aria-hidden="true"></i></span>`; };
let rings = 0;
const ring = (pc, inner, c = '', w = 9, id = 'rg' + ++rings) => `<div class="ring"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="1" x2="0" y2="1"><stop stop-color="#b79bff"/><stop offset="1" stop-color="#7a45ea"/></linearGradient></defs><circle cx="50" cy="50" r="44" fill="none" stroke="var(--track)" stroke-width="${w}"/>${pc > 0 ? `<circle cx="50" cy="50" r="44" fill="none" stroke="${c || `url(#${id})`}" stroke-width="${w}" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - Math.min(100, pc)}" transform="rotate(-90 50 50)"/>` : ''}</svg><div>${inner}</div></div>`;
// A label that rests on the name alone never sounds certain.
const titleOf = (a, v) => evidenceOf(a) === 'hint' ? {fits: 'Might fit', off: 'Might be off-topic'}[v] || LABEL[v] : LABEL[v];
const proof = a => { const k = evidenceOf(a), [l, t] = EVIDENCE[k]; return a.k === 'person' && !a.m ? '' : `<p class="proof" data-ev="${k}"><b>${l}</b> ${t}</p>`; };
const verdictHtml = (v, title, why, a) => `<div class="verdict" style="--c:${COLOR[v]}"><i></i><b>${title}</b><span>${esc(why)}</span></div>${a && v !== 'gone' ? proof(a) : ''}`;

// ---------- Saving: private to each person who opens the app ----------
const dirty = new Set(), lastSaved = {}; let saving = false, failing = false, saveTimer;
function touch(...keys) { for (const k of keys) dirty.add(k); clearTimeout(saveTimer); saveTimer = setTimeout(flush, 500); showSaved(); }
const touchAcc = id => { if (!demo) touch('a' + bucketOf(id)); };
function bodyOf(k) {
  if (k === 'me') return {taste, counts, sugs: sugs.slice(-120), demo, look, points, skip: ui.skip.slice(-300)};
  const n = +k.slice(1), rows = []; for (const [id, a] of acc) if (bucketOf(id) === n) rows.push(a);
  return {rows};
}
async function flush() {
  if (!store || saving || !dirty.size) return;
  stash(); if (!loaded) return;
  saving = true;
  const keys = [...dirty]; dirty.clear(); let failed = null;
  const work = async () => { while (keys.length) { const k = keys.pop(), body = JSON.parse(JSON.stringify(bodyOf(k))); try { await store.doc(k).set(body); lastSaved[k] = JSON.stringify(body); } catch (e) { dirty.add(k); failed = e; } } };
  await Promise.all([work(), work(), work()]);
  saving = false; failing = !!failed; stash();
  if (dirty.size) { clearTimeout(saveTimer); saveTimer = setTimeout(flush, failed ? 8000 : 400); }
}
// Keeps unsaved edits on this device, with what they started from, so closing the app offline loses nothing.
function stash() { const o = {}; for (const k of dirty) o[k] = {base: lastSaved[k] || 'null', mine: JSON.parse(JSON.stringify(bodyOf(k)))}; store?.stash?.(o); showSaved(!loaded); }
addEventListener('offline', () => showSaved()); addEventListener('online', () => { showSaved(); flush(); });
function showSaved(err) {
  $('saved').textContent = !store ? 'You are looking around without an account, so nothing is saved. Sign in to keep your work on every device.' : err || failing || !navigator.onLine ? 'You seem to be offline. Your changes are kept on this device and saved when you are back online.'
    : (demo ? 'You are looking at invented sample accounts. Your topic settings are saved; the sample is not.' : plural(acc.size, 'account') + ' saved privately to your account. Sign in on any device and carry on where you stopped.') + (dirty.size || saving ? ' Saving…' : '');
}
// Puts one saved document on screen.
function adopt(k, c) {
  if (k === 'me') { taste = c.taste || taste; counts = c.counts || {}; sugs = c.sugs || []; points = c.points || []; if (Array.isArray(c.skip)) ui.skip = c.skip; if (c.look) { look = {...look, ...c.look}; applyLook(); } if (c.demo === false && demo) { demo = false; for (const [id, a] of acc) if (demoRows.has(a)) acc.delete(id); } if (demo) delete taste.run; return; }
  const n = +k.slice(1), rows = c.rows || [];
  if (rows.length && demo) { demo = false; acc = new Map(); }
  if (demo) return;
  for (const id of [...acc.keys()]) if (bucketOf(id) === n) acc.delete(id);
  for (const a of rows) if (a && PLATFORMS[a.p] && typeof a.h === 'string') { applyDirectory(a); acc.set(idOf(a.p, a.h), a); }
}
function loadDocs(docs) {
  let changed = false; if (saving) return changed;
  for (const d of [...docs].sort((a, b) => (b.id === 'me') - (a.id === 'me'))) {
    const k = d.id, b = d.data(); if (!b || !/^(me|a\d+)$/.test(k)) continue;
    const s = JSON.stringify(b); if (lastSaved[k] === s) continue;
    changed = true;
    adopt(k, dirty.has(k) ? mergeDoc(JSON.parse(lastSaved[k] || 'null'), JSON.parse(JSON.stringify(bodyOf(k))), JSON.parse(s)) : JSON.parse(s)); lastSaved[k] = s;
  }
  return changed;
}

// ---------- Restore points: automatic copies, newest three ----------
const vault = i => store.doc('vault').collection('parts').doc(i), PART = 60000;
const packed = () => ({app: 'feed-cleanser', v: 10, taste, counts, sugs, accounts: demo ? [] : [...acc.values()]});
async function keepPoint(why) {
  if (demo || !store || !loaded) return false;
  const text = JSON.stringify(packed()), at = Date.now(), n = Math.ceil(text.length / PART), p = {id: 'p' + at, at, why, n: acc.size, parts: n};
  try {
    for (let i = 0; i < n; i++) await vault(p.id + '-' + i).set({s: text.slice(i * PART, (i + 1) * PART)});
    points = [p, ...points]; const old = points.splice(3); touch('me');
    for (const o of old) for (let i = 0; i < o.parts; i++) await vault(o.id + '-' + i).delete();
  } catch { return points.includes(p); }
  if (ui.view === 'profile') showPoints(); return true;
}
function applyBackup(b) {
  if (b?.app !== 'feed-cleanser' || !Array.isArray(b.accounts)) throw Error('bad');
  taste = {w: b.taste?.w || {}, custom: b.taste?.custom || [], rules: b.taste?.rules || {}, ...(b.taste?.profiles && {profiles: b.taste.profiles}), ...(b.taste?.past && {past: b.taste.past})}; counts = b.counts || {}; sugs = b.sugs || [];
  const rows = b.accounts.filter(a => PLATFORMS[a?.p] && cleanHandle(a.h, a.p)); if (rows.length) { demo = false; for (const a of rows) applyDirectory(a); acc = new Map(rows.map(a => [idOf(a.p, a.h), a])); }
  dials.order = null; touch('me', ...(demo ? [] : Array.from({length: BUCKETS}, (_, i) => 'a' + i)));
}
async function usePoint(id) {
  const p = points.find(x => x.id === id); if (!p) return; toast('Restoring…');
  try {
    let text = ''; for (let i = 0; i < p.parts; i++) { const d = await vault(p.id + '-' + i).get(); if (!d.exists) throw Error('gone'); text += d.data().s; }
    const b = JSON.parse(text); await keepPoint('Before a restore'); applyBackup(b); go('mix'); toast('Restored to ' + day(p.at));
  } catch { toast('That restore point could not be opened. Nothing was changed.'); }
}
function showPoints() {
  $('points').innerHTML = store && !demo ? `<b>Restore points</b><p class="mute sm">Saved for you before every import and once a week. The newest three are kept.</p><div class="list">${points.map(p => `<div class="item" style="grid-template-columns:minmax(0,1fr) auto"><div><b>${day(p.at)}, ${new Date(p.at).toLocaleTimeString(undefined, {hour: '2-digit', minute: '2-digit'})}</b><br><span class="mute sm">${esc(p.why)}, ${plural(p.n, 'account')}</span></div><button class="again" data-act="usepoint" data-k="${esc(p.id)}" title="Restore this one" aria-label="Restore ${day(p.at)}, ${esc(p.why)}"><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M136,80v43.47l36.12,21.67a8,8,0,0,1-8.24,13.72l-40-24A8,8,0,0,1,120,128V80a8,8,0,0,1,16,0Zm-8-48A95.44,95.44,0,0,0,60.08,60.15C52.81,67.51,46.35,74.59,40,82V64a8,8,0,0,0-16,0v40a8,8,0,0,0,8,8H72a8,8,0,0,0,0-16H49c7.15-8.42,14.27-16.35,22.39-24.57a80,80,0,1,1,1.66,114.75,8,8,0,1,0-11,11.64A96,96,0,1,0,128,32Z"/></svg></button></div>`).join('')}</div>` : ''; $('pointBtn').hidden = !store || demo;
}

// ---------- Toast and undo ----------
let toastT;
function toast(text, back) {
  undo = back || null; $('toast').innerHTML = `<span>${esc(text)}</span>${back ? '<button data-act="undo">Undo</button>' : ''}`; $('toast').hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 7000);
}
// Every change here is a note inside this app. Nothing is sent to a platform.
function change(ids, edit, text) {
  const was = ids.map(id => [id, acc.get(id)]).filter(x => x[1]).map(([id, a]) => [id, {d: a.d, ok: a.ok, pr: a.pr, at2: a.at2}]);
  for (const [id] of was) { edit(acc.get(id)); touchAcc(id); }
  toast(text, () => { for (const [id, x] of was) { const a = acc.get(id); if (a) { for (const k in x) x[k] === undefined ? delete a[k] : a[k] = x[k]; touchAcc(id); } } });
  render();
}
const decide = (ids, d, text) => change(ids, a => { a.d = d; if (d === 'done') a.at2 = Date.now(); }, text);
// Protection beats every suggestion, and takes the account off the queue.
function protect(id, on) {
  const a = acc.get(id); if (!a) return;
  change([id], a => { if (on) { a.pr = 1; if (a.d === 'queue') a.d = ''; } else delete a.pr; }, on ? `${nameOf(a)} is protected` : `${nameOf(a)} is no longer protected, and goes back to normal review`);
}

// ---------- Name and appearance ----------
// First name from the person's own account, unless they typed one here.
const firstName = () => look.name || (me.name || '').trim().split(/\s+/)[0] || '';
function greet(hr = new Date().getHours()) {
  const n = firstName(); $('hello').textContent = (hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening') + (n ? ', ' + n : '');
  $('profBtn').innerHTML = n ? esc(n.slice(0, 1).toUpperCase()) : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8.500" r="4"/><path d="M4.500 20c1-8 14-8 15 0"/></svg>';
}
function applyLook() {
  const r = document.documentElement;
  look.theme === 'auto' ? delete r.dataset.look : r.dataset.look = look.theme; showDark();
  try { localStorage.setItem('fc-look', JSON.stringify({theme: look.theme})); } catch {}
}
const night = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (look.theme !== 'auto' ? look.theme : document.documentElement.dataset.theme || (night.matches ? 'dark' : 'light')) === 'dark';
function showDark() { const d = isDark(); document.documentElement.toggleAttribute('data-dark', d); $('themeBtn').setAttribute('aria-label', d ? 'Switch to light mode' : 'Switch to dark mode'); }
night.addEventListener('change', showDark);
new MutationObserver(showDark).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
function switchTheme() {
  const set = () => { look.theme = isDark() ? 'light' : 'dark'; applyLook(); }; touch('me');
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return set();
  const b = $('themeBtn').getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(set).ready.then(() => document.documentElement.animate({clipPath: [`circle(22px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`]}, {duration: 750, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'both', pseudoElement: '::view-transition-new(root)'})).catch(() => {});
}
function lookSheet() {
  sheet(`<form class="stack" id="lookForm" style="gap:18px"><h2 id="dlgT">Your name</h2><div><label for="myName">What should we call you?</label><input id="myName" maxlength="30" autocomplete="given-name" value="${esc(firstName())}"></div>
  ${look.theme === 'auto' ? '' : '<button type="button" class="link" data-act="autotheme">Match light and dark to my device</button>'}<button class="btn primary">Done</button></form>`);
}

// ---------- Mix ----------
const pickHtml = (items, on, act) => items.map(([k, l]) => `<button data-act="${act}" data-k="${esc(k)}" aria-pressed="${k === on}">${esc(l)}</button>`).join('');
const VIEWS = ['mix', 'clean', 'import', 'follow', 'insights', 'profile', 'topics'];
const platItems = all => [...(all ? [['all', 'All']] : []), ...Object.entries(PLATFORMS).filter(x => x[0] !== 'yt').map(([k, p]) => [k, p.name])];
function renderMix() {
  const list = following(), n = T(list), hr = new Date().getHours();
  greet(hr);
  $('platPick').innerHTML = pickHtml(platItems(true), ui.plat, 'plat');
  $('headline').textContent = n.enough ? `${n.score}% of the accounts you follow${where()} fit you` : n.pool ? `${fmt(n.read)} of ${fmt(n.pool)} accounts read` : n.total ? 'These all look like people you know' : 'Let’s tidy your feed';
  $('subline').textContent = demo ? 'These are invented sample accounts. Try anything.' : ''; $('subline').hidden = !demo;
  const mine = list.filter(a => a.pr || a.d === 'keep' || a.d === 'queue' || a.d === 'done').length;
  const need = mine + pendingList().length; // Accounts that fit need no decision, so they are not counted here.
  $('progress').textContent = need ? `${fmt(mine)} of ${fmt(need)} reviewed${where()}` : 'Review progress'; $('sortedBar').innerHTML = `<i style="width:${need ? mine * 100 / need : 0}%"></i>`;
  const x = nextUp(list, n), btn = ([l, act, k], c) => `<button class="btn ${c}" data-act="${act}"${k ? ` data-k="${k}"` : ''}>${l}</button>`;
  $('nextT').textContent = x.t; $('nextS').textContent = x.s; $('nextB').innerHTML = x.b.map((b, i) => btn(b, i ? '' : 'primary')).join('');
  $('mini').innerHTML = Object.entries(PLATFORMS).filter(x => x[0] !== 'yt').map(([k, p]) => { const fol = readingOf(counts[k], 'fol'), fans = readingOf(counts[k], 'fans'), l = following(k).length; return `<button class="box" data-act="counts" data-k="${k}"><span class="ico" style="--c:${PC[k]}"><i class="ph-fill ph-${PLOGO[k]}-logo" aria-hidden="true"></i></span><span aria-label="${p.name}">${fol || fans ? `<span><b>${fol ? fmt(fol.n) : '?'}</b> <span class="mute sm" style="display:inline">following</span></span><span class="sm mute">${fans ? fmt(fans.n) + ' followers' : 'Followers not set'}</span>` : `<b>${p.name}</b><span class="sm mute">${l ? `${fmt(l)} in your list` : 'Not added yet'}</span>`}</span></button>`; }).join('');
  steps();
}
// The one most useful thing to do now, for the platform on screen.
function nextUp(l, n) {
  const g = groups(), off = n.off - n.queueOff, name = ui.plat === 'all' ? '' : PLATFORMS[ui.plat].name + ' ', bring = ['Import your lists', 'goimport'];
  if (!l.length) return {t: `Bring in your ${name}following list`, s: 'It is read on this device, and you decide what happens next.', b: [bring]};
  if (runOpen()) { const {seen, total} = runCount(); return {t: taste.run.left != null ? `Focus paused with ${clock(taste.run.left)} left` : `Quick Clean, ${seen} of ${total} done`, s: 'Carry on where you stopped.', b: [['Carry on', 'resume'], ['Start fresh', 'endrun']]}; }
  if (!demo && n.pool && !n.enough) return {t: `${plural(n.unread, 'account')} to read`, s: sample ? 'The AI service, Groq, gets their usernames and display names to work out what they post.' : 'Sign in to have them read, or set topics by hand.', b: sample ? [['Read them', 'read']] : [['See them', 'see', 'unread']]};
  if (off > 0) return {t: `${plural(off, 'off-topic account')} to review`, s: 'Go through up to ten at a time. Nothing changes on the platform.', b: [['Start Quick Clean', 'quick'], demo ? bring : ['Focus for 5 minutes', 'focus']]};
  if (g.queue.length) return {t: `${plural(g.queue.length, 'account')} in your queue`, s: 'Open each profile, unfollow there, then mark it here.', b: [['Open your queue', 'openqueue']]};
  if (!demo && n.unread) return {t: `${plural(n.unread, 'account')} to read`, s: 'Then they join your score.', b: sample ? [['Read them', 'read']] : [['See them', 'see', 'unread']]};
  const eye = g.decide.filter(a => J(a).v === 'unsure').length; if (eye) return {t: `${plural(eye, 'account')} to check yourself`, s: 'There isn’t enough to go on, or they mix topics.', b: [['Start Quick Clean', 'quick']]};
  return {t: 'All reviewed', s: g.done.length ? 'Import your list again to confirm what you unfollowed.' : 'Nothing needs your attention.', b: [['Find accounts to follow', 'godiscover'], ['Import again', 'goimport']]};
}
function renderInsights() {
  const list = following(), n = T(list); $('platPick2').innerHTML = pickHtml(platItems(true), ui.plat, 'plat');
  const share = k => k === 'fits' ? n.fits : n[k];
  const row = (k, ic, label) => `<button class="line" data-act="see" data-k="${k}">${ico(ic, COLOR[k])}<span><span class="mute sm">${label}</span><br><b>${fmt(share(k))}</b> <span class="mute sm">of ${fmt(n.total)}</span><span class="meter" style="display:block;--c:${COLOR[k]}"><i style="width:${n.total ? share(k) * 100 / n.total : 0}%"></i></span></span></button>`;
  $('summary').innerHTML = ring(n.enough ? n.score : 0, n.enough ? `<b>${n.score}%</b><span>fits you</span>` : '<b>?</b><span>no score yet</span>') + `<div>${row('fits', 'fits', 'Fits')}${row('off', 'off', 'Off-topic')}${row('unsure', 'unsure', 'Needs review')}</div>`;
  $('whyBody').innerHTML = scoreHtml(n);
  $('goal').hidden = !n.goal;
  $('goal').innerHTML = `<div class="stack" style="gap:8px"><h3>Could reach ${n.after}%</h3><p class="mute">Only if ${n.off === 1 ? 'the 1 off-topic account leaves' : `all ${n.off} off-topic accounts leave`}. This is a projection. You’re at ${n.score}% now.</p><div class="meter" role="img" aria-label="${n.score}% now, ${n.after}% projected"><i style="width:${n.after ? n.score * 100 / n.after : 0}%"></i></div></div><svg viewBox="0 0 84 84" aria-hidden="true"><path d="M18 18H8c0 16 6 24 18 25M66 18h10c0 16-6 24-18 25" stroke="#e58a00" stroke-width="6" fill="none"/><path d="M20 10h44v18c0 18-9 27-22 27S20 46 20 28z" fill="#ffc02e"/><path d="M48 10h16v18c0 18-9 27-22 27 8-6 11-18 6-45z" fill="#ff9d0a"/><path d="M37 54h10v10H37z" fill="#e58a00"/><rect x="25" y="63" width="34" height="13" rx="4" fill="#7a4a1c"/><circle cx="38" cy="29" r="8" fill="#fff1c4"/></svg>`;
  foam(list.filter(a => a.d !== 'done')); plats(); people(list);
  $('keys').innerHTML = ['fits', 'kept', 'off', 'unsure', 'neutral', 'person', 'unread'].filter(k => n[k]).map(k => `<button data-act="see" data-k="${k}"><i style="background:${COLOR[k]}"></i><span>${LABEL[k]}</span><b>${fmt(n[k])}</b></button>`).join('');
}
// Shows the sum behind the score. The groups never overlap, so they add up to every account.
function scoreHtml(n) {
  const line = (k, l = LABEL[k]) => `<div class="calc"><i style="background:${COLOR[k]}"></i><span>${l}</span><b>${fmt(n[k])}</b></div>`, sum = (l, v) => `<div class="calc sum1"><i></i><span>${l}</span><b>${fmt(v)}</b></div>`;
  return `<p>The score describes the accounts you follow${where()}, not what the platform chooses to show you.</p>
  <div><b>Counted in the score</b>${line('fits')}${line('kept')}${line('off')}${line('unsure')}${line('neutral')}${line('unread')}${sum('Eligible', n.pool)}</div>
  <div><b>Left out</b>${line('person', 'Personal accounts')}${line('gone', 'Marked as unfollowed')}${sum('All accounts', n.all)}</div>
  <p>${n.enough ? `<b>${fmt(n.fits)} fit + ${fmt(n.kept)} kept = ${fmt(n.fits + n.kept)} of ${fmt(n.read)}</b> classified accounts, which is ${n.score}%.` : n.pool ? `${fmt(n.read)} of ${fmt(n.pool)} eligible accounts are classified. The score appears at 60%.` : 'There are no eligible accounts to score yet.'}</p>${n.hints ? `<p class="mute sm">${plural(n.hints, 'of these accounts rests', 'of these accounts rest')} on a name hint only, so treat the score as a rough guide.</p>` : ''}`;
}
const whoTodo = l => l.filter(a => a.c && a.k !== 'person' && a.g == null && a.d !== 'done');
function people(list) {
  const pub = list.filter(a => a.d !== 'done' && a.c && a.k !== 'person'), done = pub.filter(a => a.g != null), todo = demo ? 0 : pub.length - done.length, all = done.length || 1;
  let names; try { names = new Intl.DisplayNames(undefined, {type: 'region'}); } catch {}
  const nm = k => { try { return names?.of(k) || k; } catch { return k; } };
  const bars = rows => rows.filter(x => x[1]).map(([l, v, c]) => `<div class="pbar"><span>${esc(l)}</span><span class="meter" style="--c:${c || 'var(--vio)'}"><i style="width:${v * 100 / all}%"></i></span><b>${Math.round(v * 100 / all)}%</b></div>`).join('');
  const g = [['f', 'Women', '#e0348a'], ['m', 'Men', COLOR.person], ['o', 'Brands, media, groups', COLOR.kept], ['', 'Not sure', COLOR.neutral]].map(([k, l, c]) => [l, done.filter(a => (a.g || '') === k).length, c]);
  const r = {}; for (const a of done) { const k = a.r || ''; r[k] = (r[k] || 0) + 1; }
  const rs = Object.entries(r).filter(([k]) => k).sort((a, b) => b[1] - a[1]), where = rs.slice(0, 6).map(([k, v]) => [nm(k), v]), other = rs.slice(6).reduce((s, x) => s + x[1], 0);
  if (other) where.push(['Other countries', other, COLOR.neutral]); if (r['']) where.push(['Not sure', r[''], COLOR.neutral]);
  const empty = `<p class="mute">${pub.length ? 'Not worked out yet.' : 'Import and read your accounts first.'}</p>`;
  $('pSex').innerHTML = done.length ? bars(g) : empty; $('pWhere').innerHTML = done.length ? bars(where) : empty;
  $('peopleAct').innerHTML = todo ? (sample ? `<button class="btn" data-act="readwho">Work out ${plural(todo, 'account')}</button>` : `<p class="mute sm">${plural(todo, 'account')} not worked out yet. Sign in to fill these in.</p>`) : '';
}
function steps() {
  const l = following(), n = T(l), g = groups(), set = Object.keys(taste.w).length, off = n.off - n.queueOff, handled = g.queue.length + g.done.length + g.kept.length, did = sugs.filter(s => s.s === 'yes').length;
  const rows = [
    ['#import', 'up', '#3f82ff', 'Import your lists', demo ? 'Add your real accounts' : `${plural(l.length, 'account')} added${where()}`, demo ? 0 : 100],
    [demo ? '#import' : 'read', 'read', '#7c5cff', 'Read your accounts', demo ? 'After you import' : n.unread ? `${fmt(n.unread)} still to read` : 'All read', demo ? 0 : n.pool ? n.read * 100 / n.pool : 100],
    ['#topics', 'dial', '#ffab1a', 'Choose your topics', set ? `${plural(set, 'topic')} set to more or less` : 'Tell it what you like', set ? 100 : 0],
    ['#clean', 'unsure', '#f0468a', 'Review off-topic accounts', off ? `${off} waiting for you` : 'Nothing waiting', off ? handled * 100 / (handled + off) : 100],
    ['queue', 'off', '#ff5b5b', 'Unfollow on each app', g.queue.length ? `${g.queue.length} in your queue` : g.done.length ? `${g.done.length} marked as unfollowed` : 'Your queue is empty', g.queue.length + g.done.length ? g.done.length * 100 / (g.queue.length + g.done.length) : 0],
    ['#follow', 'add', '#22b35e', 'Discover new accounts', did ? `${plural(did, 'new account')} followed` : 'Find accounts you’ll like', null]];
  $('steps').innerHTML = rows.map(([to, ic, c, t, d, p]) => { const end = p == null ? '<span style="font-size:22px;color:var(--violink);padding-right:16px" aria-hidden="true">›</span>' : p >= 100 ? ring(100, `<svg viewBox="0 0 24 24" style="inset:26%;width:48%;height:48%" fill="none" stroke="#22b35e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Done"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`, '#22b35e', 7) : ring(p, `<b>${Math.floor(p)}%</b>`, c, 7); const inner = `${ico(ic, c)}<div><b>${t}</b><span>${d}</span></div>${end}`; return to[0] === '#' ? `<a class="step" href="${to}">${inner}</a>` : `<button class="step" data-act="${to === 'read' ? 'read' : 'openqueue'}">${inner}</button>`; }).join('');
}
function groupOf(a) { return a.k === 'person' ? 'People' : !a.c ? 'Not read yet' : a.c < 2 || !a.t?.length ? 'Unclear' : a.t[0]; }
// The n closest points of a honeycomb, from whichever centre packs them tightest.
function honeycomb(n) {
  let best; const R = Math.ceil(Math.sqrt(n)) + 2;
  for (const [ox, oy] of [[0, 0], [.5, 0], [.5, .2887]]) {
    const pts = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) pts.push([i + (j & 1 ? .5 : 0) - ox, j * .866 - oy]);
    pts.sort((a, b) => Math.hypot(...a) - Math.hypot(...b) || a[1] - b[1]); const p = pts.slice(0, n); p.far = Math.hypot(...p[n - 1]); if (!best || p.far < best.far - 1e-6) best = p;
  }
  const far = best.far; best.sort((a, b) => a[1] - b[1] || a[0] - b[0]); best.far = far; return best;
}
let foamKey = '';
function foam(list) {
  const svg = $('foam'); if (!window.d3?.pack) return;
  const groups = new Map(); for (const a of list) { const g = groupOf(a); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(a); }
  const unit = Math.max(1, Math.ceil(list.length / 420));
  // Past a dozen topics the small ones share a bubble, so labels stay readable.
  let gs = [...groups].sort((a, b) => b[1].length - a[1].length); const max = innerWidth < 640 ? 8 : 13;
  if (gs.length > max) gs = [...gs.slice(0, max - 1), ['Everything else', gs.slice(max - 1).flatMap(g => g[1])]];
  const order = ['fits', 'kept', 'neutral', 'person', 'unread', 'unsure', 'off'];
  const kids = gs.map(([name, as]) => { as = as.slice().sort((a, b) => order.indexOf(J(a).v) - order.indexOf(J(b).v)); return {name, n: as.length, dots: as.filter((_, i) => i % unit === 0)}; });
  const key = kids.map(k => k.name + k.n + k.dots.map(a => a.p + a.h).sort().join()).join('|') + innerWidth;
  if (key === foamKey) { for (const c of svg.querySelectorAll('.d')) { const a = acc.get(c.dataset.id); if (a) c.setAttribute('fill', COLOR[J(a).v]); } }
  else {
    foamKey = key; const W = innerWidth < 640 ? 400 : 620;
    if (!list.length) svg.innerHTML = [[200, 210, 120], [345, 120, 54], [330, 300, 34], [80, 90, 30]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--soft)"/>`).join(''), svg.setAttribute('viewBox', '0 0 420 360');
    else {
      const root = d3.pack().size([W - 6, W - 6]).padding(W < 500 ? 22 : 16)(d3.hierarchy({children: kids}).sum(d => d.dots ? d.dots.length + 2.5 : 0));
      let bubbles = '', dots = '', labels = '', y0 = W, y1 = 0;
      for (const g of root.children || []) {
        const x = g.x + 3, y = g.y + 3, r = g.r + 5; y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r + 12);
        const arc = (r2, a0, a1) => `M${x + r2 * Math.cos(a0)} ${y + r2 * Math.sin(a0)}A${r2} ${r2} 0 0 1 ${x + r2 * Math.cos(a1)} ${y + r2 * Math.sin(a1)}`;
        bubbles += `<g class="g" data-act="topic" data-k="${esc(g.data.name)}"><circle cx="${x}" cy="${y}" r="${r}" /><path class="hi" d="${arc(r - 5, 3.5, 4.3)}" stroke-width="4" stroke-linecap="round" fill="none"/><title>${esc(g.data.name)}: ${g.data.n}</title></g>`;
        const at = honeycomb(g.data.dots.length), step = Math.min(38, (r - 9) / (at.far + .5));
        for (const [i, a] of g.data.dots.entries()) { const j = J(a); dots += `<circle class="d" data-act="open" data-id="${esc(idOf(a.p, a.h))}" cx="${(x + at[i][0] * step).toFixed(1)}" cy="${(y - 3 + at[i][1] * step).toFixed(1)}" r="${(step * .46).toFixed(1)}" fill="${COLOR[j.v]}"><title>${esc(nameOf(a))}. ${esc(LABEL[j.v])}</title></circle>`; }
        const tx = g.data.name, w = tx.length * (W < 500 ? 6.9 : 7.4) + 18;
        if (r > (W < 500 ? 25 : 27)) { const cx = Math.max(w / 2, Math.min(W - w / 2, x)); labels += `<g pointer-events="none"><rect x="${cx - w / 2}" y="${y + r - 11}" width="${w}" height="24" rx="12"/><text x="${cx}" y="${y + r + 6}">${esc(tx)}</text></g>`; }
      }
      svg.setAttribute('viewBox', `0 ${Math.max(0, y0 - 4)} ${W} ${Math.min(W + 14, y1 + 6) - Math.max(0, y0 - 4)}`); svg.innerHTML = bubbles + dots + labels;
    }
  }
  const n = T(list);
  svg.setAttribute('aria-label', `Bubble chart of ${n.total} accounts by topic: ${n.fits} fit, ${n.kept} kept, ${n.off} off-topic, ${n.unsure} need review.`);
  $('foamNote').textContent = !list.length ? '' : (unit > 1 ? `Each dot stands for about ${unit} accounts.` : 'Each dot is one account. Tap one to see why.');
}
function dials(list) {
  const n = {}; for (const a of list) if (a.d !== 'done') for (const t of a.t || []) n[t] = (n[t] || 0) + 1;
  const top = Math.max(1, ...Object.values(n)), focus = document.activeElement?.closest?.('.dial')?.dataset;
  // Keep the order steady while someone is turning dials.
  const names = topicsAll(); if (!dials.order || dials.size !== list.length + ':' + names.length + 'all') { dials.size = list.length + ':' + names.length + 'all'; dials.order = names.sort((a, b) => Math.abs(taste.w[b] || 0) - Math.abs(taste.w[a] || 0) || (taste.w[b] || 0) - (taste.w[a] || 0) || (n[b] || 0) - (n[a] || 0)); }
  const fw = document.activeElement?.dataset?.w;
  const few = dials.order.filter((t, i) => i < 15 || taste.w[t]); $('allTopics').textContent = ui.all ? 'Show fewer topics' : `Show all ${names.length} topics`;
  $('dials').innerHTML = (ui.all ? dials.order : few).map(t => { const w = taste.w[t] || 0; return `<div class="box dial ${w > 0 ? 'up' : w < 0 ? 'down' : ''}" data-t="${esc(t)}">${art(t)}<span class="n">${esc(t)}</span><span><small>${n[t] ? plural(n[t], 'account') : 'None yet'}</small><span class="meter" style="display:block"><i style="width:${n[t] ? n[t] * 100 / top : 0}%"></i></span></span><span class="seg" role="group" aria-label="${esc(t)}">${[[-1, 'Less'], [0, 'Fine'], [1, 'More']].map(([v, l]) => `<button data-act="dial" data-w="${v}" aria-pressed="${w === v}">${l}</button>`).join('')}</span></div>`; }).join('');
  if (focus && fw != null) $('dials').querySelector(`[data-t="${CSS.escape(focus.t)}"] [data-w="${fw}"]`)?.focus();
}
const PC = {ig: '#e0348a', tt: '#0f9f9a', x: 'var(--ink)', th: 'var(--ink)'};
function plats() {
  $('plats').innerHTML = Object.entries(PLATFORMS).filter(x => x[0] !== 'yt').map(([k, p]) => {
    const all = following(k), l = all.filter(a => a.d !== 'done'), n = T(l), back = l.filter(a => a.b).length, t = {}, seenAt = r => r ? `<span class="mute xs">${esc(r.src)}, ${day(r.at)}</span>` : '';
    const fol = readingOf(counts[k], 'fol'), fans = readingOf(counts[k], 'fans'), hist = observed(counts[k], 'fans'), was = hist.at(-2)?.fans, gap = fans && was != null ? fans.n - was : 0, diff = gap ? ` (${gap > 0 ? '+' : ''}${fmt(gap)})` : '';
    for (const a of l) if (a.t?.[0]) t[a.t[0]] = (t[a.t[0]] || 0) + 1;
    const top = Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 7), m = top[0]?.[1] || 1;
    return `<button class="box plat" data-act="counts" data-k="${k}"><span class="row" style="flex-wrap:nowrap"><span class="ico" style="--c:${PC[k]}"><i class="ph-fill ph-${{ig: 'instagram', tt: 'tiktok', x: 'x', th: 'threads'}[k]}-logo" aria-hidden="true"></i></span><b>${p.name}</b></span>
    <span class="read">${fol ? `<span><b class="n">${fmt(fol.n)}</b> following</span>${seenAt(fol)}` : '<span>Following not set</span>'}</span><span class="read">${fans ? `<span><b>${fmt(fans.n)}</b> followers${diff}</span>${seenAt(fans)}` : '<span>Followers not set</span>'}</span>
    <span class="bars" role="img" aria-label="Top topics: ${esc(top.map(x => x.join(' ')).join(', ') || 'none yet')}">${top.map(([x, v]) => `<i title="${esc(x)}: ${v}" style="height:${v * 100 / m}%;--c:${taste.w[x] > 0 ? COLOR.fits : taste.w[x] < 0 ? COLOR.off : COLOR.neutral}"></i>`).join('')}</span>
    <span class="mute sm">${all.length ? `${fmt(all.length)} in your list: ${n.off} off-topic, ${back} follow${back === 1 ? 's' : ''} you` : 'No list yet'}</span></button>`;
  }).join('');
}

// ---------- Clean ----------
const rank = {off: 0, unsure: 1, neutral: 2, unread: 3, fits: 4, person: 5, kept: 6, gone: 7};
// Everything on the Clean page comes from these, after the platform filter: headings, tabs, counts, search, queue and bulk actions.
const groups = (p = ui.plat) => {
  const l = following(p);
  return {decide: l.filter(a => !a.pr && !['keep', 'queue', 'done'].includes(a.d)), queue: l.filter(a => a.d === 'queue'), done: [...acc.values()].filter(a => a.d === 'done' && a.p !== 'yt' && (p === 'all' || a.p === p)), kept: l.filter(a => a.pr || a.d === 'keep')};
};
const matching = g => g.decide.filter(a => (!ui.topic || groupOf(a) === ui.topic || a.t?.includes(ui.topic)) && (!ui.q || (a.h + ' ' + (a.n || '') + ' ' + (a.t || []).join(' ')).toLowerCase().includes(ui.q)));
function deck(l) {
  const later = id => ui.skip.indexOf(id), rows = l.map(a => [a, J(a).v]).filter(([, v]) => ui.filter === 'all' || v === ui.filter);
  return rows.sort((x, y) => later(idOf(x[0].p, x[0].h)) - later(idOf(y[0].p, y[0].h)) || rank[x[1]] - rank[y[1]] || (y[0].c || 0) - (x[0].c || 0)).map(x => x[0]);
}
const HEAD = {all: n => plural(n, 'account') + ' to review', off: n => plural(n, 'off-topic account'), unsure: n => n + (n === 1 ? ' account needs review' : ' accounts need review'), neutral: n => plural(n, 'neutral account'), unread: n => plural(n, 'account') + ' not read yet', fits: n => n + (n === 1 ? ' account fits' : ' accounts fit'), person: n => plural(n, 'personal account')};
const platPills = () => `<div class="pick track" id="cleanPlat" role="group" aria-label="Platform">${pickHtml(platItems(true), ui.plat, 'plat')}</div>`;
// The card is the same in the list and in a session.
function cardHtml(a, run) {
  const j = J(a), id = idOf(a.p, a.h);
  return `<article class="box swipe" id="card" data-id="${esc(id)}"><div class="who">${av(a)}<div><h2>${esc(nameOf(a))}</h2><p class="mute">@${esc(a.h)} on ${PLATFORMS[a.p].name}${a.b ? '. Follows you' : ''}</p></div></div>
      ${a.y ? `<p>${esc(a.y)}</p>` : ''}${a.t?.length ? `<div class="tags">${tagHtml(a)}</div>` : ''}${verdictHtml(j.v, titleOf(a, j.v), j.why, a)}
      <div class="acts"><button class="btn bad" data-act="drop">Queue unfollow</button><button class="btn good" data-act="keep">Keep</button></div>
      <div class="acts3"><button class="btn small" data-act="skip">Skip</button><button class="btn small" data-act="protect">Protect</button><button class="btn small" data-act="open" data-id="${esc(id)}">Correct topic</button></div>
      <div style="text-align:center">${openLink(a, 'Open profile', 'link')}</div></article>`;
}
function renderClean() {
  const g = groups(); if (ui.step === 'run' && !taste.run) ui.step = 'decide'; document.body.toggleAttribute('data-run', ui.view === 'clean' && ui.step === 'run');
  if (ui.step === 'run') return renderRun();
  $('cleanPick').innerHTML = pickHtml([['decide', `Sort (${g.decide.length})`], ['queue', `Queue (${g.queue.length})`], ['kept', `Kept (${g.kept.length})`]], ui.step, 'step');
  if (ui.step === 'decide') {
    const need = pendingList().length, m = matching(g), n = T(m), l = deck(m), a = l[0], all = m.filter(bulk), hints = n.off - all.length;
    $('cleanHead').textContent = HEAD[ui.filter](l.length) + where();
    const f = [['off', `${LABEL.off} (${n.off})`], ...['unsure', 'neutral', 'unread', 'fits', 'person'].filter(k => n[k] || k === ui.filter).map(k => [k, `${LABEL[k]} (${n[k]})`]), ['all', `All (${m.length})`]];
    $('cleanTools').innerHTML = `${platPills()}<div class="pick" role="group" aria-label="Show">${pickHtml(f, ui.filter, 'filter')}</div>${ui.topic ? `<div><button class="btn small" data-act="cleartopic">Only ${esc(ui.topic)}. Show all topics</button></div>` : ''}`; $('cleanGrid').className = ui.sel ? 'stack' : 'two'; const b = $('cleanTools').querySelector('.pick:not(.track) [aria-pressed=true]'); if (b) b.parentNode.scrollLeft = b.offsetLeft - b.parentNode.offsetLeft - 60;
    if (ui.sel) $('cleanTop').innerHTML = `<div class="box stack" id="selbar"><div class="spread"><b id="selN" role="status"></b><button class="link" data-act="selall">${l.length && l.every(x => ui.sel.has(idOf(x.p, x.h))) ? 'Clear all' : `Select all ${l.length}`}</button></div><div class="row"><button class="btn small bad" data-act="selgo" data-k="queue">Queue</button><button class="btn small good" data-act="selgo" data-k="keep">Keep</button><button class="btn small" data-act="selgo" data-k="protect">Protect</button></div></div>`;
    else if (!a) $('cleanTop').innerHTML = `<div class="box stack" style="padding:24px"><h2>${ui.filter === 'off' ? 'No off-topic accounts here' : 'Nothing in this group'}</h2><p>${ui.filter === 'off' && n.unsure ? `${HEAD.unsure(n.unsure)}${where()}.` : 'Pick another group or platform to keep going.'}</p><div class="row">${ui.filter === 'off' && n.unsure ? '<button class="btn" data-act="filter" data-k="unsure">See what needs review</button>' : ''}${g.queue.length ? `<button class="btn primary" data-act="step" data-k="queue">Open your queue (${g.queue.length})</button>` : ''}</div></div>`;
    else {
      $('cleanTop').innerHTML = `<div class="stack">${cardHtml(a)}
      <div class="row" id="modes">${runOpen() ? `<button class="btn small primary" data-act="resume">Carry on ${taste.run.left != null ? 'Focus, ' + clock(taste.run.left) + ' left' : 'Quick Clean'}</button>` : `<button class="btn small" data-act="quick" ${need ? '' : 'disabled'}>Quick Clean</button><button class="btn small" data-act="focus" ${need ? '' : 'disabled'}>Focus, 5 min</button>`}</div>
      <p class="mute sm" style="text-align:center;justify-self:center">Swipe left to queue unfollow, or right to keep.<span class="keysOnly"> Or press ←, → and S to skip.</span> Nothing changes on ${PLATFORMS[a.p].name} until you unfollow there.</p>
      ${ui.filter === 'off' && all.length > 1 ? `<button class="btn primary" data-act="alloff">Queue all ${all.length} off-topic${where()}</button>` : ''}${ui.filter === 'off' && hints ? `<p class="mute sm">${hints === 1 ? '1 account rests' : hints + ' accounts rest'} on a name hint only, so review ${hints === 1 ? 'it' : 'those'} one by one.</p>` : ''}</div>`;
      swipe();
    }
    if (!$('q')) $('cleanList').innerHTML = `<div class="spread"><h2 id="upnext"></h2><button class="btn small" data-act="select" id="selBtn"></button><div style="flex:1 1 100%"><label for="q" hidden>Search accounts</label><input id="q" type="search" placeholder="Search name, username or topic" aria-label="Search accounts" value="${esc(ui.q)}"></div></div><div class="box list" id="rows"></div><div id="more"></div>`;
    $('upnext').textContent = ui.sel ? 'Tick accounts' : 'Up next'; $('selBtn').textContent = ui.sel ? 'Stop selecting' : 'Select several'; $('selBtn').setAttribute('aria-pressed', !!ui.sel); const rest = ui.sel ? l : l.slice(1); $('rows').innerHTML = rest.slice(0, ui.shown).map(x => ui.sel ? rowHtml(x, `<label class="tick"><input type="checkbox" data-sel ${ui.sel.has(idOf(x.p, x.h)) ? 'checked' : ''} aria-label="Select ${esc(nameOf(x))}"></label>`) : rowHtml(x, `<button class="btn small bad" data-act="dropone" aria-label="Queue unfollow for ${esc(nameOf(x))}">Queue</button>`)).join('') || `<p class="mute">${ui.q && !a ? 'No account matches that search.' : 'No more in this group.'}</p>`;
    if (ui.sel) selBar();
    $('more').innerHTML = rest.length > ui.shown ? `<button class="btn" data-act="more">Show ${Math.min(60, rest.length - ui.shown)} more</button>` : '';
  } else if (ui.step === 'queue') {
    $('cleanTools').innerHTML = platPills(); $('cleanGrid').className = 'stack';
    const later = a => ui.qskip.indexOf(idOf(a.p, a.h)), q = g.queue.slice().sort((a, b) => later(a) - later(b)), a = q[0], id = a && idOf(a.p, a.h), all = q.length + g.done.length, ok = g.done.filter(a => a.ok).length;
    $('cleanHead').textContent = q.length ? `${plural(q.length, 'account')} to unfollow${where()}` : 'Unfollow queue' + where();
    const open = a && (demo ? '<button class="btn primary" data-act="opened">Open next</button>' : `<a class="btn primary" data-act="opened" target="_blank" rel="noopener noreferrer" href="${esc(PLATFORMS[a.p].url(encodeURIComponent(a.h)))}">Open next</a>`);
    $('cleanTop').innerHTML = `<div class="box stack"><p>Feed Cleanser cannot unfollow for you. Open a profile, unfollow there, then mark it here.</p>${all ? `<div class="meter" role="img" aria-label="${g.done.length} of ${all} marked as unfollowed"><i style="width:${g.done.length * 100 / all}%"></i></div><p class="mute">${g.done.length} of ${all} marked as unfollowed. ${ok ? ok + ' confirmed by your latest import.' : 'Your next full import confirms them.'}</p>` : ''}</div>
    ${a ? `<div class="box stack" id="next" data-id="${esc(id)}" style="margin-top:14px"><div class="who">${av(a)}<div><h2>${esc(nameOf(a))}</h2><p class="mute">@${esc(a.h)} on ${PLATFORMS[a.p].name}</p></div></div>${ui.opened === id ? `<p><b>Did you unfollow this account on ${PLATFORMS[a.p].name}?</b>${demo ? ' This one is invented, so no profile opened.' : ''}</p><div class="row"><button class="btn good" data-act="done">Yes, mark as unfollowed</button><button class="btn" data-act="qskip">Not now</button></div>` : `<div class="row">${open}<button class="btn" data-act="qskip">Skip</button><button class="btn ghost" data-act="back">Take off queue</button></div>`}</div>` : ''}`;
    $('cleanList').innerHTML = (q.length ? `<div class="spread"><h2>Your queue</h2><span class="row"><button class="btn small" data-act="csv">Download as a file</button><button class="btn small" data-act="copy">Copy usernames</button></span></div><div class="box list">${q.map(a => rowHtml(a, `<span class="row">${openLink(a)}<button class="btn small good" data-act="done">Mark as unfollowed</button><button class="btn small" data-act="back">Take off</button></span>`, 1)).join('')}</div>` : `<div class="box empty"><h2>Your queue is empty</h2><p>Accounts you choose to unfollow collect here.</p><button class="btn primary" data-act="step" data-k="decide">Review accounts</button></div>`)
      + (g.done.length ? `<h3 style="margin-top:20px">Marked as unfollowed</h3><p class="mute sm">Undo puts an account back in this queue. It does not follow anyone again on the platform.</p><div class="box list">${g.done.slice(0, 200).map(a => rowHtml(a, `<span class="row"><span class="mute" style="font-size:14px">${a.ok ? 'Confirmed by import' : 'Marked by you'}</span><button class="btn small" data-act="back">Undo</button></span>`, 1)).join('')}</div>` : '');
  } else {
    const n = following().filter(a => a.b).length, on = !!taste.rules?.back;
    $('cleanTools').innerHTML = platPills(); $('cleanGrid').className = 'stack';
    $('cleanHead').textContent = `${plural(g.kept.length, 'account')} kept${where()}`;
    $('cleanTop').innerHTML = `<div class="box stack"><h2>Always protected</h2><p>Protected accounts stay off every unfollow list, whatever your topics say. People you know are always protected.</p><button class="rule" role="switch" aria-checked="${on}" data-act="ruleback"><span><b>Also protect accounts that follow me back</b><span class="mute sm">${plural(n, 'account')}${where()}. They are treated as personal and left out of the score.</span></span><i aria-hidden="true"></i></button></div>`;
    $('cleanList').innerHTML = g.kept.length ? `<div class="box list">${g.kept.map(a => rowHtml(a, a.pr ? '<span class="row"><span class="mute sm">Protected</span><button class="btn small" data-act="protect">Remove protection</button></span>' : '<span class="row"><button class="btn small" data-act="protect">Protect</button><button class="btn small" data-act="back">Review again</button></span>', 1)).join('')}</div>` : '<div class="box empty"><h2>Nothing kept by hand yet</h2><p>Press Keep or Protect on an account and it appears here.</p></div>';
  }
  beads(); // The page was redrawn, so put the sliding highlights back.
}
// Switching the rule on also clears matching accounts from the queue. Queueing one by hand afterwards still works.
function ruleBack() {
  const was = !!taste.rules?.back, set = v => { taste.rules = {...taste.rules, back: v}; touch('me'); };
  const ids = was ? [] : [...acc.values()].filter(a => a.f && a.b && a.d === 'queue').map(a => idOf(a.p, a.h));
  set(!was); change(ids, a => { a.d = ''; }, was ? 'Rule switched off' : 'Accounts that follow you back are protected' + (ids.length ? `, and ${ids.length} left your queue` : ''));
  const back = undo; undo = () => { set(was); back?.(); };
}
// ---------- Short review sessions: Quick Clean (up to ten) and Focus (five minutes) ----------
// The session is saved with the topics, so it carries on after a reload or on another device.
const FIVE = 3e5, clock = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const canReview = a => !!a && !!a.f && !a.pr && !['keep', 'queue', 'done'].includes(a.d);
const runNow = () => taste.run?.ids.find(id => !taste.run.res[id] && canReview(acc.get(id)));
const runCount = () => { const r = taste.run, seen = r.ids.filter(id => r.res[id]).length; return {seen, total: r.ids.filter(id => r.res[id] || canReview(acc.get(id))).length}; };
const runOpen = () => !!taste.run && !!runNow() && taste.run.left !== 0;
const saveRun = () => { if (!demo) touch('me'); };
// Off-topic accounts first, then the ones that need a person's eye. Protected and personal accounts are never picked.
function pendingList() {
  const l = groups().decide.map(a => [a, J(a).v]).filter(([, v]) => v === 'off' || v === 'unsure'), later = a => ui.skip.indexOf(idOf(a.p, a.h));
  return l.sort((x, y) => later(x[0]) - later(y[0]) || rank[x[1]] - rank[y[1]] || (y[0].c || 0) - (x[0].c || 0)).map(x => idOf(x[0].p, x[0].h));
}
function startRun(kind) {
  const ids = pendingList().slice(0, kind === 'quick' ? 10 : 100); if (!ids.length) return toast('Nothing needs review' + (where() || ' right now'));
  taste.run = {kind, plat: ui.plat, ids, res: {}, left: kind === 'focus' ? FIVE : null}; saveRun(); openRun();
}
function openRun() { ui.sel = null; ui.step = 'run'; $('cleanList').innerHTML = ''; go('clean'); }
function leaveRun() { ui.step = 'decide'; $('cleanList').innerHTML = ''; saveRun(); render(); scrollTo(0, 0); }
// Marks the account as handled in this session, and lets Undo step back to it.
function runStep(id, what, edit) {
  const r = taste.run; r.res[id] = what; edit(); saveRun(); const back = undo; undo = () => { delete r.res[id]; if (what === 'skip') ui.skip = ui.skip.filter(x => x !== id); taste.run = r; saveRun(); back?.(); };
}
function renderRun() {
  const r = taste.run, id = runOpen() && runNow(), a = id && acc.get(id), {seen, total} = runCount(), name = r.kind === 'focus' ? 'Focus' : 'Quick Clean'; $('cleanGrid').className = 'run';
  if (!a) {
    const n = k => Object.values(r.res).filter(x => x === k).length, out = [[n('queue'), 'queued to unfollow'], [n('keep'), 'kept'], [n('protect'), 'protected'], [n('skip'), 'skipped']].filter(x => x[0]), more = pendingList().filter(x => !r.res[x]).length;
    $('cleanTop').innerHTML = `<div class="box stack" id="runEnd" style="padding:24px"><h1>${r.left === 0 ? 'Time’s up' : 'All done'}</h1><p><b>${plural(seen, 'account')} reviewed.</b> ${out.map(x => x.join(' ')).join(', ') || 'Nothing changed'}.</p><p class="mute">Nothing has changed on any platform yet.</p><div class="row">${more ? `<button class="btn primary" data-act="${r.kind}">${r.kind === 'focus' ? 'Another five minutes' : 'Next ' + Math.min(10, more)}</button>` : ''}${n('queue') ? '<button class="btn" data-act="openqueue">Open your queue</button>' : ''}<button class="btn ghost" data-act="endrun">Finish</button></div></div>`; return;
  }
  $('cleanTop').innerHTML = `<div class="run"><div class="runbar"><h1>${name} <span class="mute" id="runPos">${seen + 1} of ${total}</span></h1>${r.left != null ? `<span id="clock" role="timer" aria-label="Time left">${clock(r.left)}</span>` : '<span></span>'}<button class="btn small" data-act="pauserun">${r.left != null ? 'Pause' : 'Close'}</button></div><div class="meter" role="img" aria-label="${seen} of ${total} reviewed"><i style="width:${seen * 100 / total}%"></i></div>${cardHtml(a, true)}<p class="mute sm" style="text-align:center;margin:auto">Swipe left to queue, right to keep, up to protect, down to skip.<span class="keysOnly"> Arrow keys work too.</span></p></div>`;
  swipe(true);
}
// The Focus clock runs only while its card is on screen. Leaving, or locking the phone, stops it.
let ticked = 0, savedAt = 0;
setInterval(() => {
  const r = taste.run, now = Date.now(); if (!(ui.view === 'clean' && ui.step === 'run' && r?.left > 0 && !document.hidden && $('clock'))) { ticked = 0; return; }
  if (ticked) r.left = Math.max(0, r.left - Math.min(1500, Math.max(0, now - ticked))); ticked = now; $('clock').textContent = clock(r.left);
  if (!r.left) { saveRun(); renderClean(); } else if (now - savedAt > 5000) { savedAt = now; saveRun(); }
}, 250);
document.addEventListener('visibilitychange', () => { ticked = 0; if (document.hidden && taste.run?.left != null && ui.step === 'run') { saveRun(); flush(); } });

// ---------- Choosing several at once ----------
// "all" marks accounts picked by Select all. Mixed and name-only accounts picked that way are left out of a queue.
const picked = () => [...ui.sel.keys()].filter(id => canReview(acc.get(id)));
const forQueue = () => picked().filter(id => ui.sel.get(id) === 'one' || bulk(acc.get(id)));
function selBar() {
  const n = picked().length; $('selN').textContent = `${n} selected`;
  for (const b of document.querySelectorAll('[data-act=selgo]')) b.disabled = !n;
}
const SEL = {queue: ['Queue', 'queue'], keep: ['Keep', 'keep'], protect: ['Protect', '']};
function selAsk(k) {
  const ids = k === 'queue' ? forQueue() : picked(), out = picked().length - ids.length, [verb] = SEL[k], names = ids.slice(0, 6).map(id => nameOf(acc.get(id)));
  sheet(`<div class="stack"><h2 id="dlgT">${ids.length ? `${verb} ${plural(ids.length, 'account')}${where()}?` : 'None of these can be queued together'}</h2>${ids.length ? `<p>${esc(names.join(', '))}${ids.length > 6 ? ` and ${ids.length - 6} more` : ''}.</p>` : ''}${out ? `<p class="mute">${out === 1 ? '1 account is' : out + ' accounts are'} left out, because ${out === 1 ? 'it isn’t' : 'they aren’t'} clearly off-topic. Review ${out === 1 ? 'it' : 'them'} one by one, or tick ${out === 1 ? 'it' : 'each one'} yourself.</p>` : ''}<p class="mute">This only changes Feed Cleanser.</p><div class="row">${ids.length ? `<button class="btn primary" data-act="selyes" data-k="${k}">${verb} ${ids.length}</button>` : ''}<button class="btn ghost" data-act="close">Cancel</button></div></div>`);
}
function selDo(k) {
  const ids = k === 'queue' ? forQueue() : picked(); $('dlg').close(); ui.sel = null; $('cleanList').innerHTML = '';
  change(ids, a => { if (k === 'protect') a.pr = 1; else a.d = SEL[k][1]; }, `${plural(ids.length, 'account')} ${k === 'queue' ? 'added to your queue' : k === 'keep' ? 'kept' : 'protected'}`);
}

const rowHtml = (a, act, wide) => `<div class="item ${wide ? 'wide' : ''}" data-id="${esc(idOf(a.p, a.h))}">${av(a)}<button class="name" data-act="open" data-id="${esc(idOf(a.p, a.h))}"><b>${esc(nameOf(a))}</b><span>@${esc(a.h)}, ${PLATFORMS[a.p].name}${a.t?.length ? '. ' + esc(a.t.join(', ')) : ''}</span></button>${act}</div>`;
const current = () => $('card')?.dataset.id;
function drop(id) {
  const a = acc.get(id); if (!a) return;
  if (a.pr) return toast(`${nameOf(a)} is protected. Remove the protection first.`);
  inRun(id, 'queue', () => decide([id], 'queue', `${nameOf(a)} added to your queue. You still follow them on ${PLATFORMS[a.p].name}.`));
}
function keep(id) { if (id) inRun(id, 'keep', () => decide([id], 'keep', `${nameOf(acc.get(id))} kept`)); }
const inRun = (id, what, edit) => ui.view === 'clean' && ui.step === 'run' && taste.run?.ids.includes(id) ? runStep(id, what, edit) : edit();
// In a session the card takes four directions. In the list it takes two, because the page has to scroll.
function swipe(four) {
  const c = $('card'); let x0 = null, y0 = 0, dx = 0, dy = 0; const reset = () => { c.style.transform = ''; c.style.background = ''; };
  const way = () => Math.abs(dx) >= Math.abs(dy) || !four ? Math.abs(dx) > 90 ? dx < 0 ? 'left' : 'right' : '' : Math.abs(dy) > 90 ? dy < 0 ? 'up' : 'down' : '';
  const TINT = {left: COLOR.off, right: COLOR.fits, up: COLOR.kept, down: COLOR.neutral};
  c.onpointerdown = e => { if (e.target.closest('button,a') || !e.isPrimary) return; x0 = e.clientX; y0 = e.clientY; dx = dy = 0; c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { if (x0 == null) return; dx = e.clientX - x0; dy = four ? e.clientY - y0 : 0; const w = way(); c.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 30}deg)`; c.style.background = w ? `color-mix(in srgb,${TINT[w]} 25%,var(--card))` : ''; };
  c.onpointerup = c.onpointercancel = e => { if (x0 == null) return; x0 = null; const w = e.type === 'pointerup' && way(); w ? {left: () => drop(current()), right: () => keep(current()), up: () => ACT.protect('', c), down: () => ACT.skip()}[w]() : reset(); };
}

// ---------- Follow ----------
function renderFollow() {
  const l = following('all').filter(a => a.d !== 'done' && a.d !== 'queue'), want = topicsAll().filter(t => taste.w[t] > 0), n = want.map(t => [t, l.filter(a => a.t?.includes(t)).length]).sort((a, b) => a[1] - b[1]), top = Math.max(1, ...n.map(x => x[1]));
  $('gapHead').textContent = n.length ? `You’re light on ${n[0][0]}` : 'Accounts worth following';
  $('gapSub').textContent = n.length ? 'How many accounts you follow for each topic you want more of. Tap a topic to look for more.' : 'Set some topics to More on the Topics page first.';
  $('gaps').innerHTML = n.map(([t, c]) => `<button class="gap" data-act="gap" data-k="${esc(t)}">${art(t)}<span>${esc(t)}</span><span><span class="meter" style="display:block;--c:${c < top / 2 ? COLOR.unsure : 'var(--vio)'}"><i style="width:${c * 100 / top}%"></i></span></span><b>${c}</b></button>`).join('');
  const pv = $('askP').value || (ui.plat === 'all' ? 'ig' : ui.plat), tv = $('askT').value;
  $('askP').innerHTML = platItems().map(([k, x]) => `<option value="${k}">${x}</option>`).join(''); $('askP').value = pv;
  $('askT').innerHTML = (want.length ? n.map(x => x[0]) : topicsAll()).map(t => `<option>${esc(t)}</option>`).join(''); if (tv && [...$('askT').options].some(o => o.value === tv)) $('askT').value = tv;
  const open = sugs.filter(s => !s.s), plan = sugs.filter(s => s.s === 'plan'), back = [...acc.values()].filter(a => a.b && !a.f && J(a).v === 'fits'), unread = [...acc.values()].filter(a => a.b && !a.f && !a.c).length;
  const card = s => `<article class="box stack" data-s="${esc(s.p + ':' + s.h)}"><div class="who">${av(s, COLOR.fits)}<div><h3>${esc(s.n || s.h)}</h3><p class="mute">@${esc(s.h)}, ${PLATFORMS[s.p].name}</p></div></div><p>${esc(s.y)}</p><div class="tags">${tagHtml(s)}</div>${/^https?:\/\//i.test(s.u || '') ? `<a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer" style="font-size:14px">Where the AI found it</a>` : ''}<div class="row">${openLink(s)}<button class="btn small primary" data-act="followed">I follow it now</button><button class="link" data-act="nope">Not for me</button></div></article>`;
  $('followLow').innerHTML = (open.length ? `<div class="stack"><h2>Suggested for you</h2><p class="mute">Usernames can change. Check the profile before you follow.</p><div class="sugs">${open.slice().reverse().map(card).join('')}</div></div>` : `<div class="box empty"><h2>No suggestions waiting</h2><p>Pick a topic above and the AI looks for active accounts that match, leaving out anyone you already follow.</p></div>`)
    + (back.length || unread ? `<div class="stack"><h2>They already follow you</h2><p class="mute">${back.length ? 'These followers post about topics you want more of.' : 'Your followers may include accounts worth following back.'}</p>${unread ? `<div><button class="btn" data-act="readfans">Read ${fmt(unread)} followers</button></div>` : ''}${back.length ? `<div class="box list">${back.slice(0, 60).map(a => rowHtml(a, openLink(a))).join('')}</div>` : ''}</div>` : '');
}

// ---------- Import ----------
function renderImport() {
  $('impPick').innerHTML = pickHtml(platItems(), ui.imp, 'imp'); const p = PLATFORMS[ui.imp];
  $('howHead').textContent = `Getting your ${p.name} list`; $('how').innerHTML = p.how.map(x => `<li>${esc(x)}</li>`).join('');
  $('file').accept = '.zip,.json,.js,.html,.htm,.csv,.txt,image/jpeg,image/png,image/webp'; preview();
}
function preview(msg, busy) {
  const el = $('preview');
  if (msg) { el.innerHTML = `<div class="box"><p style="font-weight:600">${esc(msg)}</p></div>`; return; }
  if (!pend) { el.innerHTML = ''; return; }
  const {r, p, c} = pend, have = following(p).length && !demo;
  el.innerHTML = `<div class="box stack"><h2>${r.hasFol || r.hasFans ? 'Found your ' + PLATFORMS[p].name + ' list' : 'Found your profile numbers'}</h2><div class="nums">${r.hasFol ? `<div><b>${fmt(r.fol.size)}</b><span>Following</span></div>` : ''}${r.hasFans ? `<div><b>${fmt(r.fans.size)}</b><span>Followers</span></div>` : ''}${c?.fans != null ? `<div><b>${fmt(c.fans)}</b><span>Followers shown on profile</span></div>` : ''}${c?.fol != null ? `<div><b>${fmt(c.fol)}</b><span>Following shown on profile</span></div>` : ''}</div>
  ${r.fol.size ? `<p class="mute">${esc([...r.fol.values()].slice(0, 5).map(a => '@' + a.h).join(', '))}${r.fol.size > 5 ? ' and more' : ''}</p>` : ''}<div id="plan"></div>
  ${demo && r.hasFol ? '<p>This replaces the sample accounts.</p>' : ''}${have ? `<label style="display:flex;gap:10px;align-items:start;font-weight:600"><input type="checkbox" id="complete" ${pend.whole ? 'checked' : ''} style="width:22px;height:22px;min-height:0;flex:none">This is my complete list, so remove accounts that are no longer in it</label>` : ''}
  <div class="row"><button class="btn primary" data-act="commit">Import</button><button class="btn" data-act="cancelimp">Cancel</button></div></div>`;
  showPlan(); if (!busy) el.scrollIntoView({block: 'nearest', behavior: 'smooth'});
}
// What the import would change, worked out on a copy.
function showPlan() {
  if (!pend || !$('plan')) return; const {r, p} = pend, whole = $('complete') ? $('complete').checked : pend.whole, n = planImport(demo ? new Map() : acc, p, r, whole);
  const rows = [r.hasFol && [n.added, 'new'], r.hasFol && [n.same, 'already here, with your decisions, protection and topics kept'], n.left && [n.left, 'no longer in the list'], n.confirmed && [n.confirmed, 'unfollows confirmed'], n.reopened && [n.reopened, 'marked as unfollowed but still in the list, so back in your queue'], r.dupes && [r.dupes, 'repeated, counted once'], r.skipped && [r.skipped, 'left out because no username could be read']].filter(Boolean);
  $('plan').innerHTML = !rows.length ? '' : `<b>What will change</b>${rows.map(([v, l]) => `<div class="calc"><i></i><span>${l[0].toUpperCase() + l.slice(1)}</span><b>${fmt(v)}</b></div>`).join('')}${r.bad?.length ? `<p class="mute sm">Left out: ${r.bad.map(x => '“' + esc(x) + '”').join(', ')}${r.skipped > r.bad.length ? ' and more' : ''}</p>` : ''}`;
}
async function takeFiles(files) {
  files = [...files]; if (!files.length) return;
  const p = ui.imp, parts = []; let c = null, whole = true; preview('Reading…');
  try {
    const imgs = files.filter(f => /^image\//.test(f.type));
    for (const f of files) if (!imgs.includes(f)) { if (/\.zip$/i.test(f.name)) parts.push(...await readZip(f, p)); else { if (f.size > 60e6) throw Error(f.name + ' is too large.'); parts.push(readText(f.name, await f.text(), p)); } }
    if (imgs.length) {
      whole = false; const o = await readShots(imgs, p, n => preview(n ? `Reading screenshot ${n} of ${imgs.length} on this device…` : 'Getting the screenshot reader ready. The first time takes a little longer…'));
      if (o.counts.fans != null || o.counts.fol != null) c = o.counts;
      if (o.handles.length) {
        $('paste').value = [...new Set([...$('paste').value.split('\n').map(x => x.trim()).filter(Boolean), ...o.handles.map(h => '@' + h)])].join('\n'); $('paste').rows = Math.min(12, o.handles.length + 2);
        if (!parts.length && !c) { pend = null; preview(`Found ${plural(o.handles.length, 'username')}. Check the spelling in the box, fix any mistakes, then press “Check this list”.`); $('paste').scrollIntoView({block: 'center', behavior: 'smooth'}); $('file').value = ''; return; }
      }
    }
    const r = mergeReads(parts); if (!r.fol.size && !r.fans.size && !c) throw Error('No usernames found. Check the platform chosen above, or paste the list instead.');
    r.hasFol = !!r.fol.size; r.hasFans = !!r.fans.size; pend = {r, p, c, whole}; preview();
  } catch (e) { pend = null; preview(e.code ? say(e) : e.message); }
  $('file').value = '';
}
async function commit() {
  const btn = document.querySelector('[data-act=commit]'), mine = pend; if (btn) btn.disabled = true;
  const whole = $('complete') ? $('complete').checked : pend.whole; await keepPoint('Before an import'); if (pend !== mine || !pend) return;
  const {r, p, c} = pend, complete = whole; pend = null;
  if (demo && r.hasFol) { acc = new Map(); demo = false; ui.skip = []; } 
  else if (demo && r.hasFans) { acc = new Map(); demo = false; }
  const {info, touched} = applyImport(acc, p, r, complete, Date.now());
  for (const id of touched) { const a = acc.get(id); if (a) applyDirectory(a); }
  addCount(p, {fol: c?.fol ?? (complete && r.hasFol ? r.fol.size : null), fans: c?.fans ?? (complete && r.hasFans ? r.fans.size : null), folSrc: c?.fol != null ? 'Screenshot' : 'Import', fansSrc: c?.fans != null ? 'Screenshot' : 'Import'});
  touch('me', ...new Set([...touched].map(id => 'a' + bucketOf(id)))); dials.order = null; go('mix');
  toast([info.added && `${info.added} new`, info.left && `${info.left} no longer followed`, info.confirmed && `${info.confirmed} unfollows confirmed`, info.reopened && `${info.reopened} still followed, back in your queue`].filter(Boolean).join(', ') || 'Numbers saved');
}
function addCount(p, x) { const l = addReading(counts[p] || [], x, Date.now()); if (l !== counts[p] && l.length) { counts[p] = l; touch('me'); } }

// ---------- The AI ----------
const say = e => ({sampling_disabled: 'The AI is not set up yet.', rate_limited: 'You have used today’s AI allowance. Everything read so far is saved, so carry on tomorrow.', busy: 'The free AI is busy for everyone right now. Everything read so far is saved, so carry on a little later.', session_expired: 'Please sign in again.', image_rejected: 'One of those images could not be read. Try JPEG or PNG screenshots.', cancelled: 'Stopped.'}[e?.code] || 'The AI could not finish that. Try again.');
async function readAccounts(list, fresh = false) {
  if (reading || !sample || !list.length) return;
  const queue = [], topics = topicsAll(); for (let i = 0; i < list.length; i += 25) queue.push(list.slice(i, i + 25));
  reading = {ctl: new AbortController(), total: list.length, n: 0, err: null}; const me = reading; bar();
  const work = async () => {
    while (queue.length && !me.err && !me.ctl.signal.aborted) {
      const rows = queue.shift();
      try {
        const out = await sample.ask('read', {rows: rows.map(({p, h, n}) => ({p, h, n: n || ''})), topics, fresh}, me.ctl.signal); if (!Array.isArray(out)) throw {code: 'invalid_json'};
        for (const o of out) {
          const a0 = rows[o?.i], a = a0 && acc.get(idOf(a0.p, a0.h)); if (!a) continue;
          if (a.s === 'dir') continue; if (!a.m && !a.km) a.k = o.k === 'person' ? 'person' : 'public'; if (!a.m) { a.t = a.k === 'person' ? [] : (Array.isArray(o.t) ? o.t : []).filter(t => topics.includes(t)).slice(0, 3); a.c = [1, 2, 3].includes(o.c) ? o.c : 1; }
          if (!o.known) { a.g = a.k === 'public' && ['f', 'm', 'o'].includes(o.g) ? o.g : ''; a.r = a.k === 'public' && /^[A-Z]{2}$/.test(o.r || '') ? o.r : ''; }
          if (a.k === 'public') { a.y = String(o.y || '').slice(0, 120); if (!a.n) a.n = String(o.n || '').slice(0, 80); } else a.y = '';
          touchAcc(idOf(a.p, a.h));
        }
        me.n += rows.length; dials.order = null; bar(); if (!document.activeElement?.matches('input,textarea,select')) render();
      } catch (e) { if (e.code !== 'cancelled') me.err ||= e; }
    }
  };
  await work();
  reading = null; render(); bar(me.err || me.ctl.signal.aborted ? say(me.err || {code: 'cancelled'}) : '');
  if (!me.err && !me.ctl.signal.aborted) toast(`Read ${plural(me.n, 'account')}`);
}
const unreadList = () => demo ? [] : following('all').filter(a => !a.c && a.k !== 'person' && a.d !== 'done');
function bar(msg) {
  const u = unreadList().length, el = $('note'); let t = '', b = '';
  if (reading) { t = `The AI is reading your accounts: ${fmt(reading.n)} of ${fmt(reading.total)}`; b = '<button class="btn small" data-act="stop">Stop</button>'; }
  else if (msg) { t = msg; b = u ? '<button class="btn small" data-act="read">Carry on</button>' : ''; }
  else if (demo) t = '';
  else if (u) { t = sample ? `${plural(u, 'account')} not read yet. Their usernames and display names go to the AI service, Groq, to work out what each one posts.` : `${plural(u, 'account')} not read yet. Sign in to have them read, or set topics by hand.`; b = sample ? '<button class="btn small" data-act="read">Read them</button>' : ''; }
  el.hidden = !t; $('noteText').textContent = t; $('noteBtns').innerHTML = b;
}
async function describe(e) {
  e.preventDefault(); const text = $('say').value.trim(); if (!text) return $('say').focus();
  if (!sample) return toast('The AI is not available in this view. Set the topics by hand instead.');
  const b = $('sayBtn'); b.disabled = true; b.textContent = 'Setting your topics…';
  try {
    const o = await sample.ask('dials', {text, topics: topicsAll()});
    const was = JSON.stringify(taste), ok = x => (Array.isArray(x) ? x : []).map(t => String(t).trim().slice(0, 40)).filter(Boolean);
    for (const t of ok(o.new).slice(0, 4)) if (!topicsAll().includes(t)) taste.custom.push(t);
    let n = 0; for (const [k, v] of [['more', 1], ['less', -1]]) for (const t of ok(o[k])) if (topicsAll().includes(t)) { taste.w[t] = v; n++; }
    dials.order = null; touch('me'); render(); toast(`${plural(n, 'topic')} set`, () => { taste = JSON.parse(was); dials.order = null; touch('me'); });
  } catch (err) { toast(say(err)); }
  b.disabled = false; b.textContent = 'Set the topics for me';
}
async function findAccounts(e) {
  e?.preventDefault(); if (!sample) { $('askMsg').textContent = 'The AI is not available in this view.'; return; }
  const p = $('askP').value, t = $('askT').value, x = $('askX').value.trim(), b = $('askBtn'), web = !!limits?.webSearch;
  b.disabled = true; b.textContent = 'Looking…'; $('askMsg').textContent = web ? 'The AI is searching the web. This can take a minute.' : 'The AI is thinking this through.';
  try {
    const less = topicsAll().filter(k => taste.w[k] < 0), seen = new Set([...sugs.filter(s => s.p === p).map(s => s.h.toLowerCase()), ...[...acc.values()].filter(a => a.p === p && a.f && !demoRows.has(a)).map(a => a.h.toLowerCase())]);
    const old = sugs.filter(s => s.p === p && s.t[0] === t).map(s => s.h).slice(-40);
    const o = await sample.ask('suggest', {p, t, x, less, old, topics: topicsAll()});
    let n = 0; for (const s of Array.isArray(o) ? o : []) { const h = cleanHandle(String(s?.h || ''), p); if (!h || seen.has(h.toLowerCase())) continue; seen.add(h.toLowerCase()); const ts = [...new Set([t, ...(Array.isArray(s.t) ? s.t : []).filter(k => topicsAll().includes(k))])].slice(0, 2); sugs.push({p, h, n: String(s.n || h).slice(0, 80), y: String(s.y || '').slice(0, 160), t: ts, u: String(s.u || '').slice(0, 300), at: Date.now()}); n++; }
    touch('me'); renderFollow(); $('askMsg').textContent = n ? `${plural(n, 'account')} added below.${web ? '' : ' Not checked on the web, so open each one first.'}` : 'Nothing new for that. Try another topic or a more specific request.';
  } catch (err) { $('askMsg').textContent = say(err); }
  b.disabled = false; b.textContent = 'Find accounts';
}

// ---------- Dialogs ----------
function sheet(html) { $('dlg').innerHTML = html; if (!$('dlg').open) $('dlg').showModal(); }
function accountSheet(id) {
  const a = acc.get(id); if (!a) return; const j = J(a);
  sheet(`<div class="stack" data-id="${esc(id)}"><div class="who">${av(a)}<div><h2 id="dlgT">${esc(nameOf(a))}</h2><p class="mute">@${esc(a.h)}, ${PLATFORMS[a.p].name}${a.b ? '. Follows you' : ''}</p></div></div>${a.y ? `<p>${esc(a.y)}</p>` : ''}${verdictHtml(j.v, titleOf(a, j.v), j.why, a)}
  <div><b>Correct its topics</b><p class="mute" style="font-size:14px;margin-bottom:8px">Tap up to three. Your choice replaces the AI’s and is never overwritten.</p><div class="chips">${topicsAll().map(t => `<button data-act="tag" data-k="${esc(t)}" aria-pressed="${!!a.t?.includes(t)}">${esc(t)}</button>`).join('')}</div>${a.o ? '<button class="link" data-act="uncorrect">Undo my correction</button>' : ''}</div>
  <div class="row">${a.f && !a.pr ? `${a.d === 'queue' ? '' : '<button class="btn bad" data-act="sdrop">Queue unfollow</button>'}<button class="btn good" data-act="skeep">Keep</button>` : ''}<button class="btn" data-act="protect">${a.pr ? 'Remove protection' : 'Protect'}</button><button class="btn" data-act="person">${a.k === 'person' ? 'Not someone I know' : 'Someone I know'}</button>${openLink(a)}<button class="btn ghost" data-act="close">Close</button></div></div>`);
}
function countSheet(k) {
  const now = f => { const r = readingOf(counts[k], f); return r ? `Now ${fmt(r.n)}. ${esc(r.src)}, ${day(r.at)}` : 'Not set yet'; };
  const old = ['fans', 'fol'].flatMap(f => observed(counts[k], f).slice(0, -1).map(r => [r.at, `${fmt(r[f])} ${f === 'fans' ? 'followers' : 'following'}`])).sort((a, b) => b[0] - a[0]).slice(0, 8);
  sheet(`<form class="stack" id="countForm" data-k="${k}"><h2 id="dlgT">${PLATFORMS[k].name} totals</h2><p>Type what your profile shows today. Leave a box empty to keep the total and date it already has.</p><div class="nums"><div><label for="cFans">Followers</label><input id="cFans" inputmode="numeric" pattern="[0-9, ]*" autocomplete="off" aria-describedby="nFans"><span id="nFans">${now('fans')}</span></div><div><label for="cFol">Following</label><input id="cFol" inputmode="numeric" pattern="[0-9, ]*" autocomplete="off" aria-describedby="nFol"><span id="nFol">${now('fol')}</span></div></div>${old.length ? `<div><b>Earlier readings</b>${old.map(([t, x]) => `<p class="mute">${day(t)}: ${x}</p>`).join('')}</div>` : ''}<p class="mute sm">You can also add a profile screenshot on the Import page.</p><div class="row"><button class="btn primary">Save</button><button type="button" class="btn ghost" data-act="close">Cancel</button></div></form>`);
}

// ---------- Your own profiles ----------
// Kept with the topics: taste.profiles[platform] = {h: username, a: small picture}. Totals of an earlier profile are
// stored under "platform:username", so switching back brings its own numbers, dates and picture with it.
const prof = k => taste.profiles?.[k] || {}, pastKey = (k, h) => k + ':' + h.toLowerCase();
const PLOGO = {ig: 'instagram', tt: 'tiktok', x: 'x', th: 'threads'};
const okPic = a => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a || '') && a.length < 40000 ? a : '';
const pav = k => { const p = prof(k), pic = okPic(p.a), base = p.n || p.h || ''; return pic ? `<img class="pav" src="${pic}" alt="">` : `<span class="pav" style="--c:${PC[k]}" aria-hidden="true">${base ? esc([...base.replace(/[^\p{L}\d]/gu, '')].slice(0, 2).join('').toUpperCase()) : `<i class="ph-fill ph-${PLOGO[k]}-logo"></i>`}</span>`; };
const pastOf = k => Object.keys(taste.past || {}).filter(x => x.startsWith(k + ':') && x !== pastKey(k, prof(k).h || '')).map(x => taste.past[x].h);
function renderProfile() {
  $('profT').textContent = firstName() || 'Profile'; showSaved(); showPoints();
  const set = Object.keys(taste.w).length, kept = groups('all').kept.length, link = (href, ic, c, t, s) => `<a class="box" href="${href}">${ico(ic, c)}<span>${t}<span class="mute sm">${s}</span></span></a>`;
  $('links').innerHTML = link('#topics', 'dial', '#ffab1a', 'Topics', set ? `${plural(set, 'topic')} set` : 'Choose what you want') + `<button class="box" data-act="openkept">${ico('fits', '#7c5cff')}<span>Protected and kept<span class="mute sm">${plural(kept, 'account')}</span></span></button>` + link('#import', 'up', '#3f82ff', 'Import', 'Add or update a list');
  $('centre').innerHTML = Object.entries(PLATFORMS).filter(x => x[0] !== 'yt').map(([k, p]) => {
    const me = prof(k), tot = (f, l) => { const r = readingOf(counts[k], f); return `<div><b>${r ? fmt(r.n) : 'Not set'}</b><span>${l}</span>${r ? `<span class="mute xs">${esc(r.src)}, ${day(r.at)}</span>` : ''}</div>`; }, past = pastOf(k);
    return `<article class="box stack" data-plat="${k}"><div class="who">${pav(k)}<div><h3>${p.name}</h3><p class="mute">${me.h ? '@' + esc(me.h) : 'Username not added'}</p></div></div><div class="tot">${tot('fans', 'Followers')}${tot('fol', 'Following')}</div>
    <div><b class="sm">Update these totals</b><div class="row" style="margin-top:6px"><button class="btn small" data-act="counts" data-k="${k}">Type them</button><button class="btn small" data-act="shotfor" data-k="${k}">Use a screenshot</button></div></div>
    <div class="row"><button class="link" data-act="profedit" data-k="${k}">${me.h ? 'Edit profile' : 'Add your username'}</button></div>${past.length ? `<div><b class="sm">Earlier ${p.name} profiles</b><div class="row" style="margin-top:6px">${past.map(h => `<button class="btn small" data-act="profswitch" data-k="${k}" data-h="${esc(h)}">Switch to @${esc(h)}</button>`).join('')}</div></div>` : ''}</article>`;
  }).join('');
}
function profSheet(k, msg = '') {
  const me = prof(k); sheet(`<form class="stack" id="profForm" data-k="${k}"><h2 id="dlgT">Your ${PLATFORMS[k].name} profile</h2><div class="who">${pav(k)}<label class="btn small" style="cursor:pointer">${okPic(me.a) ? 'Change picture' : 'Add a picture'}<input type="file" id="profPic" accept="image/*" style="position:absolute;opacity:0;width:1px"></label>${okPic(me.a) ? '<button type="button" class="link" data-act="profnopic">Remove</button>' : ''}</div><div><label for="profH">Username</label><input id="profH" maxlength="${PLATFORMS[k].max + 1}" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" value="${esc(me.h || '')}"></div><p id="profMsg" role="alert">${esc(msg)}</p><p class="mute sm">This only labels your totals. It does not sign in to ${PLATFORMS[k].name}.</p><div class="row"><button class="btn primary">Save</button><button type="button" class="btn ghost" data-act="close">Cancel</button></div></form>`);
}
const setProf = (k, x) => { taste.profiles = {...taste.profiles, [k]: x}; touch('me'); };
function saveProf(k) {
  const raw = $('profH').value.trim(), h = cleanHandle(raw, k), old = prof(k).h; if (raw && !h) { $('profMsg').textContent = 'That is not a valid username.'; return; }
  if (old && h && h.toLowerCase() !== old.toLowerCase() && counts[k]?.length) return sheet(`<div class="stack"><h2 id="dlgT">Is @${esc(h)} the same account?</h2><p>Your saved totals belong to @${esc(old)}.</p><div class="row"><button class="btn primary" data-act="profsame" data-k="${k}" data-h="${esc(h)}">Yes, I changed my username</button><button class="btn" data-act="profswitch" data-k="${k}" data-h="${esc(h)}">No, it’s a different account</button><button class="btn ghost" data-act="close">Cancel</button></div></div>`);
  setProf(k, {...prof(k), h}); $('dlg').close(); render();
}
function switchProf(k, h) {
  const old = prof(k), past = {...taste.past}; if (old.h) past[pastKey(k, old.h)] = {...old, counts: counts[k] || []};
  const next = past[pastKey(k, h)] || {h}; delete past[pastKey(k, h)];
  taste.past = past; counts[k] = next.counts || []; setProf(k, {h: next.h, a: next.a}); $('dlg').close(); render(); toast(`Showing @${next.h}. Import its list to review who it follows.`);
}
async function profPic(k, file) {
  try { const b = await createImageBitmap(file), n = Math.min(b.width, b.height), c = document.createElement('canvas'); c.width = c.height = 120; c.getContext('2d').drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, 120, 120); const a = c.toDataURL('image/jpeg', .82); if (!okPic(a)) throw 0; const h = cleanHandle($('profH').value, k) || prof(k).h || ''; setProf(k, {...prof(k), a}); render(); profSheet(k); $('profH').value = h; }
  catch { $('profMsg').textContent = 'That picture could not be read. Try a JPEG or PNG.'; }
}

// ---------- Gliding pills ----------
const seen = {}, beadKey = g => g.id || 't:' + g.closest('.dial')?.dataset.t, beadItems = g => [...g.children].filter(x => !x.classList.contains('bead'));
const beadTint = x => x.dataset.w === '1' ? '#0f7d3e' : x.dataset.w === '-1' ? '#d92f45' : x.dataset.w === '0' ? 'var(--card)' : '';
const isAdd = x => x.classList.contains('add') && innerWidth <= 700;
function put(b, l, w, c) { b.style.left = l + 'px'; b.style.width = w + 'px'; c ? b.style.setProperty('--b', c) : b.style.removeProperty('--b'); }
function beads() {
  if (!$('nav').querySelector('[aria-current]')) { $('nav').querySelector('.bead').classList.add('off'); delete seen.nav; }
  // Read every position first, then write, so a long topic list stays smooth.
  const all = [...document.querySelectorAll('.track,.seg,#nav')].map(g => { const on = g.querySelector('[aria-pressed=true],[aria-current]'); return on && on.offsetWidth ? {g, on, l: on.offsetLeft, w: on.offsetWidth, c: beadTint(on)} : null; }).filter(Boolean), late = [];
  for (const x of all) {
    const {g, on, l, w, c} = x, k = beadKey(g), old = seen[k]; let b = g.querySelector('.bead');
    if (!b) { b = document.createElement('i'); b.className = 'bead'; b.setAttribute('aria-hidden', 'true'); g.prepend(b); g.classList.add('still'); put(b, old?.l ?? l, old?.w ?? w, old ? old.c : c); late.push(x); }
    else if (!old) { g.classList.add('still'); put(b, l, w, c); late.push(x); } else put(b, l, w, c);
    b.classList.toggle('off', isAdd(on)); seen[k] = {l, w, c};
  }
  if (late.length) { void document.body.offsetWidth; for (const {g, l, w, c} of late) { g.classList.remove('still'); put(g.querySelector('.bead'), l, w, c); } }
}
let grip = null, glidedAt = -1e4;
document.addEventListener('pointerdown', e => { const g = e.button ? null : e.target.closest('.track,.seg,#nav'); grip = g && g.querySelector('.bead') ? {g, x: e.clientX, y: e.clientY, id: e.pointerId} : null; });
document.addEventListener('pointermove', e => {
  if (!grip || e.pointerId !== grip.id) return; const {g} = grip, dx = Math.abs(e.clientX - grip.x);
  if (!grip.on) { if (dx < 7 || dx < Math.abs(e.clientY - grip.y)) return; grip.on = true; g.setPointerCapture(e.pointerId); g.classList.add('glide'); }
  const items = beadItems(g), x = e.clientX - g.getBoundingClientRect().left, far = i => Math.abs(i.offsetLeft + i.offsetWidth / 2 - x), hot = items.reduce((a, b) => far(b) < far(a) ? b : a), last = items.at(-1), w = hot.offsetWidth, b = g.querySelector('.bead');
  if (hot !== grip.hot) { for (const i of items) i.classList.toggle('hot', i === hot); grip.hot = hot; navigator.vibrate?.(6); }
  b.classList.toggle('off', isAdd(hot));
  put(b, Math.max(items[0].offsetLeft, Math.min(last.offsetLeft + last.offsetWidth - w, x - w / 2)), w, beadTint(hot));
});
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, e => {
  if (!grip || e.pointerId !== grip.id) return; const {g, hot, on} = grip; grip = null; if (!on) return;
  glidedAt = performance.now(); g.classList.remove('glide'); for (const i of beadItems(g)) i.classList.remove('hot');
  const b = g.querySelector('.bead'); seen[beadKey(g)] = {l: b.offsetLeft, w: b.offsetWidth, c: b.style.getPropertyValue('--b')};
  if (t === 'pointerup' && hot && !hot.matches('[aria-pressed=true],[aria-current]')) hot.click(); else beads();
});
document.addEventListener('click', e => { if (e.isTrusted && performance.now() - glidedAt < 120) { e.preventDefault(); e.stopPropagation(); } }, true);
document.addEventListener('dragstart', e => { if (e.target.closest?.('#nav')) e.preventDefault(); });
document.fonts?.ready.then(() => beads());

// ---------- Moving around ----------
const renderTopics = () => dials(following('all'));
function render() {
  document.body.dataset.v = ui.view;
  for (const v of document.querySelectorAll('[data-view]')) v.hidden = v.id !== 'v-' + ui.view; document.body.toggleAttribute('data-run', ui.view === 'clean' && ui.step === 'run'); greet();
  $('nav').style.setProperty('--i', VIEWS.indexOf(ui.view));
  for (const a of $('nav').children) a.hash === '#' + ui.view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  ['profile', 'topics'].includes(ui.view) ? $('profBtn').setAttribute('aria-current', 'page') : $('profBtn').removeAttribute('aria-current');
  const wait = groups().decide.filter(a => J(a).v === 'off').length; $('badge').hidden = !wait; $('badge').textContent = wait > 99 ? '99+' : wait; $('badge').setAttribute('aria-label', `, ${plural(wait, 'off-topic account')} to review${where()}`);
  ({mix: renderMix, insights: renderInsights, profile: renderProfile, clean: renderClean, follow: renderFollow, topics: renderTopics, import: renderImport})[ui.view](); bar(); beads();
}
function go(v) { ui.view = v; if (location.hash !== '#' + v) location.hash = v; render(); scrollTo(0, 0); }
const ALIAS = {discover: 'follow', home: 'mix'}, viewOf = () => ALIAS[location.hash.slice(1)] || location.hash.slice(1);
addEventListener('hashchange', () => { const v = viewOf(); if (VIEWS.includes(v) && v !== ui.view) { ui.view = v; if ($('q') && v !== 'clean') $('cleanList').innerHTML = ''; render(); scrollTo(0, 0); } });
function see(filter, topic = '') { ui.step = 'decide'; ui.sel = null; ui.filter = filter; ui.topic = topic; ui.shown = 60; go('clean'); }

const ACT = {
  quick: () => startRun('quick'), focus: () => startRun('focus'), resume: () => { ui.plat = taste.run.plat; openRun(); }, pauserun: () => leaveRun(), endrun: () => { delete taste.run; saveRun(); ui.step === 'run' ? leaveRun() : render(); },
  select: () => { ui.sel = ui.sel ? null : new Map(); renderClean(); $('cleanTop').scrollIntoView({block: 'start'}); }, selall: () => { const l = deck(matching(groups())), ids = l.map(a => idOf(a.p, a.h)), all = ids.every(id => ui.sel.has(id)); for (const id of ids) all ? ui.sel.delete(id) : ui.sel.has(id) || ui.sel.set(id, 'all'); renderClean(); }, selgo: k => selAsk(k), selyes: k => selDo(k),
  goimport: () => go('import'), godiscover: () => go('follow'), openkept: () => { ui.step = 'kept'; $('cleanList').innerHTML = ''; go('clean'); }, shotfor: k => { ui.imp = k; pend = null; go('import'); $('file').click(); },
  profedit: k => profSheet(k), profnopic: () => { const k = $('profForm').dataset.k, {a, ...x} = prof(k); setProf(k, x); render(); profSheet(k); }, profsame: (k, el) => { setProf(k, {...prof(k), h: el.dataset.h}); $('dlg').close(); render(); }, profswitch: (k, el) => switchProf(k, el.dataset.h),
  plat: k => { ui.plat = k; ui.shown = 60; ui.sel = null; try { sessionStorage.setItem('fc-plat', k); } catch {} if (ui.view === 'clean' && ui.step !== 'decide') $('cleanList').innerHTML = ''; render(); }, see: k => { if (k === 'kept') { ui.step = 'kept'; go('clean'); } else see(k); }, topic: k => see('all', k === 'Everything else' || k === 'People' || k === 'Not read yet' || k === 'Unclear' ? '' : k),
  theme: () => switchTheme(), look: () => lookSheet(), point: async () => toast(await keepPoint('Saved by you') ? 'Restore point saved' : 'That could not be saved. Try again.'), usepoint: k => { const p = points.find(x => x.id === k); if (p) sheet(`<div class="stack"><h2 id="dlgT">Go back to ${day(p.at)}?</h2><p>${esc(p.why)}, ${plural(p.n, 'account')}. What you have now is saved as a restore point first.</p><div class="row"><button class="btn primary" data-act="dopoint" data-k="${esc(p.id)}">Restore</button><button class="btn ghost" data-act="close">Cancel</button></div></div>`); }, dopoint: k => { $('dlg').close(); usePoint(k); },
  autotheme: () => { look.theme = 'auto'; applyLook(); touch('me'); $('dlg').close(); toast('Following your device'); },
  openqueue: () => { ui.step = 'queue'; $('cleanList').innerHTML = ''; go('clean'); }, open: (k, el) => accountSheet(el.dataset.id), counts: k => countSheet(k), close: () => $('dlg').close(),
  dial: (k, el) => { const t = el.closest('.dial').dataset.t; taste.w[t] = +el.dataset.w; if (!taste.w[t]) delete taste.w[t]; touch('me'); render(); },
  step: k => { ui.step = k; ui.sel = null; $('cleanList').innerHTML = ''; renderClean(); }, filter: k => { ui.filter = k; ui.shown = 60; if (ui.sel) ui.sel = new Map(); renderClean(); }, cleartopic: () => { ui.topic = ''; renderClean(); }, alltopics: () => { ui.all = !ui.all; render(); }, more: () => { ui.shown += 60; renderClean(); },
  drop: () => drop(current()), keep: () => keep(current()), skip: () => { const id = current(); if (!id) return; inRun(id, 'skip', () => { ui.skip = [...ui.skip.filter(x => x !== id), id]; if (!demo) touch('me'); ui.step === 'run' && toast(`${nameOf(acc.get(id))} skipped`, () => {}); }); renderClean(); },
  dropone: (k, el) => drop(el.closest('[data-id]').dataset.id), done: (k, el) => { const id = el.closest('[data-id]').dataset.id, a = acc.get(id); if (ui.opened === id) ui.opened = ''; decide([id], 'done', `${nameOf(a)} marked as unfollowed. Undo changes this app only, not ${PLATFORMS[a.p].name}.`); },
  opened: (k, el) => { ui.opened = el.closest('[data-id]').dataset.id; setTimeout(renderClean, 50); }, qskip: (k, el) => { const id = el.closest('[data-id]').dataset.id; ui.opened = ''; ui.qskip = [...ui.qskip.filter(x => x !== id), id]; renderClean(); },
  protect: (k, el) => { const id = el.closest('[data-id]').dataset.id, on = !acc.get(id).pr; on ? inRun(id, 'protect', () => protect(id, on)) : protect(id, on); if ($('dlg').open) accountSheet(id); }, ruleback: () => ruleBack(),
  uncorrect: () => { const id = sid(), a = acc.get(id); if (!a.o) return; Object.assign(a, {t: a.o.t, c: a.o.c, k: a.o.k}); if (a.o.s) a.s = a.o.s; delete a.m; delete a.o; applyDirectory(a); touchAcc(id); accountSheet(id); render(); }, back: (k, el) => { const id = el.closest('[data-id]').dataset.id, a = acc.get(id); decide([id], a.d === 'done' ? 'queue' : '', a.d === 'done' ? 'Back in your queue. This changes this app only.' : a.d === 'queue' ? 'Taken off your queue' : 'Back in review'); },
  alloff: () => { const l = matching(groups()).filter(bulk); decide(l.map(a => idOf(a.p, a.h)), 'queue', `${l.length} added to your queue. Nothing has changed on ${ui.plat === 'all' ? 'any platform' : PLATFORMS[ui.plat].name}.`); },
  copy: async () => { try { await navigator.clipboard.writeText(groups().queue.map(a => '@' + a.h).join('\n')); toast('Usernames copied'); } catch { toast('Copying is blocked here. Download the file instead.'); } },
  csv: () => save('unfollow-list.csv', 'platform,username,name,topics,link\n' + groups().queue.map(a => [PLATFORMS[a.p].name, a.h, a.n || '', (a.t || []).join(' / '), PLATFORMS[a.p].url(a.h)].map(x => '"' + String(x).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"').join(',')).join('\n')),
  gap: k => { $('askT').value = k; $('askForm').scrollIntoView({block: 'center', behavior: 'smooth'}); $('askBtn').focus({preventScroll: true}); },
  followed: (k, el) => { const s = sugOf(el); s.s = 'yes'; if (!demo) { const id = idOf(s.p, s.h); acc.set(id, {...acc.get(id), p: s.p, h: s.h, n: s.n, t: s.t, y: s.y, c: 3, k: 'public', f: 1, at: Date.now()}); touchAcc(id); } touch('me'); renderFollow(); toast(demo ? 'Noted. Import your accounts to see it in your mix.' : 'Added to your mix'); },
  nope: (k, el) => { const s = sugOf(el); s.s = 'no'; touch('me'); renderFollow(); toast('Won’t be suggested again', () => { s.s = ''; touch('me'); }); },
  imp: k => { ui.imp = k; pend = null; renderImport(); }, commit: () => commit(), cancelimp: () => { pend = null; preview(); },
  read: () => readAccounts(unreadList()), readwho: () => readAccounts(whoTodo(following()), true), readfans: () => readAccounts([...acc.values()].filter(a => a.b && !a.f && !a.c)), stop: () => reading?.ctl.abort(), undo: () => { undo?.(); undo = null; dials.order = null; render(); toast('Undone in this app'); },
  tag: (k, el) => { const id = sid(), a = acc.get(id), t = a.t || []; if (!a.m && !a.o) a.o = {t: [...t], c: a.c || 0, k: a.k || '', s: a.s || ''}; delete a.s; a.t = t.includes(k) ? t.filter(x => x !== k) : [...t, k].slice(-3); a.c = a.t.length ? 3 : 1; a.m = 1; a.k = 'public'; touchAcc(id); const y = $('dlg').scrollTop; accountSheet(id); $('dlg').scrollTop = y; $('dlg').querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({preventScroll: true}); render(); },
  sdrop: () => { const id = sid(); $('dlg').close(); drop(id); }, skeep: () => { const id = sid(); $('dlg').close(); keep(id); }, person: () => { const id = sid(), a = acc.get(id); a.k = a.k === 'person' ? 'public' : 'person'; a.km = 1; touchAcc(id); accountSheet(id); render(); },
  wipe: async () => { acc = demoAcc(); demo = true; taste = {w: {...START}, custom: []}; counts = {}; sugs = []; look = {name: '', theme: 'auto'}; applyLook(); dials.order = null; dirty.clear(); $('dlg').close(); let bad = false; if (store) for (const p of points) for (let i = 0; i < p.parts; i++) try { await vault(p.id + '-' + i).delete(); } catch { bad = true; } points = []; if (store) for (const k of ['me', ...Array.from({length: BUCKETS}, (_, i) => 'a' + i)]) { try { delete lastSaved[k]; await store.doc(k).delete(); } catch { bad = true; } } go('mix'); toast(bad ? 'Some saved data could not be deleted. Try again.' : 'Everything deleted'); }
};
const sid = () => $('dlg').querySelector('[data-id]').dataset.id, sugOf = el => sugs.find(s => s.p + ':' + s.h === el.closest('[data-s]').dataset.s);
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el) { ACT[el.dataset.act]?.(el.dataset.k, el); beads(); } });
document.addEventListener('keydown', e => { if (ui.view !== 'clean' || !['decide', 'run'].includes(ui.step) || !$('card') || $('dlg').open || e.target.matches('input,textarea,select')) return; if (ui.step === 'run' && e.key === 'ArrowUp') { e.preventDefault(); ACT.protect('', $('card')); return; } if (ui.step === 'run' && e.key === 'ArrowDown') { e.preventDefault(); ACT.skip(); return; } if (e.key === 'ArrowLeft') { e.preventDefault(); drop(current()); } if (e.key === 'ArrowRight') { e.preventDefault(); keep(current()); } if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) ACT.skip(); });
document.addEventListener('change', e => { if (e.target.id === 'complete') showPlan(); if (e.target.id === 'profPic' && e.target.files[0]) profPic($('profForm').dataset.k, e.target.files[0]); if (e.target.matches('[data-sel]')) { const id = e.target.closest('[data-id]').dataset.id; e.target.checked ? ui.sel.set(id, 'one') : ui.sel.delete(id); selBar(); } });
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value.trim().toLowerCase(); ui.shown = 60; if (ui.q && ui.filter === 'off') ui.filter = 'all'; renderClean(); } });
$('sayForm').onsubmit = describe; $('askForm').onsubmit = findAccounts;
$('addForm').onsubmit = e => { e.preventDefault(); const t = $('addTopic').value.trim().replace(/[;|]/g, ''); if (!t) return; const same = topicsAll().find(x => x.toLowerCase() === t.toLowerCase()); if (!same) taste.custom.push(t); taste.w[same || t] = 1; $('addTopic').value = ''; dials.order = null; touch('me'); render(); toast(`${same || t} set to More`); };
$('pasteForm').onsubmit = e => { e.preventDefault(); const t = $('paste').value; if (!t.trim()) return $('paste').focus(); const r = mergeReads([readText('pasted.txt', t, ui.imp)]); if (!r.fol.size) return preview('No usernames found. Put one on each line.'); pend = {r, p: ui.imp, c: null, whole: false}; $('paste').value = ''; $('paste').rows = 3; preview(); };
$('file').onchange = e => takeFiles(e.target.files);
for (const t of ['dragover', 'dragleave', 'drop']) $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.toggle('over', t === 'dragover'); if (t === 'drop') takeFiles(e.dataTransfer.files); });
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });
$('dlg').addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'lookForm') { const n = $('myName').value.trim(); if (n !== firstName()) { look.name = n; touch('me'); } $('dlg').close(); render(); return; } if (e.target.id === 'profForm') return saveProf(e.target.dataset.k); const k = e.target.dataset.k, num = id => { const s = $(id).value.replace(/[^\d]/g, ''); return s ? +s : null; }; addCount(k, {fans: num('cFans'), fol: num('cFol'), src: 'Typed by you'}); $('dlg').close(); render(); });
async function save(filename, data) { const d = await window.claude?.use('downloads'); if (!d) return toast('Downloads are not available in this view.'); try { await d.save({filename, data: new Blob([data], {type: filename.endsWith('csv') ? 'text/csv' : 'application/json'})}); } catch { toast('The file was not saved.'); } }
$('exportBtn').onclick = () => save('feed-cleanser-backup.json', JSON.stringify(packed()));
$('restore').onchange = async e => { try { const b = JSON.parse(await e.target.files[0].text()); if (b.app !== 'feed-cleanser') throw 0; await keepPoint('Before a restore'); applyBackup(b); go('mix'); toast('Backup restored'); } catch { toast('That is not a Feed Cleanser backup.'); } e.target.value = ''; };
$('wipeBtn').onclick = () => sheet('<div class="stack"><h2 id="dlgT">Delete everything?</h2><p>This removes your accounts, decisions, topics and numbers from this app. It cannot be undone, and your social accounts are not touched.</p><div class="row"><button class="btn bad" data-act="wipe">Delete everything</button><button class="btn ghost" data-act="close">Cancel</button></div></div>');
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (ui.view === 'insights') renderInsights(); beads(); }, 200); });
addEventListener('claude:export', e => e.detail.setRows('#rows', deck(groups()).map(a => ({Name: nameOf(a), Username: a.h, Platform: PLATFORMS[a.p].name, Topics: (a.t || []).join(', '), Verdict: LABEL[J(a).v], Why: J(a).why, Link: PLATFORMS[a.p].url(a.h)}))));

// ---------- Start ----------
try { const l = JSON.parse(localStorage.getItem('fc-look')); if (l) look = {...look, ...l}; } catch {}
applyLook(); try { const k = sessionStorage.getItem('fc-plat'); if (k === 'all' || PLATFORMS[k]) ui.plat = k; } catch {}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ui, say: $('say').value, paste: $('paste').value}));
const start = d => { if (d?.ui) { ui = {...ui, ...d.ui}; $('say').value = d.say || ''; $('paste').value = d.paste || ''; } const v = viewOf(); if (VIEWS.includes(v)) ui.view = v; render(); };
hot?.ready ? hot.ready(start) : start(hot?.data);
(async () => { sample = await window.claude?.use('sample') || null; if (sample) limits = await sample.limits().catch(() => null); bar(); })();
(async () => {
  const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]), id = await user?.id();
  me = await user?.me?.() || {}; greet(); if (!db || !id) return showSaved();
  store = db.collection('data/users/' + id);
  store.onSnapshot(s => { if (s.metadata.fromCache && !loaded && !s.docs.length) return; const first = !loaded; if (!s.metadata.fromCache) loaded = true; const fresh = loadDocs(s.docs), left = s.metadata.stash; if (left) for (const k in left) { adopt(k, left[k].mine); lastSaved[k] = left[k].base; dirty.add(k); } if (fresh || left || first) { dials.order = null; if (!document.activeElement?.matches('input,textarea,select')) render(); } showSaved(!loaded); if (first && loaded && !demo && Date.now() - (points[0]?.at || 0) > 6048e5) setTimeout(() => keepPoint('Weekly copy'), 4000); if (loaded && dirty.size) { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 300); } }, () => { store = null; showSaved(); });
})();
}
