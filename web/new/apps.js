'use strict';
// Which apps a person uses. They choose at the start, and can add or remove one at any time from + or Profile.
const ORDER = ['ig', 'yt', 'tt', 'x', 'th'];
const LATER = {fb: 'Facebook'};
const LOOKS = {ig: 'instagram-logo', tt: 'tiktok-logo', yt: 'youtube-logo', x: 'x-logo', th: 'threads-logo', fb: 'facebook-logo'};
// People from before this choice existed keep every app they already have a list for.
const apps = () => {
  const all = ORDER,
    mine = all.filter(p => taste.apps?.includes(p));
  if (mine.length) return mine;
  const has = demo ? [] : all.filter(p => following(p).length);
  return has.length ? has : all.filter(p => p !== 'yt');
};
const HINT = {ig: 'Export file', tt: 'Export file', yt: 'Connect or file', x: 'Screenshots', th: 'File or screenshots'};
const pickGrid = on =>
  `<div class="appgrid" role="group" aria-label="Apps">${ORDER.map(
    p =>
      `<button type="button" class="appcard" data-app="${p}" aria-pressed="${on.has(p)}"><span class="appic">${i(LOOKS[p])}</span><b>${PLATFORMS[p].name}</b><small>${HINT[p]}</small><i class="tick">${i('check-b')}</i></button>`,
  ).join('')}${Object.entries(LATER)
    .map(([p, n]) => `<div class="appcard off"><span class="appic">${i(LOOKS[p])}</span><b>${n}</b><small>Coming later</small></div>`)
    .join('')}</div>`;
// Tap cards, or slide a finger across several.
function wirePick(el, on, changed) {
  let drag = null;
  const flip = (b, want) => {
    const p = b.dataset.app;
    if (on.has(p) === want) return;
    want ? on.add(p) : on.delete(p);
    b.setAttribute('aria-pressed', want);
    navigator.vibrate?.(4);
    changed();
  };
  el.onpointerdown = e => {
    const b = e.target.closest('[data-app]');
    if (b) drag = {b, want: !on.has(b.dataset.app), moved: false};
  };
  el.onpointermove = e => {
    if (!drag) return;
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-app]');
    if (b && b !== drag.b && !drag.moved) {
      drag.moved = true;
      flip(drag.b, drag.want);
    }
    if (b && drag.moved) flip(b, drag.want);
  };
  el.onpointerup = el.onpointercancel = () => {
    if (drag?.moved) setTimeout(() => (drag = null), 0);
    else drag = null;
  };
  el.onclick = e => {
    const b = e.target.closest('[data-app]');
    if (b && !drag?.moved) flip(b, !on.has(b.dataset.app));
  };
}
function appsSheet() {
  const on = new Set(apps());
  sheet(
    `<h2 id="dlgT">Your apps</h2><p class="q">Only these are shown. Taking one away hides its list, and does not delete it.</p>${pickGrid(on)}<button class="cta" id="appSave"></button>`,
  );
  const paint = () => {
    $('appSave').disabled = !on.size;
    $('appSave').textContent = on.size ? 'Save' : 'Choose at least one';
  };
  wirePick($('dlg').querySelector('.appgrid'), on, paint);
  paint();
  $('appSave').onclick = () => {
    taste.apps = ORDER.filter(p => on.has(p));
    if (!on.has(ui.plat)) ui.plat = 'all';
    touch('me');
    shut();
    render();
  };
}

// ---------- The fan ----------
// Press + and slide to an app, then let go. Or tap +, and tap an app.
let fanOpen = null;
function fan(btn) {
  const items = [...apps().map(p => [p, LOOKS[p], PLATFORMS[p].name]), ['add', 'squares-four', 'Add or remove apps']],
    b = btn.getBoundingClientRect(),
    x = b.x + b.width / 2,
    y = b.y + b.height / 2,
    n = items.length,
    R = Math.max(128, ((n - 1) * 66) / (Math.PI * 0.45)),
    el = document.createElement('div');
  el.className = 'fan';
  el.innerHTML = `<p class="fanname" aria-hidden="true" style="bottom:${innerHeight - y + R + 74}px">Import from</p>${items
    .map(([k, ic, name], j) => {
      // From just above the dock round to straight up, and a little past it where there is room.
      const a = ((172 - (j * 81) / Math.max(1, n - 1)) * Math.PI) / 180,
        dx = Math.cos(a) * R,
        dy = -Math.sin(a) * R - 14;
      return `<button data-fan="${k}" aria-label="${name}" style="left:${x}px;top:${y}px;--x:${dx}px;--y:${dy}px;--n:${j}" class="${k === 'add' ? 'more' : ''}">${i(ic)}</button>`;
    })
    .join('')}<button class="fanx round" data-fan="" aria-label="Close" style="left:${x}px;top:${y}px">${i('x-b')}</button>`;
  $('app').append(el);
  void el.offsetWidth;
  el.classList.add('on');
  fanOpen = el;
  btn.setAttribute('aria-expanded', 'true');
}
function fanNear(x, y) {
  let best = null,
    far = 46;
  for (const b of fanOpen.querySelectorAll('[data-fan]:not(.fanx)')) {
    const r = b.getBoundingClientRect(),
      d = Math.hypot(x - r.x - r.width / 2, y - r.y - r.height / 2);
    if (d < far) {
      far = d;
      best = b;
    }
  }
  for (const b of fanOpen.querySelectorAll('.near')) if (b !== best) b.classList.remove('near');
  if (best && !best.classList.contains('near')) {
    best.classList.add('near');
    navigator.vibrate?.(4);
  }
  fanOpen.querySelector('.fanname').textContent = best ? best.getAttribute('aria-label') : 'Import from';
  return best;
}
function fanShut(k) {
  const el = fanOpen;
  if (!el) return;
  fanOpen = null;
  $('tabs').querySelector('.plus').removeAttribute('aria-expanded');
  el.classList.remove('on');
  setTimeout(() => el.remove(), CALM.matches ? 0 : 220);
  if (k === 'add') return appsSheet();
  if (k) {
    ui.imp = k;
    pend = null;
    $('import').innerHTML = '';
    tab('import');
  }
}
{
  let hold = null;
  document.addEventListener('pointerdown', e => {
    const btn = e.target.closest?.('.plus');
    if (!btn || fanOpen) return;
    hold = {id: e.pointerId, x: e.clientX, y: e.clientY, far: false};
    fan(btn);
  });
  addEventListener('pointermove', e => {
    if (!hold || e.pointerId !== hold.id || !fanOpen) return;
    if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 24) hold.far = true;
    fanNear(e.clientX, e.clientY);
  });
  addEventListener('pointerup', e => {
    if (!hold || e.pointerId !== hold.id) return;
    const far = hold.far;
    hold = null;
    // A tap leaves the fan open. A slide chooses what is under the finger, or closes it.
    if (fanOpen && far) fanShut(fanNear(e.clientX, e.clientY)?.dataset.fan || '');
  });
  addEventListener('pointercancel', () => (hold = null));
  document.addEventListener(
    'click',
    e => {
      if (e.target.closest?.('.plus')) {
        e.stopPropagation();
        if (!fanOpen && !e.detail) fan(e.target.closest('.plus'));
        return;
      }
      if (!fanOpen || !e.target.closest?.('.fan')) return;
      e.stopPropagation();
      fanShut(e.target.closest('[data-fan]')?.dataset.fan || '');
    },
    true,
  );
  document.addEventListener('keydown', e => e.key === 'Escape' && fanOpen && fanShut(''));
}

// ---------- YouTube ----------
const ytCard = () =>
  `<div class="ytcard"><span class="appic big">${i('youtube-logo')}</span><h2>Connect YouTube</h2><p class="q">Your subscriptions load by themselves. Google asks you first.</p><button class="cta" data-a="ytconnect">${i('google-logo')}Continue with Google</button><ul class="can"><li>${i('check')}Can see the channels you subscribe to</li><li>${i('x')}Cannot subscribe, unsubscribe, post or comment</li><li>${i('x')}Never sees your Google password</li></ul></div>
  <div class="sec"><h2>Or use a file</h2><div class="box"><label class="sumrow" style="min-height:58px;cursor:pointer">${i('file-zip')}Google Takeout file<b>Choose</b><input type="file" id="fFile" multiple accept=".zip,.csv" class="hid"></label></div><p class="q s" style="margin:10px 6px 0">Read on this phone and never uploaded. In Google Takeout, choose YouTube, then only subscriptions.</p></div>`;
