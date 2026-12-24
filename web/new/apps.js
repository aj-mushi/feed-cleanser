'use strict';
// Which apps a person uses. They choose at the start, and can add or remove one at any time from + or Profile.
const ORDER = ['ig', 'yt', 'tt', 'x', 'th'];
const LATER = {fb: 'Facebook'};
const LOOKS = {ig: 'instagram-logo', tt: 'tiktok-logo', yt: 'youtube-logo', x: 'x-logo', th: 'threads-logo', fb: 'facebook-logo'};
// People from before this choice existed, and those who skipped it, keep the four apps the app always had.
const apps = () => {
  const mine = ORDER.filter(p => taste.apps?.includes(p));
  return mine.length ? mine : ORDER.filter(p => p !== 'yt');
};
// The sample accounts are shown even to somebody who chose only apps that have no samples.
const shownApps = () => {
  const on = new Set(apps());
  if (!demo || [...acc.values()].some(a => on.has(a.p))) return on;
  return new Set(ORDER);
};
const HINT = {ig: 'Export file', tt: 'Export file', yt: 'Google Takeout file', x: 'Screenshots', th: 'File or screenshots'};
const pickGrid = on =>
  `<div class="appgrid" role="group" aria-label="Apps">${ORDER.map(
    p =>
      `<button type="button" class="appcard" data-app="${p}" aria-pressed="${on.has(p)}"><span class="appic">${i(LOOKS[p])}</span><b>${PLATFORMS[p].name}</b><small>${HINT[p]}</small><i class="chk">${i('check-b')}</i></button>`,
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
    // On a computer the app is a column in the middle of the window, so places are counted from its own corner.
    home = $('app').getBoundingClientRect(),
    x = b.x + b.width / 2 - home.x - $('app').clientLeft,
    y = b.y + b.height / 2 - home.y - $('app').clientTop,
    n = items.length,
    R = Math.max(128, ((n - 1) * 66) / (Math.PI * 0.45)),
    el = document.createElement('div');
  el.className = 'fan';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Import from');
  el.innerHTML = `<p class="fanname" aria-hidden="true" style="bottom:${$('app').clientHeight - y + R + 74}px">Import from</p>${items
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
  document.querySelector('main').inert = true;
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
  document.querySelector('main').inert = false;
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
    // iPhones send no click for a touch on an empty part of the page, so touching beside the fan is noticed here.
    if (!hold && fanOpen && e.target === fanOpen) return fanShut('');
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
        // A keyboard or a screen reader presses it without a finger.
        if (!fanOpen && !e.detail) {
          fan(e.target.closest('.plus'));
          fanOpen.querySelector('button').focus();
        }
        return;
      }
      if (!fanOpen || !e.target.closest?.('.fan')) return;
      e.stopPropagation();
      fanShut(e.target.closest('[data-fan]')?.dataset.fan || '');
    },
    true,
  );
  document.addEventListener('keydown', e => {
    if (!fanOpen) return;
    if (e.key === 'Escape') {
      fanShut('');
      $('tabs').querySelector('.plus').focus();
    }
    if (e.key === 'Tab') {
      // Focus goes round the fan, never behind it.
      const l = [...fanOpen.querySelectorAll('button')],
        at = l.indexOf(document.activeElement);
      e.preventDefault();
      l[(at + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus();
    }
  });
  addEventListener('resize', () => fanShut(''));
}
