'use strict';
// The new design. data.js holds the list and saves it, bubbles.js moves things, and this file draws the screens.
const i = (n, c = '') => `<svg${c ? ` class="${c}"` : ''} aria-hidden="true"><use href="new/icons.svg#${n}"/></svg>`;
const LOGO = {ig: 'instagram-logo', tt: 'tiktok-logo', x: 'x-logo', th: 'threads-logo', yt: 'youtube-logo'},
  logo = p => i(LOGO[p]);
const SHORT = {
    'Data & analytics': 'Data',
    'Other sports': 'Sports',
    'Comedy & memes': 'Comedy',
    'Art & design': 'Design',
    'Fashion & beauty': 'Fashion',
    'Shopping & promos': 'Shopping',
    Technology: 'Tech',
    Programming: 'Code',
    Photography: 'Photos',
    'Not read yet': 'Not read',
  },
  short = t => SHORT[t] || t;
const initials = a => esc([...nameOf(a).replace(/[^\p{L}\d]/gu, '')].slice(0, 2).join('') || '?');
const mark = a => `<span class="av ${J(a).v === 'off' ? 'off' : ''}" aria-hidden="true">${initials(a)}</span>`;
const url = a => PLATFORMS[a.p].url(encodeURIComponent(a.h));
const S = {q: '', sel: null, tab: 'home', topic: '', pile: 'review', shown: 40, panel: null, dials: 8};
let pend = null,
  waiting = null;

const proofOf = a => (a.s === 'wiki' ? `Public record: ${(a.w || 'official account').toLowerCase()}` : EVIDENCE[evidenceOf(a)][0]);

// ---------- What the copied data code asks the page to do ----------
function toast(text, back) {
  undo = back || null;
  const t = $('toast');
  t.hidden = true;
  void t.offsetWidth;
  t.innerHTML = `<span>${esc(text)}</span>${back ? '<button data-a="undo">Undo</button>' : ''}`;
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => (t.hidden = true), back ? 6000 : 3800);
}
let toastT;
function showSaved(err) {
  const el = $('saved');
  if (el)
    el.textContent = tr(
      !store
        ? 'Not signed in, so nothing is saved.'
        : err || failing || !navigator.onLine
          ? 'Offline. Changes are kept here and saved later.'
          : dirty.size || saving
            ? 'Saving'
            : demo
              ? 'Sample accounts. Import to begin.'
              : `${plural(acc.size, 'account')} saved to your account`,
    );
}
const isDark = () => look.theme === 'dark' || (look.theme !== 'light' && night.matches),
  night = matchMedia('(prefers-color-scheme: dark)');
function applyLook() {
  const r = document.documentElement;
  look.theme === 'auto' ? delete r.dataset.look : (r.dataset.look = look.theme);
  document.querySelector('meta[name=theme-color]').content = isDark() ? '#0D0B14' : '#F0F2F5';
  try {
    localStorage.setItem('fc-look', JSON.stringify({theme: look.theme}));
  } catch {}
}
night.addEventListener('change', () => {
  applyLook();
  render();
});
function bar(msg) {
  if (msg) toast(msg);
  readPill();
}
function go(v) {
  tab({mix: 'home', follow: 'discover'}[v] || v);
}
function render() {
  // An app that was taken away, here or on another device, is no longer the one being looked at.
  if (ui.plat !== 'all' && !apps().includes(ui.plat)) ui.plat = 'all';
  ({home, clean, discover, insights, import: bring})[S.tab]();
  tabs();
  showSaved();
  if (S.panel?.redraw) S.panel.redraw();
}

// ---------- Moving between screens ----------
const TABS = [
  ['home', 'house', 'Home'],
  ['clean', 'cards', 'Clean'],
  ['discover', 'compass', 'Discover'],
  ['insights', 'chart-bar', 'Insights'],
];
$('tabs').innerHTML =
  `<div class="dock glass"><i class="pill"></i>${TABS.map(([k, ic, n]) => `<button data-a="tab" data-k="${k}">${i(ic)}<span>${n}</span></button>`).join('')}</div><button class="plus round glass" data-a="tab" data-k="import" aria-label="Import">${i('plus-b')}<span>Import</span></button>`;
function tabs() {
  const at = TABS.findIndex(t => t[0] === S.tab),
    pill = $('tabs').querySelector('.pill'),
    n = pendingList().length;
  pill.style.translate = `${Math.max(0, at) * 100}% 0`;
  pill.style.opacity = at < 0 ? 0 : 1;
  for (const b of $('tabs').querySelectorAll('[data-k]')) {
    const on = b.dataset.k === S.tab;
    on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    const t = TABS.find(t => t[0] === b.dataset.k);
    if (t) b.querySelector('use').setAttribute('href', `new/icons.svg#${t[1]}${on ? '-f' : ''}`);
  }
  const c = $('tabs').querySelector('[data-k=clean]');
  let d = c.querySelector('.dot');
  if (n && !d) {
    d = document.createElement('i');
    d.className = 'dot';
    c.append(d);
  }
  if (d) {
    d.hidden = !n;
    d.textContent = n > 99 ? '99+' : n;
  }
  c.setAttribute('aria-label', n ? `Clean, ${n} to review` : 'Clean');
}
function tab(k) {
  ui.view = k;
  const same = S.tab === k;
  S.tab = k;
  $('app').dataset.tab = k;
  for (const v of ['home', 'clean', 'discover', 'insights', 'import']) {
    const el = $(v);
    el.hidden = v !== k;
    el.classList.toggle('in', v === k && !same);
  }
  render();
  if (!same) $(k).scrollTop = 0;
  for (const f of [homeField, gapField]) if (f) f.on = f.view === k && !S.panel;
}
// Opens a full screen from the place that was tapped, like a bubble growing to fill the phone.
function openPanel(p, from) {
  const el = $('panel');
  S.panel = p;
  $('toast').hidden = true;
  $('app').dataset.panel = p.name;
  el.hidden = false;
  el.dataset.name = p.name;
  p.draw(el);
  for (const f of [homeField, gapField]) if (f) f.on = false;
  $('tabs').inert = $(S.tab).inert = true;
  if (!CALM.matches) {
    const w = el.clientWidth,
      h = el.clientHeight,
      x = from?.x ?? w / 2,
      y = from?.y ?? h * 0.55,
      R = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    p.from = {x, y, r: from?.r || 20};
    el.animate(
      {clipPath: [`circle(${p.from.r}px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`]},
      {duration: 520, easing: 'cubic-bezier(.3,.7,.1,1)'},
    );
  }
  el.querySelector('button')?.focus({preventScroll: true});
}
function closePanel() {
  const p = S.panel,
    el = $('panel');
  if (!p) return;
  S.panel = null;
  delete $('app').dataset.panel;
  $('tabs').inert = $(S.tab).inert = false;
  p.closed?.();
  render();
  for (const f of [homeField, gapField]) if (f) f.on = f.view === S.tab;
  const end = () => {
    if (!S.panel) {
      el.hidden = true;
      el.innerHTML = '';
    }
  };
  if (CALM.matches || !p.from) return end();
  const w = el.clientWidth,
    h = el.clientHeight,
    {x, y, r} = p.from,
    R = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  el.animate(
    {clipPath: [`circle(${R}px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`], opacity: [1, 1, 0]},
    {duration: 380, easing: 'cubic-bezier(.5,0,.2,1)'},
  ).onfinish = end;
}
const centre = (el, inside = $('app')) => {
  const a = el.getBoundingClientRect(),
    b = inside.getBoundingClientRect();
  return {x: a.x + a.width / 2 - b.x, y: a.y + a.height / 2 - b.y, r: a.width / 2};
};
function sheet(html, o = {}) {
  const d = $('dlg');
  d.className = '';
  d.onclose = o.closed || null;
  d.innerHTML = `<div class="grab" aria-hidden="true"></div><div class="sheet" tabindex="-1" autofocus ${o.id ? `data-id="${esc(o.id)}"` : ''}>${html}</div>`;
  if (!d.open) d.showModal();
  FC_LOCK.raise();
  d.scrollTop = 0;
}
function shut() {
  const d = $('dlg');
  if (!d.open || d.className) return;
  if (CALM.matches) return d.close();
  d.className = 'bye';
  setTimeout(() => {
    d.close();
    d.className = '';
  }, 210);
}

// ---------- Home: what you follow ----------
let homeField, gapField;
const platRow = () =>
  `<div class="plats" role="group" aria-label="Platform"><i class="bead"></i>${[['all', 'squares-four', 'All platforms'], ...apps().map(k => [k, LOGO[k], PLATFORMS[k].name])].map(([k, ic, n]) => `<button data-a="plat" data-k="${k}" aria-label="${n}" aria-pressed="${ui.plat === k}">${i(ic)}</button>`).join('')}</div>`;
const bead = el => {
  const at = ['all', ...apps()].indexOf(ui.plat),
    b = el.querySelector('.bead');
  b.style.translate = `${14 + at * 46}px 0`;
  for (const x of el.querySelectorAll('.plats button')) x.setAttribute('aria-pressed', x.dataset.k === ui.plat);
};
function home() {
  const el = $('home');
  if (!homeField) {
    el.innerHTML = `<div class="head"><div id="hTop" aria-live="polite"></div><div class="pair" id="hBtns"></div></div>${platRow()}<p class="legend" id="hKey"><span><i class="fits"></i>Fits ${i('arrow-up-b')}</span><span><i></i>Neutral</span><span><i class="off"></i>Off-topic ${i('arrow-down-b')}</span></p><div class="field" id="hField"></div><div id="hPill"></div>`;
    homeField = new Field($('hField'), tapHome, {slip: 0});
    homeField.view = 'home';
    homeField.floor = 84;
    homeField.on = S.tab === 'home';
  }
  const l = following().filter(a => a.d !== 'done'),
    n = T(l);
  if (S.topic && !l.some(a => inTopic(a, S.topic))) S.topic = '';
  const mine = S.topic ? l.filter(a => inTopic(a, S.topic)) : null;
  $('hTop').innerHTML = mine
    ? `<h1 class="word">${esc(short(S.topic))}</h1><p>${mine.length > 22 ? `22 of ${fmt(mine.length)} shown` : plural(mine.length, 'account')}</p>`
    : `<h1>${n.enough ? n.score + '%' : fmt(l.length)}</h1><p>${n.enough ? '<button data-a="score" class="why">' + (demo ? 'of these sample accounts fit you' : 'of who you follow fits you') + i('question') + '</button>' : l.length ? 'accounts followed' : 'Import to begin'}</p>`;
  $('hBtns').innerHTML = mine
    ? `<button class="round glass" data-a="untopic" aria-label="All topics">${i('x')}</button>`
    : `<button class="round glass" data-a="theme" aria-label="${isDark() ? 'Light mode' : 'Dark mode'}">${i(isDark() ? 'moon' : 'sun')}</button><button class="round glass" data-a="profile" aria-label="Profile">${i(store ? 'user-f' : 'user')}</button>`;
  // The row shows only the chosen apps, so it is drawn again when they change.
  const row = el.querySelector('.plats');
  if (row.dataset.of !== apps().join()) {
    row.outerHTML = platRow();
    el.querySelector('.plats').dataset.of = apps().join();
  }
  bead(el);
  $('hKey').hidden = !l.some(a => a.c > 1);
  homeField.set(mine ? accountNodes(mine) : topicNodes(l), S.tapAt);
  S.tapAt = null;
  readPill();
}
// An account counts under each of its topics, here and in Discover. People you know and unclear accounts are not topics.
const inTopic = (a, t) => a.k !== 'person' && a.c > 1 && !!a.t?.includes(t) && !['queue', 'done'].includes(a.d);
function topicNodes(l) {
  const by = new Map();
  for (const a of l)
    if (a.k !== 'person' && a.c > 1 && !['queue', 'done'].includes(a.d)) for (const t of a.t || []) by.set(t, (by.get(t) || 0) + 1);
  let g = [...by]
      .map(([t, n]) => ({t, n, kind: taste.w[t] < 0 ? 'off' : taste.w[t] > 0 ? 'fits' : 'neutral'}))
      .sort((a, b) => Math.abs(taste.w[b.t] || 0) - Math.abs(taste.w[a.t] || 0) || b.n - a.n)
      .slice(0, 13),
    un = sortLeft();
  const n = pendingList().length,
    order = [...g.filter(x => x.kind === 'off'), ...g.filter(x => x.kind !== 'off')];
  return [
    ...(n ? [{id: 'go', kind: 'action', weight: 1, label: `Clean, ${n} to review`, html: `${i('play-f')}<span>Clean</span>`}] : []),
    ...(un > 0
      ? [
          {
            id: 'sort',
            kind: 'action',
            r: 46,
            weight: 1,
            label: `Sort, ${un} unclear`,
            html: `<b>${fmt(un)}</b><span>Sort</span>`,
            tone: 'sort',
          },
        ]
      : []),
    ...order.map(x => ({
      id: 't:' + x.t,
      kind: x.kind,
      weight: x.n,
      label: `${x.t}, ${plural(x.n, 'account')}${x.kind === 'off' ? ', off-topic' : x.kind === 'fits' ? ', fits' : ''}`,
      html: `${x.kind === 'off' ? i('arrow-down-b', 'way') : x.kind === 'fits' ? i('arrow-up-b', 'way') : ''}<b>${fmt(x.n)}</b><span>${esc(short(x.t))}</span>`,
    })),
  ];
}
const accountNodes = l =>
  l.slice(0, 22).map(a => ({
    id: idOf(a.p, a.h),
    kind: J(a).v === 'off' ? 'off' : J(a).v === 'fits' ? 'fits' : 'neutral',
    weight: 1,
    label: `${nameOf(a)}, ${PLATFORMS[a.p].name}`,
    html: `<b>${initials(a)}</b><span>${esc(nameOf(a))}</span>`,
  }));
function tapHome(id, at) {
  if (id === 'sort') return sortPanel({...at, y: at.y + $('hField').offsetTop});
  if (id === 'go') return session('go', {...at, y: at.y + $('hField').offsetTop});
  if (id.startsWith('t:')) {
    S.topic = id.slice(2);
    S.tapAt = at;
    return home();
  }
  accountSheet(id);
}
// Accounts the AI has not read yet. Says what leaves the phone before anything does.
function readPill() {
  const el = $('hPill');
  if (!el) return;
  const u = unreadList().length,
    w = waitingFor(),
    due = ytDue(),
    pill = (a, html, more = '') => `<button class="pillbar glass" data-a="${a}" ${more}>${html}</button>`,
    refresh = () => pill('ytgo', i('youtube-logo') + 'Refresh YouTube');
  let html = '';
  if (reading)
    html = pill(
      'stop',
      `<i class="bar" style="width:${(reading.n * 100) / reading.total}%"></i>${i('sparkle')}${fmt(reading.n)} of ${fmt(reading.total)}${i('stop')}`,
      'aria-label="Stop reading"',
    );
  else if (S.topic) html = '';
  else if (w && (demo || !u)) html = pill('gotfile', `${i('hourglass')}${PLATFORMS[w.p].name} file ready?`);
  else if (store && loaded && demo) html = pill('guide', i('compass') + 'Set up');
  else if (due === 'gone') html = refresh();
  else if (u) html = pill('readask', `${i('sparkle')}${fmt(u)} to read`);
  else if (due) html = refresh();
  el.innerHTML = html;
}
const readAsk = () => {
  const u = unreadList().length;
  sheet(
    sample
      ? `<h2 id="dlgT">Read ${plural(u, 'account')}?</h2><p class="q">Public records are checked first, on this phone. For the rest, usernames and display names go to Groq, the AI service. Nothing else is sent.${unreadList().some(a => a.p === 'yt') ? ' For YouTube, only the channel name goes.' : ''}</p><button class="cta" data-a="read">${i('sparkle-b')}Read them</button>`
      : `<h2 id="dlgT">${plural(u, 'account')} to read</h2><p class="q">Sign in to have the AI read them.</p><button class="cta" data-a="signin">Sign in</button>`,
  );
};

// ---------- Clean ----------
const row = (a, side) =>
  `<div class="item" data-id="${esc(idOf(a.p, a.h))}">${S.sel && side ? `<button class="tick" data-a="tick" aria-pressed="${S.sel.has(idOf(a.p, a.h))}" aria-label="Select ${esc(nameOf(a))}">${i('check-b')}</button>` : mark(a)}<button class="t" data-a="open" style="text-align:left"><b>${esc(nameOf(a))}</b><span class="q">${logo(a.p)}${esc(underOf(a))}${quiet(a) ? ' · quiet' : a.e ? ` · ${fmt(a.e.n)} ♥` : ''}</span></button>${S.sel ? '' : side}</div>`;
const PILES = {
  review: ['cards', 'To review', 'Review'],
  queue: ['user-minus', 'To unfollow', 'Queue'],
  done: ['check', 'Unfollowed', 'Done'],
  kept: ['heart', 'Kept', 'Kept'],
};
const slide = (keys, on, act, html) =>
  `<div class="seg" role="group"><i class="pill" style="width:calc((100% - 6px)/${keys.length});translate:${keys.indexOf(on) * 100}% 0"></i>${keys.map(k => `<button data-a="${act}" data-k="${k}" aria-pressed="${k === on}" ${html(k)}</button>`).join('')}</div>`;
function clean() {
  const g = groups(),
    rev = pendingList().map(id => acc.get(id)),
    L = {review: rev, queue: g.queue, done: g.done, kept: g.kept},
    every = S.q ? following() : L[S.pile],
    l = S.q ? every.filter(a => (underOf(a) + ' ' + (a.n || '') + ' ' + (a.t || []).join(' ')).toLowerCase().includes(S.q)) : every,
    c = $('clean');
  S.list = l;
  const side = {
    review: `<button class="round" data-a="queue" aria-label="Queue to unfollow">${i('user-minus')}</button><button class="round" data-a="keep" aria-label="Keep">${i('heart')}</button>`,
    queue: `<button class="round" data-a="back" aria-label="Put back">${i('arrow-counter-clockwise')}</button><button class="round" data-a="visit" data-k="unfollow" aria-label="Open profile to unfollow" style="color:var(--tint)">${i('arrow-up-right-b')}</button>`,
    done: `<button class="round" data-a="back" aria-label="Back to the queue">${i('arrow-counter-clockwise')}</button>`,
    kept: `<button class="round" data-a="back" aria-label="Back to review">${i('arrow-counter-clockwise')}</button>`,
  }[S.pile];
  const html = `<div class="scroll"><div class="head"><div><h1>${fmt(l.length)}</h1><p>${S.q ? 'found' : PILES[S.pile][1].toLowerCase()}</p></div><div class="pair">${l.length && (S.pile === 'review' || S.q) ? `<button class="round glass" data-a="select" aria-label="${S.sel ? 'Stop selecting' : 'Select several'}" aria-pressed="${!!S.sel}">${i(S.sel ? 'x' : 'list-plus')}</button>` : ''}${S.pile === 'review' && l.length && !S.q && !S.sel ? `<button class="solid begin" data-a="start">${i('cards')}Start</button>` : ''}</div></div>
  <label class="find">${i('magnifying-glass')}<input id="q" type="search" value="${esc(S.q)}" placeholder="Name or topic" aria-label="Search the accounts you follow" autocomplete="off" enterkeyhint="search"></label>
  ${platRow().replace('class="plats"', 'class="plats" style="padding-inline:0"')}${slide(Object.keys(PILES), S.pile, 'pile', k => `aria-label="${PILES[k][1]}, ${L[k].length}"><span class="sg">${i(PILES[k][0])}${L[k].length > 999 ? Math.floor(L[k].length / 1000) + 'k' : L[k].length}</span><small>${PILES[k][2]}</small>`).replace('class="seg"', 'class="seg tall"')}
  ${
    l.length
      ? `<div class="box">${l
          .slice(0, S.shown)
          .map(a => row(a, side))
          .join('')}</div>${l.length > S.shown ? `<button class="link" data-a="more" style="width:100%">More</button>` : ''}`
      : `<div class="empty">${i(S.pile === 'review' ? 'check' : 'tray')}<b>${S.pile === 'review' ? 'All reviewed' : 'Nothing here yet'}</b></div>`
  }
  ${S.sel ? `<div class="selbar glass"><button class="act" data-a="selall">${i('check')}All ${fmt(l.length)}</button><button class="act" data-a="selkeep">${i('heart')}Keep</button><button class="act main" data-a="selqueue" aria-label="Queue ${S.sel.size}">${i('user-minus-b')}</button></div>` : ''}
  ${S.pile === 'queue' && l.length && !S.q ? '<p class="q s" style="margin:12px 14px">Open each one, unfollow there, and come back. You will be asked how it went.</p>' : ''}<div class="pad"></div></div>`;
  const y = c.scrollTop,
    was = c.querySelector('.seg .pill')?.style.translate;
  const typing = document.activeElement?.id === 'q' && document.activeElement.selectionStart;
  c.innerHTML = html;
  c.scrollTop = y;
  if (typing !== false && typing != null) {
    $('q').focus({preventScroll: true});
    $('q').setSelectionRange(typing, typing);
  }
  bead(c);
  c.querySelector('.bead').style.marginLeft = '-12px';
  const p = c.querySelector('.seg .pill');
  if (was && was !== p.style.translate) {
    const to = p.style.translate;
    p.style.translate = was;
    void p.offsetWidth;
    p.style.translate = to;
  }
}
// Protected accounts and people you know are never queued in bulk.
const selIds = k =>
  [...S.sel].filter(id => {
    const a = acc.get(id);
    return a && a.d !== k && (k !== 'queue' || (!a.pr && a.k !== 'person'));
  });
function selAsk(k) {
  const n = selIds(k).length,
    out = S.sel.size - n;
  if (!n) return toast(S.sel.size ? 'Those stay as they are' : 'Select some first');
  sheet(
    `<h2 id="dlgT">${k === 'queue' ? 'Queue' : 'Keep'} ${plural(n, 'account')}?</h2><p class="q">${k === 'queue' ? 'They wait in your queue until you unfollow them yourself.' : 'They leave the review list.'}${out > 0 ? ` ${fmt(out)} left out: already done, protected or people you know.` : ''}</p><div class="two"><button class="cta plain" data-a="shut">Cancel</button><button class="cta" data-a="seldo" data-k="${k}">${k === 'queue' ? 'Queue' : 'Keep'}</button></div>`,
  );
}
document.addEventListener('input', e => {
  if (e.target.id === 'q') {
    S.q = e.target.value.trim().toLowerCase();
    S.shown = 40;
    clean();
  }
});
// One account at a time. The session is saved, so it carries on after a reload or on another device.
function session(kind, from) {
  if (!runOpen() || taste.run.plat !== ui.plat) {
    const ids = pendingList().slice(0, 10);
    if (!ids.length) return toast('Nothing to review');
    taste.run = {kind: 'quick', plat: ui.plat, ids, res: {}, left: null};
    saveRun();
  }
  const r = taste.run,
    log = [];
  openPanel(
    {
      name: 'session',
      draw(el) {
        el.innerHTML = `<div class="ptop"><button class="round glass" data-a="shutpanel" aria-label="Close">${i('x')}</button><div class="steps mid" role="img"></div><button class="round glass" id="sUndo" aria-label="Undo" disabled>${i('arrow-counter-clockwise')}</button></div>${taste.tips ? '' : '<p class="q s hint">Queue: unfollow later. Protect: never suggest it again.</p>'}<div class="stage"><div class="deck"></div>${stamp({queue: 'user-minus-b', keep: 'heart-b', protect: 'shield-check-b', skip: 'skip-forward-b'})}<div class="acts glass"></div></div>`;
        taste.tips = 1;
        saveRun();
        const left = () => r.ids.filter(id => !r.res[id] && canReview(acc.get(id))),
          steps = () => {
            const {seen, total} = runCount(),
              s = el.querySelector('.steps');
            s.setAttribute('aria-label', `${seen} of ${total} reviewed`);
            s.innerHTML = Array.from({length: total}, (_, k) => `<i class="${k < seen ? 'on' : ''}"></i>`).join('');
          };
        const paint = () => {
          steps();
          $('sUndo').disabled = !log.length;
          const a = acc.get(deck?.ids[0] ?? left()[0]),
            b = el.querySelector('.acts');
          if (!a) return;
          b.className = 'acts glass' + (J(a).v === 'off' ? '' : ' on-calm');
          b.innerHTML = [
            ['queue', 'user-minus-b', 'Queue'],
            ['skip', 'skip-forward-b', 'Skip'],
            ['protect', 'shield-check-b', 'Protect'],
            ['topic', 'tag', 'Topic'],
            ['keep', 'heart-b', 'Keep'],
          ]
            .map(([k, ic, n]) => `<button class="act" data-m="${k}">${i(ic)}${n}</button>`)
            .join('');
        };
        let deck = null;
        const start = () => {
          deck = new Deck(el.querySelector('.deck'), {
            ids: left(),
            card: id => cleanCard(acc.get(id)),
            moves: {left: 'queue', right: 'keep', up: 'protect', down: 'skip'},
            empty: () => fin(el, r),
            done(id, k) {
              const a = acc.get(id),
                edit = {
                  queue: a => {
                    a.d = 'queue';
                  },
                  keep: a => {
                    a.d = 'keep';
                  },
                  protect: a => {
                    a.pr = 1;
                    if (a.d === 'queue') a.d = '';
                  },
                  skip: null,
                }[k];
              runStep(id, k, () => {
                undo = null;
                if (edit) {
                  const was = {d: a.d, pr: a.pr};
                  edit(a);
                  touchAcc(id);
                  undo = () => {
                    for (const f in was) was[f] === undefined ? delete a[f] : (a[f] = was[f]);
                    touchAcc(id);
                  };
                } else {
                  ui.skip = [...ui.skip.filter(x => x !== id), id];
                }
              });
              log.push(undo);
              setTimeout(paint);
            },
          });
          paint();
        };
        this.redraw = () => {
          if (!deck?.busy && el.querySelector('.deck')) {
            const a = deck?.ids[0];
            if (a && el.querySelector('.top')) el.querySelector('.top').innerHTML = cleanCard(acc.get(a));
            paint();
          }
        };
        el.querySelector('.acts').onclick = e => {
          const m = e.target.closest('[data-m]')?.dataset.m;
          if (m === 'topic') topicSheet(deck.ids[0]);
          else if (m) deck.go(m);
        };
        $('sUndo').onclick = () => {
          if (deck.busy) return;
          log.pop()?.();
          start();
        };
        this.key = e => {
          const k = {ArrowLeft: 'queue', ArrowRight: 'keep', ArrowUp: 'protect', ArrowDown: 'skip'}[e.key];
          if (k) {
            e.preventDefault();
            deck.go(k);
          }
        };
        start();
      },
    },
    from,
  );
}
const stamp = m =>
  `<div class="stamp" aria-hidden="true">${Object.entries(m)
    .map(([k, ic]) => i(ic, k))
    .join('')}</div>`;
// The main topic gives a card its icon and pattern, so it is known at a glance. People and unclear accounts keep their initials.
const art = a => {
  const t = a.k === 'person' ? '' : a.t?.[0],
    ic = t && faceOf(t);
  return `<div class="art" data-f="${t ? patternOf(t) : 0}" aria-hidden="true"><i></i><i></i>${t ? `<s>${i(ic).repeat(6)}</s>` : ''}<i>${t ? i(ic) : initials(a)}</i><u></u><u></u><u></u></div>`;
};
// Why this account is up for review, in the person's own terms.
function because(a) {
  const up = (a.t || []).filter(t => taste.w[t] > 0),
    down = (a.t || []).filter(t => taste.w[t] < 0);
  if (up.length && down.length) return `You want more ${up[0]}, but less ${down[0]}`;
  if (down.length) return `You want less ${down[0]}`;
  if (quiet(a)) return 'You never react to it';
  return up.length ? `You want more ${up[0]}` : '';
}
function cleanCard(a) {
  if (!a) return '';
  const j = J(a),
    sure = evidenceOf(a);
  return `<div class="face ${j.v === 'off' ? '' : 'calm'}">${art(a)}<div class="low"><h2>${esc(nameOf(a))}</h2><span class="at">${logo(a.p)}${esc(underOf(a))}${a.b ? ' · follows you' : ''}</span>${because(a) ? `<p class="because">${esc(because(a))}</p>` : ''}${a.y ? `<p>${esc(a.y)}</p>` : ''}<p class="src">${esc(proofOf(a))}</p><div class="chips">${(a.t || []).map(t => `<span class="chip">${taste.w[t] < 0 ? i('arrow-down-b') : taste.w[t] > 0 ? i('arrow-up-b') : ''}${esc(t)}</span>`).join('')}${a.s === 'wiki' ? `<span class="chip">${i('shield-check')}${esc(a.w || 'Official')}</span>` : ''}${reacts(a) ? `<span class="chip">${i('heart')}${esc(reacts(a))}</span>` : ''}${sure === 'hint' ? '' : j.v === 'unsure' && !a.t?.length ? `<span class="chip">${i('question')}Unclear</span>` : ''}</div></div></div>`;
}
function fin(el, r) {
  const n = k => Object.values(r.res).filter(x => x === k).length,
    more = pendingList().filter(id => !r.res[id]).length;
  el.querySelector('.stage').innerHTML = `<div class="fin"><div class="ok">${i('check-b')}</div><h1>Done</h1><div class="sums">${[
    ['queue', 'user-minus', 'queued'],
    ['keep', 'heart', 'kept'],
    ['protect', 'shield-check', 'protected'],
    ['skip', 'skip-forward', 'skipped'],
  ]
    .filter(x => n(x[0]))
    .map(([k, ic, w]) => `<span aria-label="${n(k)} ${w}">${i(ic)}<b>${n(k)}</b></span>`)
    .join(
      '',
    )}</div><p class="q">Nothing has changed on any platform yet.</p>${n('queue') ? `<button class="cta" data-a="toqueue">${i('arrow-up-right-b')}Unfollow ${n('queue')}</button>` : ''}${more ? `<button class="cta plain" data-a="again">Next ${Math.min(10, more)}</button>` : ''}</div>`;
  el.querySelector('.steps').innerHTML = '<i class="on"></i>';
  $('sUndo').disabled = true;
}

// ---------- Discover: what is missing ----------
// Home shows what you follow. Here every topic you want more of is a glass bubble, filled as far as you already follow it.
const EXAMPLES = `AI|ig|tiny.model.lab|Tiny Model Lab|Small language models, shown step by step
AI|x|prompt_ledger|Prompt Ledger|What worked, what failed, and why
AI|tt|swahili.ai.class|Swahili AI Class|AI lessons in Swahili, two minutes each
Technology|tt|fix.it.farida|Fix It Farida|Phone and laptop repairs in Swahili
Technology|ig|cable.cupboard|Cable Cupboard|Old hardware, explained
Books|th|ferry.reads|Ferry Reads|Short novels for short trips
Books|ig|margin.notes.tz|Margin Notes TZ|Readers share one marked page a week
Data & analytics|x|honest_axis|Honest Axis|Charts redrawn without the tricks
Data & analytics|ig|clinic.dashboards|Clinic Dashboards|Health data made readable
Football|tt|tanga.touchline|Tanga Touchline|Local match days, pitch side
Football|x|second_ball|Second Ball|What happens after the first header`
  .split('\n')
  .map(l => {
    const [t, p, h, n, y] = l.split('|');
    return {p, h, n, y, t: [t], eg: 1, ...(h === 'second_ball' && {s: 'plan'})};
  });
const tips = () => (demo ? [...EXAMPLES, ...sugs] : sugs),
  offs = new Map(),
  tipId = s => 's:' + s.p + ':' + s.h,
  tipOf = id => tips().find(s => tipId(s) === id) || offs.get(id);
// Keeps a suggestion once the person has decided about it. Refused ones are remembered by name only.
function settle(s, k) {
  if (s.eg) {
    s.s = k;
    return;
  }
  if (k === 'no') {
    taste.no = [...new Set([...(taste.no || []), idOf(s.p, s.h)])].slice(-3000);
    if (sugs.includes(s)) s.s = 'no';
  } else {
    s.s = k;
    if (!sugs.includes(s)) {
      s.at = Date.now();
      sugs.push(s);
    }
  }
  touch('me');
}
const fresh = t => {
    const ai = tips()
        .filter(s => !s.s && (!t || s.t?.includes(t)))
        .reverse(),
      of = demo || !t ? [] : officials(t);
    for (const s of of) offs.set(tipId(s), s);
    const near = home0() ? of.filter(s => s.z) : [];
    return [...near, ...ai, ...of.filter(s => !near.includes(s))];
  },
  planned = () => tips().filter(s => s.s === 'plan');
function gaps() {
  const l = following('all').filter(a => !['queue', 'done'].includes(a.d)),
    n = topicsAll()
      .filter(t => taste.w[t] > 0)
      .map(t => ({t, n: l.filter(a => a.t?.includes(t)).length})),
    top = Math.max(1, ...n.map(x => x.n));
  return n.map(x => ({...x, full: x.n ? 0.1 + (0.72 * x.n) / top : 0})).sort((a, b) => a.n - b.n);
}
function discover() {
  const el = $('discover'),
    g = gaps(),
    saved = planned().length;
  if (!gapField) {
    el.innerHTML = `<div class="head"><div><h1 class="word">Discover</h1><p id="dSub"></p></div><div class="pair" id="dBtns"></div></div><div class="field" id="dField"></div><form class="ask glass" id="askForm">${i('sparkle')}<input id="askX" maxlength="80" placeholder="Swahili data tutorials" aria-label="Describe accounts to find" autocomplete="off" enterkeyhint="search"><button class="round solid" aria-label="Find">${i('magnifying-glass')}</button></form>`;
    gapField = new Field(
      $('dField'),
      (id, at) => (id === 'add' ? topicsSheet() : gap(id.slice(2), {...at, y: at.y + $('dField').offsetTop})),
      {fill: 0.5, small: 36, big: 0.27, most: 100, home: 0.5, tuck: 0, pull: 1.1},
    );
    gapField.view = 'discover';
    gapField.floor = 138;
    gapField.on = S.tab === 'discover';
    $('askForm').onsubmit = e => {
      e.preventDefault();
      const x = $('askX').value.trim();
      if (!x) return $('askX').focus();
      $('askX').blur();
      gap('', centre($('askForm')), x);
    };
  }
  $('dSub').textContent = g.length ? 'Emptier means you follow fewer' : 'Choose what you want more of';
  $('dBtns').innerHTML =
    `<button class="round glass" data-a="topics" aria-label="Choose topics">${i('tag')}</button><button class="round glass" data-a="saved" aria-label="Saved to follow, ${saved}">${i(saved ? 'bookmark-simple-f' : 'bookmark-simple')}${saved ? `<i class="dot">${saved}</i>` : ''}</button>`;
  const most = Math.max(1, ...g.map(x => x.n)),
    show = g.slice(0, 11);
  gapField.set([
    ...show.map((x, k) => ({
      id: 'g:' + x.t,
      kind: 'gap' + (k ? '' : ' light'),
      weight: k ? (1.7 - x.n / most) ** 1.5 : 1.7 ** 1.5 * 1.1,
      level: x.full,
      label: `${x.t}, you follow ${x.n}`,
      html: `<span class="liq"><i></i><i></i></span><b>${fmt(x.n)}</b><span>${esc(short(x.t))}</span>`,
    })),
    {id: 'add', kind: 'add neutral', weight: 0.3, label: 'Add a topic', html: i('plus-b')},
  ]);
}
// One topic, or one request in the person's own words.
function gap(t, from, ask = '') {
  const st = {p: [ui.plat, ...apps()].find(p => p !== 'all' && p !== 'yt') || '', busy: false, note: ''};
  let deck = null,
    mine = ask ? [] : null;
  const list = () => {
    const l = mine ? mine.map(tipOf).filter(s => s && !s.s) : fresh(t),
      f = st.first;
    return f ? [...l.filter(s => f.has(tipId(s))), ...l.filter(s => !f.has(tipId(s)))] : l;
  };
  openPanel(
    {
      name: 'gap',
      draw(el) {
        const level = () => gaps().find(x => x.t === t) || {n: 0, full: 0};
        el.innerHTML = `<div class="ptop"><div class="topicbar mid">${ask ? `<h1>${esc(ask)}</h1>` : `<div class="tank" id="tank" aria-hidden="true"><span class="liq"><i></i><i></i></span><b></b></div><div><h1>${esc(short(t))}</h1><p class="q s" id="tankN"></p></div>`}</div>${ask ? '' : `<button class="round glass" id="gFind" aria-label="Find more with the AI" ${st.p ? '' : 'hidden'}>${i('sparkle')}</button>`}<button class="round glass" data-a="shutpanel" aria-label="Close">${i('x')}</button></div><div class="stage"></div>`;
        const tank = () => {
          if (ask) return;
          const {n, full} = level();
          $('tank').querySelector('b').textContent = fmt(n);
          $('tankN').textContent = list().length ? plural(list().length, 'suggestion') : 'accounts followed';
          requestAnimationFrame(() => $('tank')?.style.setProperty('--l', full));
        };
        const stage = el.querySelector('.stage');
        const finder = () => {
          const fansLeft = ask ? 0 : [...acc.values()].filter(a => a.b && apps().includes(a.p) && !a.f && !a.c).length,
            back = ask
              ? []
              : [...acc.values()].filter(a => a.b && apps().includes(a.p) && !a.f && a.t?.includes(t) && J(a).v === 'fits').slice(0, 20);
          stage.innerHTML = `<div style="flex:1;overflow:auto;display:flex;flex-direction:column;gap:18px;justify-content:center;padding-block:16px">${
            st.busy
              ? `<div class="empty"><div class="dots" aria-hidden="true"><i></i><i></i><i></i></div><b>Looking</b></div>`
              : !st.p
                ? `<div class="empty">${i('youtube-logo')}<b>No YouTube suggestions yet</b><p class="q s">Add another app from the + button to find accounts there.</p></div>`
                : `<div class="empty" style="padding-block:8px">${i(st.note ? 'check' : 'compass')}<b>${st.note ? esc(st.note) : 'Find more accounts'}</b></div><div class="pp" role="group" aria-label="Platform">${apps()
                    .filter(k => k !== 'yt')
                    .map(k => [k, PLATFORMS[k]])
                    .map(([k, p]) => `<button data-p="${k}" aria-pressed="${k === st.p}"><span>${logo(k)}</span>${p.name}</button>`)
                    .join(
                      '',
                    )}</div>${sample ? `<button class="cta" data-f>${i('sparkle-b')}Find</button><p class="q s" style="text-align:center">Groq, the AI service, gets your topics, this platform, earlier suggestions${loved(t).length ? ` and ${loved(t).length} public ${loved(t).length === 1 ? 'account' : 'accounts'} you react to most` : ''}. Not your list.</p>` : `<button class="cta" data-a="signin">Sign in to find real accounts</button>`}`
          }
      ${back.length ? `<div class="sec" style="margin:0"><h2>Already follow you</h2><div class="box">${back.map(a => row(a, `<button class="round" data-a="visit" data-k="follow" aria-label="Open profile" style="color:var(--tint)">${i('arrow-up-right-b')}</button>`)).join('')}</div></div>` : ''}${sample && fansLeft ? `<button class="link" data-a="readfans">Read ${plural(fansLeft, 'follower')} for this</button>` : ''}</div>`;
        };
        stage.addEventListener('click', e => {
          const p = e.target.closest('[data-p]'),
            m = e.target.closest('[data-m]')?.dataset.m;
          if (p) {
            st.p = p.dataset.p;
            finder();
          } else if (e.target.closest('[data-f]')) find();
          else if (m === 'open') visit(deck.ids[0], 'follow');
          else if (m) deck.go(m);
        });
        const cards = () => {
          stage.innerHTML = `<div class="deck"></div>${stamp({no: 'x-b', plan: 'bookmark-simple-b'})}<div class="acts glass on-calm"><button class="act" data-m="no">${i('x-b')}No</button><button class="act main" data-m="open" aria-label="Open profile">${i('arrow-up-right-b')}</button><button class="act" data-m="plan">${i('bookmark-simple-b')}Save</button></div>`;
          deck = new Deck(stage.querySelector('.deck'), {
            ids: list().map(tipId),
            card: id => tipCard(tipOf(id)),
            moves: {left: 'no', right: 'plan'},
            empty: () => {
              deck = null;
              st.note = '';
              finder();
            },
            done(id, k) {
              const s = tipOf(id);
              settle(s, k);
              if (k === 'plan')
                toast('Saved', () => {
                  s.s = '';
                  touch('me');
                });
            },
          });
        };
        const find = async () => {
          // What leaves the phone is explained the first time. After that a request in your own words runs straight away.
          if (ask && !taste.okAsk) {
            taste.okAsk = 1;
            touch('me');
          }
          st.busy = true;
          finder();
          const got = await findAccounts(t, st.p, ask);
          if (S.panel !== me) return;
          st.busy = false;
          if (mine) mine.push(...got.ids);
          if (got.ids.length) st.first = new Set(got.ids);
          st.note = got.note;
          tank();
          got.ids.length || (!list().length && mine) ? (list().length ? cards() : finder()) : finder();
        };
        const me = S.panel;
        me.redraw = () => {
          tank();
          if (deck?.busy || st.busy) return;
          if (!deck && stage.querySelector('[data-f]')) return finder();
          if (list().length) {
            if (!deck || deck.ids[0] !== tipId(list()[0])) cards();
          } else finder();
        };
        me.filled = () => {
          const k = $('tank');
          if (k) {
            k.classList.remove('pulse');
            void k.offsetWidth;
            k.classList.add('pulse');
          }
        };
        me.key = e => {
          const k = {ArrowLeft: 'no', ArrowRight: 'plan'}[e.key];
          if (k && deck) {
            e.preventDefault();
            deck.go(k);
          }
        };
        if ($('gFind'))
          $('gFind').onclick = () => {
            if (st.busy) return;
            if (deck) {
              deck = null;
              st.note = '';
              finder();
            } else if (list().length) cards();
          };
        tank();
        list().length ? cards() : ask && taste.okAsk && sample && st.p ? find() : finder();
      },
    },
    from,
  );
}
// Shows who the person already follows that is most alike, so a suggestion never comes out of nowhere.
function tipCard(s) {
  if (!s) return '';
  const near = following('all')
    .filter(a => !['queue', 'done'].includes(a.d) && a.k !== 'person' && a.t?.some(t => s.t?.includes(t)))
    .sort(
      (a, b) =>
        (b.e?.n || 0) - (a.e?.n || 0) ||
        b.t.filter(t => s.t.includes(t)).length - a.t.filter(t => s.t.includes(t)).length ||
        (a.p === s.p ? -1 : 1),
    )
    .slice(0, 3);
  return `<div class="face calm">${art(s)}<div class="low"><h2>${esc(s.n || s.h)}</h2><span class="at">${logo(s.p)}${esc(s.h)}</span>${s.t?.find(t => taste.w[t] > 0) ? `<p class="because">${esc(`You want more ${s.t.find(t => taste.w[t] > 0)}`)}</p>` : ''}<p>${esc(s.y)}</p>${s.eg ? '' : `<div class="chips"><span class="chip">${s.ok ? i('shield-check') + 'Official account' : i('sparkle') + 'AI idea, not checked'}</span>${s.z ? '<span class="chip">Tanzania</span>' : ''}</div>`}${near.length ? `<div class="like"><span class="stackav">${near.map(mark).join('')}</span><span>Like ${esc(nameOf(near[0]))}${near.length > 1 ? ` and ${near.length - 1} more` : ''}</span></div>` : ''}</div></div>`;
}
// Up to three public accounts the person reacts to most in a topic. They make the AI's ideas much closer.
const loved = t =>
  t
    ? following('all')
        .filter(a => a.e && a.c === 3 && a.k !== 'person' && a.t?.includes(t) && J(a).v !== 'off')
        .sort((a, b) => b.e.n - a.e.n)
        .slice(0, 3)
        .map(a => a.h)
    : [];
async function findAccounts(t, p, x) {
  const less = topicsAll().filter(k => taste.w[k] < 0),
    seen = new Set([
      ...sugs.filter(s => s.p === p).map(s => s.h.toLowerCase()),
      ...[...acc.values()].filter(a => a.p === p && a.f && !demoRows.has(a)).map(a => a.h.toLowerCase()),
      ...(taste.no || []).filter(k => k.startsWith(p + ':')).map(k => k.slice(3)),
    ]),
    ids = [];
  try {
    const old = sugs
        .filter(s => s.p === p && (t ? s.t[0] === t : s.x === x))
        .map(s => s.h)
        .slice(-40),
      o = await sample.ask('suggest', {
        p,
        t: t || x.slice(0, 40),
        x: t ? (loved(t).length ? 'Similar to ' + loved(t).join(', ') : '') : x,
        less,
        old,
        topics: topicsAll(),
      });
    for (const s of Array.isArray(o) ? o : []) {
      const h = cleanHandle(String(s?.h || ''), p);
      if (!h || seen.has(h.toLowerCase())) continue;
      seen.add(h.toLowerCase());
      const ts = [...new Set([...(t ? [t] : []), ...(Array.isArray(s.t) ? s.t : []).filter(k => topicsAll().includes(k))])].slice(0, 2),
        r = {p, h, n: String(s.n || h).slice(0, 80), y: String(s.y || '').slice(0, 160), t: ts, u: '', at: Date.now(), ...(x && {x})};
      sugs.push(r);
      ids.push(tipId(r));
    }
    touch('me');
    return {ids, note: ids.length ? '' : 'Nothing new. Try another platform.'};
  } catch (e) {
    return {ids, note: say(e)};
  }
}
const savedSheet = () => {
  const l = planned().reverse();
  sheet(
    `<h2 id="dlgT">Saved</h2>${l.length ? `<div class="box">${l.map(s => `<div class="item" data-id="${esc(tipId(s))}"><span class="av" aria-hidden="true">${initials(s)}</span><span class="t"><b>${esc(s.n || s.h)}</b><span class="q">${logo(s.p)}${esc(s.h)}</span></span><button class="round" data-a="unsave" aria-label="Remove">${i('x')}</button><button class="round" data-a="visit" data-k="follow" aria-label="Open profile" style="color:var(--tint)">${i('arrow-up-right-b')}</button></div>`).join('')}</div>` : `<div class="empty">${i('bookmark-simple')}<b>Nothing saved yet</b><span>Swipe a suggestion right to save it.</span></div>`}`,
  );
};

// ---------- Going to a platform and coming back ----------
// Only the person can follow or unfollow. The app opens the profile, then asks one question when they return.
function visit(id, what) {
  const tip = id.startsWith('s:'),
    a = tip ? tipOf(id) : acc.get(id);
  if (!a) return;
  waiting = {id, what, at: Date.now()};
  if (demo && (a.eg || demoRows.has(a))) {
    toast('A sample account, so nothing opens');
    return setTimeout(askBack, 700);
  }
  try {
    localStorage.setItem('fc-visit', JSON.stringify(waiting));
  } catch {}
  window.open(url(a), '_blank', 'noopener');
}
function askBack() {
  const w = waiting;
  if (!w) return;
  waiting = null;
  try {
    localStorage.removeItem('fc-visit');
  } catch {}
  const a = w.id.startsWith('s:') ? tipOf(w.id) : acc.get(w.id);
  if (!a || Date.now() - w.at > 36e5) return;
  const un = w.what === 'unfollow';
  sheet(
    `<div class="who"><span class="av off" aria-hidden="true">${initials(a)}</span><div><h2 id="dlgT">${un ? (a.p === 'yt' ? 'Unsubscribed?' : 'Unfollowed?') : 'Following now?'}</h2><span class="at">${logo(a.p)}${esc(underOf(a))}</span></div></div><div class="two"><button class="cta plain" data-a="shut">Not yet</button><button class="cta" data-a="${un ? 'didunfollow' : 'didfollow'}">${i('check-b')}Yes</button></div>${w.id.startsWith('s:') ? `<button class="link" data-a="notfound">${i('link-break')}This account does not exist</button>` : ''}`,
    {id: w.id},
  );
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    keepDay();
    return flush();
  }
  setTimeout(askBack, 350);
});
function didFollow(id) {
  const tip = id.startsWith('s:'),
    s = tip ? tipOf(id) : acc.get(id),
    key = idOf(s.p, s.h),
    was = acc.get(key);
  if (tip) settle(s, 'yes');
  const a = {
    ...was,
    p: s.p,
    h: s.h,
    n: s.n,
    t: s.t,
    y: s.y,
    c: 3,
    k: 'public',
    f: 1,
    d: '',
    at: Date.now(),
    ...(s.ok && {s: 'wiki', w: 'Official account'}),
  };
  acc.set(key, a);
  if (demo) demoRows.add(a);
  touchAcc(key);
  touch('me');
  // One in, one out: the clearest off-topic account is offered in exchange.
  const out = pendingList()
    .map(x => acc.get(x))
    .find(x => J(x).v === 'off' && evidenceOf(x) !== 'hint');
  render();
  S.panel?.filled?.();
  if (!out) return shut();
  sheet(
    `<h2 id="dlgT">One in, one out?</h2><div class="box">${row(out, '')}</div><p class="q s">You want less ${esc(out.t.find(t => taste.w[t] < 0) || out.t[0])}. This only adds it to your queue.</p><div class="two"><button class="cta plain" data-a="shut">Keep both</button><button class="cta" data-a="swap">${i('swap')}Swap</button></div>`,
    {id: idOf(out.p, out.h)},
  );
}

// ---------- Insights ----------
const GROUPS = [
  ['fits', 'Fits', '#7A35FF'],
  ['kept', 'Kept', 'light-dark(#A884FF,#9A74FF)'],
  ['neutral', 'Neutral', 'light-dark(#BFC5D2,#5A5370)'],
  ['unsure', 'Mixed or unclear', 'light-dark(#E0A33A,#FFB03A)'],
  ['off', 'Off-topic', 'light-dark(#16121F,#F6F4FB)'],
  ['unread', 'Not read', 'light-dark(#DCE0E8,#2B263B)'],
];
function insights() {
  const l = following().filter(a => a.d !== 'done'),
    n = T(l),
    el = $('insights'),
    C = 2 * Math.PI * 90,
    s = n.enough ? n.score : 0,
    w = topicsAll().map(t => ({t, n: l.filter(a => a.t?.includes(t)).length, v: taste.w[t] || 0})),
    order = (S.order ||= w.sort((a, b) => Math.abs(b.v) - Math.abs(a.v) || b.v - a.v || b.n - a.n).map(x => x.t)),
    show = [...new Set([...order, ...topicsAll()])].slice(0, S.dials),
    by = new Map(w.map(x => [x.t, x]));
  const y = el.scrollTop,
    old = el.querySelector('circle.v')?.style.strokeDashoffset;
  el.innerHTML = `<div class="scroll"><div class="head" style="min-height:0"><h1 class="word">Insights</h1></div>${platRow().replace('class="plats"', 'class="plats" style="padding-inline:0"')}
  <div class="arc"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="90" stroke="var(--soft)"/>${n.goal ? `<circle cx="100" cy="100" r="90" stroke="var(--lilac)" stroke-dasharray="${C}" style="stroke-dashoffset:${C * (1 - n.after / 100)}"/>` : ''}<circle class="v" cx="100" cy="100" r="90" stroke="var(--signal)" stroke-dasharray="${C}" style="stroke-dashoffset:${old ?? C}"/></svg><button data-a="score" aria-label="How this is worked out"><h1>${n.enough ? s + '%' : '–'}</h1><p class="q s">${n.enough ? 'fits you' : 'read more first'}</p></button></div>
  ${n.goal && n.after > s ? `<p class="after">${i('sparkle')}<span><b>${n.after}%</b> without the off-topic ones</span></p>` : ''}
  <div class="sec"><div class="mixbar" aria-hidden="true">${GROUPS.filter(g => n[g[0]])
    .map(([k, t, c]) => `<i style="--n:${n[k]};background:${c}"></i>`)
    .join('')}</div><div class="keys">${GROUPS.filter(g => n[g[0]])
    .map(([k, t, c]) => `<button data-a="group" data-k="${k}"><i style="background:${c}"></i>${t}<b>${fmt(n[k])}</b></button>`)
    .join('')}</div></div>
  ${mixCard()}${changesCard()}${baCard()}${trendCard()}<div class="sec"><h2>How well the app knows them</h2><div class="box kn">${(k =>
    `<div class="mixbar" aria-hidden="true">${[
      [k.you, 'var(--signal)'],
      [k.rec, 'light-dark(#9B66FF,#9A74FF)'],
      [k.ai, 'light-dark(#C4A8FF,#6B45B8)'],
      [k.guess, 'light-dark(#BFC5D2,#5A5370)'],
      [k.none, 'light-dark(#DCE0E8,#2B263B)'],
    ]
      .filter(x => x[0])
      .map(([v, c]) => `<i style="--n:${v};background:${c}"></i>`)
      .join(
        '',
      )}</div><p class="s"><b>${fmt(k.sure)} of ${fmt(k.all)}</b> have a clear topic</p><p class="q s">You ${fmt(k.you)} · Public records ${fmt(k.rec)} · AI ${fmt(k.ai)} · Guesses ${fmt(k.guess)} · Unclear ${fmt(k.none)}</p>`)(
    knowledge(),
  )}${sortLeft() || recordsDue() ? `<button class="cta" data-a="sort">Sort ${fmt(sortLeft())}</button>` : ''}${Object.keys(PLATFORMS).some(acted) || demo ? '' : '<p class="q s">Import your Instagram likes and comments to see who you never react to.</p>'}</div></div>
  <div class="sec"><h2>Topics</h2><div class="box">${show
    .map(t => {
      const x = by.get(t);
      return `<div class="dial"><span class="t">${esc(t)}<span>${x.n || ''}</span></span>${three(t, x.v)}</div>`;
    })
    .join(
      '',
    )}</div>${S.dials < topicsAll().length ? `<button class="link" style="width:100%" data-a="moredials">All ${topicsAll().length} topics</button>` : ''}</div><div class="pad"></div></div>`;
  el.scrollTop = y;
  bead(el);
  el.querySelector('.bead').style.marginLeft = '-12px';
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const v = el.querySelector('circle.v');
      if (v) v.style.strokeDashoffset = C * (1 - s / 100);
    }),
  );
}
const three = (t, v) =>
  `<div class="three" role="group" aria-label="${esc(t)}" data-t="${esc(t)}" data-v="${v}"><i class="pill" style="translate:${(v + 1) * 44}px 0"></i>${[
    [-1, 'arrow-down-b', 'Less'],
    [0, 'minus-b', 'Neutral'],
    [1, 'arrow-up-b', 'More'],
  ]
    .map(([k, ic, w]) => `<button data-a="dial" data-k="${k}" aria-pressed="${k === v}" aria-label="${w}">${i(ic)}</button>`)
    .join('')}</div>`;
const groupSheet = k => {
  const l = following().filter(a => a.d !== 'done' && J(a).v === k),
    g = GROUPS.find(x => x[0] === k);
  sheet(
    `<h2 id="dlgT">${g[1]} <span class="q">${fmt(l.length)}</span></h2><div class="box">${l
      .slice(0, 60)
      .map(a => row(a, ''))
      .join('')}</div>${l.length > 60 ? `<p class="q s">The first 60 are shown.</p>` : ''}`,
  );
};
function topicsSheet() {
  sheet(
    `<h2 id="dlgT">More of</h2><button class="cta plain" data-a="say">${i('sparkle')}Say it in your own words</button><div class="picks">${topicsAll()
      .map(t => `<button data-a="want" data-k="${esc(t)}" aria-pressed="${taste.w[t] > 0}">${esc(t)}</button>`)
      .join(
        '',
      )}</div><form id="addForm" style="display:flex;gap:8px"><input id="addTopic" maxlength="40" placeholder="Your own topic" aria-label="Your own topic" autocomplete="off"><button class="round solid" aria-label="Add">${i('plus-b')}</button></form>`,
  );
}

// ---------- One account ----------
function accountSheet(id) {
  const a = acc.get(id);
  if (!a) return;
  const j = J(a),
    k = evidenceOf(a),
    person = a.k === 'person',
    real = !demoRows.has(a);
  sheet(
    `<div class="who"><span class="av ${j.v === 'off' ? 'off' : ''}" aria-hidden="true">${initials(a)}</span><div style="flex:1"><h2 id="dlgT">${esc(nameOf(a))}</h2><span class="at">${logo(a.p)}${esc(underOf(a))}${a.b ? ' · follows you' : ''}</span></div>${real ? `<a class="round glass" href="${esc(url(a))}" target="_blank" rel="noopener noreferrer" aria-label="Open profile">${i('arrow-up-right-b')}</a>` : ''}</div>
  ${a.y ? `<p>${esc(a.y)}</p>` : ''}<p class="q s">${esc(j.why)}${person || j.v === 'gone' ? '' : ' ' + esc(proofOf(a)) + '.'}${reacts(a) ? ' ' + esc(reacts(a)) + '.' : ''}</p>
  ${
    a.f
      ? `<div class="tools">${[
          ['queue', 'user-minus', 'Queue', a.d === 'queue'],
          ['keep', 'heart', 'Keep', a.d === 'keep'],
          ['protect', 'shield-check', 'Protect', !!a.pr],
          ['person', 'user', 'I know them', person],
          ['topicof', 'tag', 'Topic', false],
        ]
          .map(([k, ic, n, on]) => `<button class="act" data-a="${k}" aria-pressed="${on}">${i(ic)}${n}</button>`)
          .join('')}</div>`
      : ''
  }`,
    {id},
  );
}
function topicSheet(id) {
  const a = acc.get(id);
  if (!a) return;
  sheet(
    `<h2 id="dlgT">What does ${esc(nameOf(a))} post?</h2><p class="q s">Up to three. Yours always win.</p><div class="picks">${topicsAll()
      .map(t => `<button data-a="retopic" data-k="${esc(t)}" aria-pressed="${!!a.t?.includes(t)}">${esc(t)}</button>`)
      .join('')}</div><button class="cta" data-a="shut">Done</button>`,
    {
      id,
      closed: () => {
        if (S.panel?.name === 'sort' && acc.get(id)?.m) S.panel.answered();
      },
    },
  );
}

// ---------- Import ----------
const HOW = {
  ig: [
    'Accounts Centre, then Your information and permissions.',
    'Export to your device: Followers and following, Likes, Comments and Saved. All time, JSON.',
    'When it is ready, choose the ZIP above.',
  ],
  tt: ['Settings and privacy, Account, then Download your data.', 'Choose JSON and request it.', 'When it is ready, choose the ZIP above.'],
  x: ['Open your profile and tap Following.', 'Take screenshots as you scroll.', 'Choose them all above.'],
  th: ['Open your profile, your followers, then Following.', 'Take screenshots as you scroll.', 'Choose them all above.'],
  yt: [
    'Open Google Takeout and choose only YouTube.',
    'Under All YouTube data, choose only subscriptions, then create the export.',
    'When it is ready, choose the ZIP above.',
  ],
};
function bring() {
  if (!apps().includes(ui.imp)) ui.imp = apps()[0];
  const p = ui.imp,
    yt = p === 'yt',
    el = $('import'),
    y = el.scrollTop;
  if (el.querySelector('#names')) return;
  el.innerHTML = `<div class="scroll"><div class="head" style="min-height:0"><h1 class="word">Import</h1><div class="pair"><button class="round glass" data-a="apps" aria-label="Add or remove apps">${i('squares-four')}</button></div></div><div class="pp" role="group" aria-label="Platform">${apps()
    .map(k => `<button data-a="imp" data-k="${k}" aria-pressed="${k === p}"><span>${logo(k)}</span>${PLATFORMS[k].name}</button>`)
    .join('')}</div>
  ${yt && ytOn() && !pend ? ytCard() + '<div class="sec"><h2>Or use a file</h2></div>' : ''}<div class="tiles ${yt ? 'one' : ''}"><label class="tile ${p === 'x' ? 'off' : ''}">${i('file-zip')}${yt ? 'Google Takeout file' : 'File'}<input type="file" id="fFile" multiple accept="${yt ? '.zip,.csv' : '.zip,.json,.js,.html,.htm,.csv,.txt'}" ${p === 'x' ? 'disabled' : ''}></label>${yt ? '' : `<label class="tile">${i('images')}Screenshots<input type="file" id="fShots" multiple accept="image/jpeg,image/png,image/webp"></label><button class="tile" data-a="paste">${i('list-plus')}Type</button>`}</div>
  <p class="q s" style="margin:10px 6px 0">Read on this phone. Files and pictures are never uploaded.</p><div id="found" aria-live="polite"></div>${pend ? '' : `<div class="sec"><h2>${yt ? 'Get the file' : `In ${PLATFORMS[p].name}`}</h2><ol class="box">${HOW[p].map(x => `<li>${esc(x)}</li>`).join('')}</ol>${yt ? `<a class="cta plain" style="margin-top:12px" href="${ASK.yt}" target="_blank" rel="noopener noreferrer">${i('arrow-up-right')}Open Google Takeout</a>` : ''}</div>`}<div class="pad"></div></div>`;
  el.scrollTop = y;
  $('fFile').onchange = e => take(e.target.files);
  if (!yt) $('fShots').onchange = e => take(e.target.files);
  if (pend) plan();
}
const tell = (t, busy) => {
  $('found').innerHTML =
    `<div class="empty" style="padding:26px 20px 6px">${busy ? '<div class="dots" aria-hidden="true"><i></i><i></i><i></i></div>' : i('warning')}<b>${esc(t)}</b></div>`;
};
async function take(files) {
  files = [...files];
  if (!files.length) return;
  const p = ui.imp,
    parts = [],
    act = noActivity();
  pend = null;
  tell('Reading', true);
  try {
    const pics = files.filter(f => /^image\//.test(f.type));
    for (const f of files)
      if (!pics.includes(f)) {
        if (/\.zip$/i.test(f.name)) {
          if (p === 'ig') await zipActivity(f, act);
          try {
            parts.push(...(await readZip(f, p)));
          } catch (e) {
            if (!act.n && !act.close.size) throw e;
          }
        } else if (p === 'ig' && ACTIVITY.test(f.name)) readActivity(f.name, await f.text(), act);
        else {
          if (f.size > 60e6) throw Error('That file is too large.');
          parts.push(readText(f.name, await f.text(), p));
        }
      }
    if (pics.length) {
      const o = await readShots(pics, p, n => tell(n ? `Reading ${n} of ${pics.length}` : 'Getting ready', true));
      if (!o.handles.length && (o.counts.fans != null || o.counts.fol != null)) {
        pend = {r: mergeReads([]), p, c: o.counts, whole: false};
        return bringNow();
      }
      if (!o.handles.length) throw Error('No usernames found. Take the screenshots on your Following list.');
      return names(o.handles, o.counts, 'Check the usernames', 'Reading pictures makes mistakes. Fix any here.');
    }
    const r = mergeReads(parts);
    if (!r.fol.size && !r.fans.size && !act.n && !act.close.size)
      throw Error(
        p === 'yt'
          ? 'No subscriptions in that file. Choose the ZIP from Google Takeout as it is.'
          : 'No usernames found. Check the platform above.',
      );
    r.hasFol = !!r.fol.size;
    r.hasFans = !!r.fans.size;
    pend = {r, p, c: null, whole: true, act: act.n || act.close.size ? act : null};
    bringNow();
  } catch (e) {
    pend = null;
    bringNow();
    tell(e.message || 'That could not be read.');
  }
}
const bringNow = () => {
  $('import').innerHTML = '';
  bring();
};
function names(l, counts, title, text) {
  sheet(
    `<h2 id="dlgT">${title}</h2><p class="q s">${text}</p><textarea id="names" rows="${Math.min(12, Math.max(6, l.length + 1))}" autocapitalize="off" autocorrect="off" spellcheck="false" style="border-radius:22px;line-height:1.7" placeholder="One username on each line">${esc(l.join('\n'))}</textarea><button class="cta" data-a="names">${i('check-b')}Continue</button>`,
    {
      closed: () => {
        if ($('found')?.querySelector('.dots')) bringNow();
      },
    },
  );
  names.counts = counts;
}
function plan() {
  const {r, p, c, whole} = pend,
    n = planImport(demo ? new Map() : acc, p, r, whole),
    have = !demo && following(p).length,
    line = (ic, t, v, col = 'var(--quiet)') => `<div class="sumrow"><span style="color:${col}">${i(ic)}</span>${t}<b>${fmt(v)}</b></div>`;
  $('found').innerHTML =
    `<div class="sec"><h2>What will change</h2><div class="box">${r.hasFol ? line('plus', 'New', n.added, 'var(--good)') + line('check', 'Already here', n.same) : ''}${n.left ? line('minus', 'No longer followed', n.left, 'var(--warn)') : ''}${n.left > 20 && n.left > have * 0.25 ? `<p class="s" style="padding:4px 16px 12px;color:var(--warn)">That is a lot. Check that the export covers All time, or turn off “This is my whole list”.</p>` : ''}${n.confirmed ? line('check', 'Unfollows confirmed', n.confirmed, 'var(--good)') : ''}${n.reopened ? line('arrow-counter-clockwise', 'Still followed, back in your queue', n.reopened, 'var(--warn)') : ''}${r.hasFans ? line('users', 'Followers', r.fans.size) : ''}${c?.fans != null ? line('users', 'Followers on your profile', c.fans) : ''}${c?.fol != null ? line('user', 'Following on your profile', c.fol) : ''}${pend.act?.n ? line('heart', `Likes, comments and saves${pend.act.from < Infinity ? ' since ' + month(pend.act.from) : ''}`, pend.act.n) : ''}${pend.act?.close.size ? line('user', 'Close friends, protected', pend.act.close.size) : ''}${r.skipped ? line('question', 'Skipped', r.skipped) : ''}${have && (r.hasFol || r.hasFans) ? `<label class="sumrow">${i('list-plus')}This is my whole list<input type="checkbox" class="sw" id="whole" ${whole ? 'checked' : ''}></label>` : ''}</div></div><div class="two" style="margin-top:14px"><button class="cta plain" data-a="cancelimp">Cancel</button><button class="cta" data-a="commit">Import</button></div>${demo ? '<p class="q s" style="margin:12px 6px 0">This replaces the sample accounts.</p>' : ''}`;
  $('whole')?.addEventListener('change', e => {
    pend.whole = e.target.checked;
    plan();
  });
}
async function commit() {
  const mine = pend;
  if (!mine) return;
  for (const b of $('found').querySelectorAll('button')) b.disabled = true;
  await keepPoint('Before an import');
  if (pend !== mine) return;
  const {r, p, c, whole, act, via} = mine;
  pend = null;
  if (demo && (r.hasFol || r.hasFans)) {
    acc = new Map();
    demo = false;
    ui.skip = [];
    delete taste.run;
  }
  const now = Date.now(),
    diff = compareLists(acc, p, r, whole, now),
    was = p === 'yt' ? new Map([...acc].filter(([, a]) => a.p === 'yt').map(([id, a]) => [id, {n: a.n, via: a.via}])) : null;
  const {info, touched} = applyImport(acc, p, r, whole, Date.now());
  for (const id of touched) {
    const a = acc.get(id);
    if (a) applyDirectory(a);
  }
  if (was) await ytSettle(r, via, whole, was);
  if (act) applyActivity(p, act);
  addCount(p, {
    fol: c?.fol ?? (whole && r.hasFol ? r.fol.size : null),
    fans: c?.fans ?? (whole && r.hasFans ? r.fans.size : null),
    folSrc: c?.fol != null ? 'Screenshot' : 'Import',
    fansSrc: c?.fans != null ? 'Screenshot' : 'Import',
  });
  // News about channels loaded from Google is shown once and not saved, because it names them.
  if (!via) keepChanges(diff);
  if (taste.ask?.p === p) delete taste.ask;
  taste.hi ||= now;
  touch('me', ...new Set([...touched].map(id => 'a' + bucketOf(id))));
  S.order = null;
  $('import').innerHTML = '';
  tab('home');
  toast(
    [
      info.added && `${fmt(info.added)} new`,
      info.left && `${fmt(info.left)} gone`,
      info.confirmed && `${fmt(info.confirmed)} unfollows confirmed`,
    ]
      .filter(Boolean)
      .join(', ') || 'Saved',
  );
  if (diff && partsOf(diff).some(([k, w]) => diff[k][w].n))
    setTimeout(() => {
      if (S.tab === 'home' && !S.panel && !$('dlg').open) changesSheet(diff);
    }, 900);
  // New accounts are checked against the public records straight away. This needs no AI and sends nothing.
  if (!demo)
    checkRecords()
      .then(n => {
        render();
        if (n.found) toast(`${fmt(n.found)} official accounts recognised`);
      })
      .catch(() => {});
}

// ---------- Profile ----------
function profile() {
  const u = window.FC_USER,
    name = firstName();
  sheet(
    `<div class="who"><span class="av off" aria-hidden="true">${esc([...(name || '?')].slice(0, 2).join(''))}</span><div style="flex:1"><h2 id="dlgT">${esc(name || 'Looking around')}</h2><span class="at" id="saved"></span></div></div>
  <div><input id="myName" maxlength="30" value="${esc(name)}" placeholder="Your name" aria-label="Your name" autocomplete="given-name"></div>
  ${slide(['light', 'auto', 'dark'], look.theme, 'mode', k => `aria-label="${{light: 'Light', auto: 'Match my phone', dark: 'Dark'}[k]}">${i({light: 'sun', auto: 'circle-half', dark: 'moon'}[k])}`).replace('class="seg"', 'class="seg" style="margin:0"')}
  ${store ? totalsCard() : ''}
  <div data-keep role="group" aria-label="Language">${slide(Object.keys(LANGS), lang, 'lang', k => `>${LANGS[k]}`).replace('class="seg"', 'class="seg" style="margin:0"')}</div>${lang === 'en' ? '' : '<p class="q s" style="margin:-6px 6px 0">Draft translation. Tell us what sounds wrong.</p>'}
  <div class="box"><label class="sumrow" style="min-height:54px">${i('shield-check')}Protect people who follow you<input type="checkbox" class="sw" id="rule" ${taste.rules?.back ? 'checked' : ''}></label><button class="sumrow" data-a="apps" style="width:100%;min-height:54px">${i('squares-four')}Your apps<b>${apps().length}</b></button>${u ? `<button class="sumrow" data-a="lock" style="width:100%;min-height:54px">${i('lock-simple')}App lock<b>${FC_LOCK.on() ? 'On' : 'Off'}</b></button>` : ''}</div>
  ${store && !demo ? `<div class="box">${points.map(p => `<div class="item"><span class="av">${i('clock-counter-clockwise')}</span><span class="t"><b>${day(p.at)}</b><span class="q">${esc(tr(p.why))}, ${fmt(p.n)}</span></span><button class="round" data-a="askpoint" data-k="${esc(p.id)}" aria-label="Restore ${day(p.at)}">${i('arrow-counter-clockwise')}</button></div>`).join('')}<button class="sumrow" data-a="point" style="width:100%;min-height:54px;color:var(--tint);font-weight:500">${i('bookmark-simple')}Save a restore point</button></div>` : ''}
  <div class="tools"><button class="act" data-a="guide">${i('compass')}Set up</button><button class="act" data-a="remind" aria-pressed="${!!taste.rem}">${i('calendar-plus')}Reminder</button></div>
  <div class="tools"><button class="act" data-a="backup">${i('arrow-down')}Download</button><label class="act">${i('arrow-up')}Restore<input type="file" id="fBack" accept=".json"></label><button class="act" data-a="wipeask">${i('trash')}Delete</button></div>
  <div class="two">${u ? `<button class="cta plain" data-a="signout">${i('sign-out')}Sign out</button>` : `<button class="cta" data-a="signin">Sign in</button>`}${u && !FC_LOCK.on() ? '<a class="cta plain" href="classic.html">Earlier app</a>' : ''}</div>${u ? `<p class="q s" style="overflow-wrap:anywhere">${esc(u.mail)} · <a href="${lang === 'en' ? 'privacy' : 'privacy-' + lang}.html">Privacy</a></p>` : ''}`,
    {
      closed: () => {
        S.prof = false;
        const n = $('myName')?.value.trim();
        if (n != null && n !== firstName()) {
          look.name = n;
          touch('me');
        }
      },
    },
  );
  showSaved();
}

// ---------- App lock ----------
async function lockSheet(note = '') {
  const l = FC_LOCK.get(),
    bio = await FC_LOCK.canBio();
  if (!l)
    return sheet(
      `<h2 id="dlgT">App lock</h2><p class="q">Asks for a PIN${bio ? ', your face or your fingerprint' : ''} before your list is shown. It works on this phone only.</p><p class="q">It keeps out somebody who picks up your phone. It is not a replacement for your phone’s own passcode.</p><button class="cta" data-a="lockset">${i('lock-simple')}Set a PIN</button><button class="link" data-a="profile">Back</button>`,
    );
  sheet(
    `<h2 id="dlgT">App lock is on</h2>${note ? `<p class="q" role="status">${note}</p>` : ''}
  ${bio || l.bio ? `<div class="box"><label class="sumrow" style="min-height:54px">${i('fingerprint')}Face or fingerprint<input type="checkbox" class="sw" id="lockBio" ${l.bio ? 'checked' : ''}></label></div>` : '<p class="q">This browser does not offer face or fingerprint, so the PIN is used.</p>'}
  <div><p class="q" style="margin-bottom:6px">Lock after I leave</p>${slide(['0', '1', '5', '15'], String(l.wait), 'lockwait', k => `>${{0: 'At once', 1: '1 min', 5: '5 min', 15: '15 min'}[k]}`).replace('class="seg"', 'class="seg" style="margin:0"')}</div>
  <div class="two"><button class="cta plain" data-a="lockpin">Change PIN</button><button class="cta plain" data-a="lockoff">Turn off</button></div><button class="link" data-a="profile">Back</button>`,
  );
}

function wipeAsk() {
  const u = window.FC_USER;
  sheet(
    `<h2 id="dlgT">Delete what?</h2><p class="q">Neither can be undone. Download a copy first if you may want it back.</p><button class="cta plain" data-a="wipe">My list and settings</button>${u ? `<button class="cta bad" data-a="leaveask">My whole account</button>` : ''}<button class="link" data-a="shut">Cancel</button>`,
  );
}
async function wipe() {
  acc = demoAcc();
  held.clear();
  demo = true;
  taste = {w: {...START}, custom: []};
  counts = {};
  sugs = [];
  look = {name: '', theme: look.theme};
  dirty.clear();
  forget();
  shut();
  let bad = false;
  if (store) {
    for (const p of points)
      for (let q = 0; q < p.parts; q++)
        try {
          await vault(p.id + '-' + q).delete();
        } catch {
          bad = true;
        }
    for (const k of ['me', ...Array.from({length: BUCKETS}, (_, q) => 'a' + q)])
      try {
        delete lastSaved[k];
        await store.doc(k).delete();
      } catch {
        bad = true;
      }
  }
  points = [];
  tab('home');
  toast(bad ? 'Some of it could not be deleted. Try again.' : 'Deleted');
}
$('dlg').addEventListener('change', async e => {
  if (e.target.id !== 'fBack' || !e.target.files[0]) return;
  try {
    const b = JSON.parse(await e.target.files[0].text());
    if (b.app !== 'feed-cleanser' || !Array.isArray(b.accounts)) throw 0;
    await keepPoint('Before a restore');
    applyBackup(b);
    forget();
    shut();
    tab('home');
    toast('Backup restored');
  } catch {
    toast('That is not a Feed Cleanser backup');
  }
});

// ---------- Actions ----------
const near = el => el.closest('[data-id]')?.dataset.id;
const again = id => {
  if ($('dlg').open && $('dlg').querySelector('.tools')) accountSheet(id);
};
const A = {
  tab: k => tab(k),
  plat: k => {
    ui.plat = k;
    S.shown = 40;
    S.order = null;
    render();
  },
  untopic: () => {
    S.topic = '';
    home();
  },
  undo: () => {
    undo?.();
    undo = null;
    $('toast').hidden = true;
    render();
  },
  theme: (k, el) => {
    const set = () => {
      look.theme = isDark() ? 'light' : 'dark';
      applyLook();
      render();
    };
    touch('me');
    if (!document.startViewTransition || CALM.matches) return set();
    const b = el.getBoundingClientRect(),
      x = b.x + b.width / 2,
      y = b.y + b.height / 2,
      R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document
      .startViewTransition(set)
      .ready.then(() =>
        document.documentElement.animate(
          {clipPath: [`circle(22px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`]},
          {duration: 650, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'both', pseudoElement: '::view-transition-new(root)'},
        ),
      )
      .catch(() => {});
  },
  mode: k => {
    look.theme = k;
    applyLook();
    touch('me');
    render();
    const s = $('dlg').querySelector('.seg');
    s.querySelector('.pill').style.translate = `${['light', 'auto', 'dark'].indexOf(k) * 100}% 0`;
    for (const b of s.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.k === k);
  },
  profile,
  apps: () => appsSheet(),
  ytconnect: (k, el) => {
    el.disabled = true;
    ytConnect();
  },
  ytgo: () => {
    ui.imp = 'yt';
    pend = null;
    $('import').innerHTML = '';
    tab('import');
  },
  ytoffask: ytOffAsk,
  ytoff: ytOff,
  lock: () => lockSheet(),
  lockset: async () => {
    if (await FC_LOCK.choose()) lockSheet();
  },
  lockpin: async () => {
    if ((await FC_LOCK.prove()) && (await FC_LOCK.choose())) lockSheet('PIN changed');
  },
  lockoff: async () => {
    if (!(await FC_LOCK.prove())) return;
    FC_LOCK.off();
    lockSheet();
  },
  lockwait: k => {
    FC_LOCK.setWait(+k);
    lockSheet();
  },
  wipeask: wipeAsk,
  wipe,
  leaveask: () =>
    sheet(
      `<h2 id="dlgT">Delete your account?</h2><p class="q">Your list, settings, restore points and login are removed for good. Your social accounts are not touched.</p><div class="two"><button class="cta plain" data-a="shut">Cancel</button><button class="cta bad" data-a="leave">Delete</button></div>`,
    ),
  leave: async (k, el) => {
    el.disabled = true;
    if (!(await FC_ACCOUNT.remove())) {
      el.disabled = false;
      toast('That did not work. Nothing was deleted.');
    }
  },
  backup: async () => {
    const d = await window.claude?.use('downloads');
    try {
      await d.save({filename: 'feed-cleanser-backup.json', data: new Blob([JSON.stringify(packed())], {type: 'application/json'})});
    } catch {
      toast('The file was not saved');
    }
  },
  shut,
  shutpanel: closePanel,
  signin: () => {
    try {
      sessionStorage.removeItem('fc-look-around');
    } catch {}
    FC_ACCOUNT.signIn();
  },
  signout: async (k, el) => {
    el.disabled = true;
    await flush();
    FC_ACCOUNT.signOut();
  },
  readask: readAsk,
  read: async () => {
    shut();
    try {
      await checkRecords();
      render();
    } catch {}
    readAccounts(unreadList());
  },
  sort: (k, el) => {
    shut();
    setTimeout(() => sortPanel(centre(el)), CALM.matches ? 0 : 230);
  },
  readfans: async () => {
    toast('Checking records');
    try {
      await checkRecords();
    } catch {}
    render();
    readAccounts([...acc.values()].filter(a => a.b && apps().includes(a.p) && !a.f && !a.c));
  },
  stop: () => reading?.ctl.abort(),
  start: (k, el) => session('list', centre(el)),
  again: () => {
    delete taste.run;
    const f = S.panel?.from;
    closePanel();
    setTimeout(() => session('again', f), CALM.matches ? 0 : 400);
  },
  toqueue: () => {
    S.pile = 'queue';
    closePanel();
    tab('clean');
  },
  select: () => {
    S.sel = S.sel ? null : new Set();
    clean();
  },
  tick: (k, el) => {
    const id = near(el);
    S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id);
    el.setAttribute('aria-pressed', S.sel.has(id));
    const m = $('clean').querySelector('.selbar .main');
    m.setAttribute('aria-label', `Queue ${S.sel.size}`);
    m.dataset.n = S.sel.size || '';
  },
  selall: () => {
    const ids = S.list.map(a => idOf(a.p, a.h)),
      all = ids.every(id => S.sel.has(id));
    S.sel = new Set(all ? [] : ids);
    clean();
    $('clean').querySelector('.selbar .main').dataset.n = S.sel.size || '';
  },
  selqueue: () => selAsk('queue'),
  selkeep: () => selAsk('keep'),
  seldo: k => {
    const ids = selIds(k);
    shut();
    S.sel = null;
    change(
      ids,
      a => {
        a.d = k;
      },
      `${fmt(ids.length)} ${k === 'queue' ? 'queued' : 'kept'}`,
    );
  },
  pile: k => {
    S.sel = null;
    S.q = '';
    S.pile = k;
    S.shown = 40;
    clean();
  },
  more: () => {
    S.shown += 60;
    clean();
  },
  open: (k, el) => {
    const id = near(el);
    if (acc.has(id)) accountSheet(id);
  },
  queue: (k, el) => {
    const id = near(el),
      a = acc.get(id);
    if (a.pr) return toast('Protected. Remove that first.');
    decide([id], a.d === 'queue' ? '' : 'queue', a.d === 'queue' ? 'Off your queue' : `${nameOf(a)} queued`);
    again(id);
  },
  keep: (k, el) => {
    const id = near(el),
      a = acc.get(id);
    decide([id], a.d === 'keep' ? '' : 'keep', a.d === 'keep' ? 'Back to review' : `${nameOf(a)} kept`);
    again(id);
  },
  protect: (k, el) => {
    const id = near(el);
    protect(id, !acc.get(id).pr);
    again(id);
  },
  person: (k, el) => {
    const id = near(el),
      a = acc.get(id);
    a.k = a.k === 'person' ? 'public' : 'person';
    a.km = 1;
    touchAcc(id);
    render();
    again(id);
  },
  back: (k, el) => {
    const id = near(el),
      a = acc.get(id),
      done = a.d === 'done';
    change(
      [id],
      a => {
        if (S.pile === 'kept') {
          delete a.pr;
          if (a.d === 'keep') a.d = '';
        } else a.d = done ? 'queue' : '';
      },
      done ? 'Back in your queue. The platform itself has not changed.' : 'Back in review',
    );
  },
  visit: (k, el) => visit(near(el), k),
  didunfollow: (k, el) => {
    const id = near(el),
      a = acc.get(id);
    shut();
    decide([id], 'done', `${nameOf(a)} marked as unfollowed`);
  },
  didfollow: (k, el) => didFollow(near(el)),
  swap: (k, el) => {
    const id = near(el);
    shut();
    decide([id], 'queue', `${nameOf(acc.get(id))} queued`);
  },
  guide: (k, el) => {
    const at = centre(el),
      open = $('dlg').open;
    shut();
    setTimeout(() => guide(open ? null : at), open && !CALM.matches ? 230 : 0);
  },
  gotfile: () => {
    ui.imp = taste.ask.p;
    pend = null;
    $('import').innerHTML = '';
    tab('import');
  },
  remind: () => {
    S.rem = null;
    remindSheet();
  },
  remday: k => {
    S.rem.day = +k;
    if ($('remAt').value) S.rem.at = $('remAt').value;
    remindSheet();
  },
  remadd: remindAdd,
  remoff: () => {
    delete taste.rem;
    touch('me');
    remindSheet();
  },
  changes: () => changesSheet(),
  totals: k => totalsSheet(k),
  totshot: k => {
    shut();
    ui.imp = k;
    pend = null;
    $('import').innerHTML = '';
    closePanel();
    tab('import');
  },
  totswitch: k => {
    const q = k.indexOf(':');
    switchProf(k.slice(0, q), k.slice(q + 1));
  },
  totsame: () => putTotals(S.tot.k, S.tot.h, S.tot.x),
  totother: () => switchProf(S.tot.k, S.tot.h, S.tot.x),
  say: () => sayFeed(),
  saypick: k => {
    const x = S.say.l.find(x => x.t === k);
    x.on = !x.on;
    sayShow();
  },
  sayset: saySet,
  ba: () => {
    S.ba = null;
    baSheet();
  },
  trends: () => trendSheet(),
  range: k => trendSheet(+k),
  mix: () => mixSheet(),
  mixgo: (k, el) => {
    const at = centre(el);
    tab('discover');
    gap(k, at);
  },
  mixstep: k => {
    const [t, v] = [k.slice(0, k.lastIndexOf('|')), +k.slice(k.lastIndexOf('|') + 1)];
    S.mix[t] = Math.max(0, Math.min(100, S.mix[t] + v));
    $('dlg').querySelector(`[data-mix="${CSS.escape(t)}"]`).value = S.mix[t];
    mixSum();
  },
  mixadd: k => {
    const {[REST]: r, ...m} = S.mix;
    mixSheet({...m, [k]: 0, [REST]: r});
  },
  mixrest: () => {
    S.mix[REST] += 100 - mixTotal();
    mixSheet(S.mix);
  },
  mixset: () => {
    if (mixTotal() !== 100) return mixSum();
    taste.mix = Object.fromEntries(Object.entries(S.mix).filter(x => x[1]));
    for (const t in taste.mix) if (t !== REST && !(taste.w[t] > 0)) taste.w[t] = 1;
    touch('me');
    shut();
    render();
    toast('Target mix saved');
  },
  mixoff: () => {
    delete taste.mix;
    touch('me');
    shut();
    render();
  },
  baplat: k => baSheet(k),
  score: scoreSheet,
  notfound: (k, el) => {
    const s = tipOf(near(el));
    shut();
    if (s) {
      settle(s, 'no');
      if (!s.eg && !demoRows.has(s)) sample?.ask('missing', {p: s.p, h: s.h}).catch(() => {});
      toast('Removed. It will not be suggested again.');
      render();
    }
  },
  lang: async k => {
    if (k === lang) return;
    await flush();
    // Trying the samples is kept for this tab only, so changing the language does not start it again.
    if (demo && !store)
      try {
        const rows = [...acc.values()];
        sessionStorage.setItem(
          'fc-sample',
          JSON.stringify({rows, taste, sugs, eg: EXAMPLES.map(s => s.s || ''), tab: S.tab, pile: S.pile}),
        );
      } catch {}
    setLang(k);
  },
  topics: topicsSheet,
  want: (k, el) => {
    taste.w[k] > 0 ? delete taste.w[k] : (taste.w[k] = 1);
    S.order = null;
    touch('me');
    el.setAttribute('aria-pressed', taste.w[k] > 0);
    render();
  },
  saved: savedSheet,
  unsave: (k, el) => {
    const s = tipOf(near(el));
    s.s = '';
    touch('me');
    render();
    savedSheet();
  },
  dial: (k, el) => {
    const g = el.closest('.three'),
      t = g.dataset.t;
    +k ? (taste.w[t] = +k) : delete taste.w[t];
    touch('me');
    g.dataset.v = k;
    g.querySelector('.pill').style.translate = `${(+k + 1) * 44}px 0`;
    for (const b of g.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.k === k);
    clearTimeout(S.dt);
    S.dt = setTimeout(() => {
      if (S.tab === 'insights') insights();
      tabs();
    }, 480);
  },
  moredials: () => {
    S.dials = 999;
    insights();
  },
  group: k => groupSheet(k),
  topicof: (k, el) => topicSheet(near(el)),
  retopic: (k, el) => {
    const id = near(el),
      a = acc.get(id),
      t = a.t || [];
    if (!a.m && !a.o) a.o = {t: [...t], c: a.c || 0, k: a.k || '', s: a.s || ''};
    delete a.s;
    a.t = t.includes(k) ? t.filter(x => x !== k) : [...t, k].slice(-3);
    a.c = a.t.length ? 3 : 1;
    a.m = 1;
    a.k = 'public';
    forget();
    touchAcc(id);
    for (const b of $('dlg').querySelectorAll('[data-a=retopic]')) b.setAttribute('aria-pressed', a.t.includes(b.dataset.k));
    render();
  },
  imp: k => {
    ui.imp = k;
    pend = null;
    bringNow();
  },
  paste: () => names([], null, 'Type usernames', 'One on each line.'),
  names: () => {
    const r = mergeReads([readText('pasted.txt', $('names').value, ui.imp)]),
      c = names.counts;
    if (!r.fol.size) return $('names').focus();
    pend = {r, p: ui.imp, c, whole: false};
    shut();
    setTimeout(bringNow, CALM.matches ? 0 : 230);
  },
  commit,
  cancelimp: () => {
    pend = null;
    bringNow();
  },
  point: async (k, el) => {
    el.disabled = true;
    toast((await keepPoint('Saved by you')) ? 'Restore point saved' : 'That could not be saved');
    if ($('myName')) profile();
  },
  askpoint: k => {
    const p = points.find(x => x.id === k);
    if (p)
      sheet(
        `<h2 id="dlgT">Go back to ${day(p.at)}?</h2><p class="q">${plural(p.n, 'account')}. What you have now is saved first.</p><div class="two"><button class="cta plain" data-a="shut">Cancel</button><button class="cta" data-a="dopoint" data-k="${esc(k)}">Restore</button></div>`,
      );
  },
  dopoint: k => {
    shut();
    usePoint(k);
  },
};
document.addEventListener('click', e => {
  if (homeField?.click(e) || gapField?.click(e)) return;
  const el = e.target.closest('[data-a]');
  if (el) A[el.dataset.a]?.(el.dataset.k, el);
});
document.addEventListener('keydown', e => {
  if ($('dlg').open || e.target.matches('input,textarea')) return;
  if (e.key === 'Escape' && S.panel) closePanel();
  else S.panel?.key?.(e);
});
$('dlg').addEventListener('click', e => {
  if (e.target === $('dlg')) shut();
});
$('dlg').addEventListener('cancel', e => {
  e.preventDefault();
  shut();
});
$('dlg').addEventListener('change', async e => {
  if (e.target.id === 'lockBio') {
    const on = e.target.checked;
    e.target.disabled = true;
    let note = '';
    if (!on) FC_LOCK.bioOff();
    else if (!(await FC_LOCK.bioOn())) note = 'Your phone did not confirm. The PIN still works.';
    if ($('lockBio')) lockSheet(note);
    return;
  }
  if (e.target.id === 'rule') {
    taste.rules = {...taste.rules, back: e.target.checked};
    touch('me');
    const ids = e.target.checked ? [...acc.values()].filter(a => a.f && a.b && a.d === 'queue').map(a => idOf(a.p, a.h)) : [];
    if (ids.length)
      change(
        ids,
        a => {
          a.d = '';
        },
        `${ids.length} left your queue`,
      );
    else render();
  }
});
$('dlg').addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'totForm') return saveTotals(e.target.dataset.k);
  if (e.target.id === 'sayForm') return sayAsk();
  if (e.target.id !== 'addForm') return;
  const t = $('addTopic').value.trim().replace(/[;|]/g, '');
  if (!t) return;
  const same = topicsAll().find(x => x.toLowerCase() === t.toLowerCase());
  if (!same) taste.custom.push(t);
  taste.w[same || t] = 1;
  S.order = null;
  touch('me');
  render();
  topicsSheet();
});
// Sheets close with a downward pull, like the rest of the phone.
{
  const d = $('dlg');
  d.addEventListener(
    'touchstart',
    e => {
      if (d.scrollTop > 0 || e.target.closest('input,textarea')) return;
      const y0 = e.touches[0].clientY;
      let y = 0;
      const move = e => {
          y = e.touches[0].clientY - y0;
          if (y > 0) {
            d.style.animation = 'none';
            d.style.transform = `translateY(${y}px)`;
          }
        },
        end = () => {
          d.removeEventListener('touchmove', move);
          d.style.transition = 'transform .25s';
          if (y > 110) {
            d.style.transform = 'translateY(100%)';
            setTimeout(() => {
              d.close();
              d.removeAttribute('style');
            }, 220);
          } else {
            d.style.transform = '';
            setTimeout(() => d.removeAttribute('style'), 260);
          }
        };
      d.addEventListener('touchmove', move, {passive: true});
      d.addEventListener('touchend', end, {once: true});
    },
    {passive: true},
  );
}

// ---------- Start ----------
try {
  const l = JSON.parse(localStorage.getItem('fc-look'));
  if (l) look = {...look, ...l};
} catch {}
try {
  waiting = JSON.parse(localStorage.getItem('fc-visit'));
  if (waiting) setTimeout(askBack, 1500);
} catch {}
let kept = null;
try {
  kept = JSON.parse(sessionStorage.getItem('fc-sample'));
  sessionStorage.removeItem('fc-sample');
} catch {}
if (kept?.rows) {
  acc = new Map(kept.rows.map(a => [idOf(a.p, a.h), a]));
  demoRows = new Set(acc.values());
  taste = kept.taste;
  sugs = kept.sugs;
  kept.eg.forEach((s, n) => (EXAMPLES[n].s = s));
  S.pile = kept.pile;
}
applyLook();
tab(kept?.tab || 'home');
loadPicks().then(() => {
  if (S.tab === 'discover') discover();
});
(async () => {
  sample = (await window.claude?.use('sample')) || null;
  const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]),
    id = await user?.id();
  me = (await user?.me?.()) || {};
  if (!db || !id) return render();
  store = db.collection('data/users/' + id);
  store.onSnapshot(
    s => {
      if (s.metadata.fromCache && !loaded && !s.docs.length) return;
      const first = !loaded;
      if (!s.metadata.fromCache) loaded = true;
      const fresh = loadDocs(s.docs),
        left = s.metadata.stash;
      if (left)
        for (const k in left) {
          adopt(k, left[k].mine);
          lastSaved[k] = left[k].base;
          dirty.add(k);
        }
      if ((fresh || left || first) && !document.activeElement?.matches('input,textarea')) render();
      showSaved(!loaded);
      if (first && loaded) keepDay();
      if (loaded) ytExpire();
      if (first && loaded && window.FC_YT) ytBack();
      else if (first && loaded && guideDue() && !S.panel && !$('dlg').open) guide();
      if (first && loaded && !demo && Date.now() - (points[0]?.at || 0) > 6048e5) setTimeout(() => keepPoint('Weekly copy'), 4000);
      if (loaded && dirty.size) {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(flush, 300);
      }
    },
    () => {
      store = null;
      showSaved();
    },
  );
})();
