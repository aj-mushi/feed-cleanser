// Target mix: how much of what you follow should be about each topic. Saved as taste.mix = {topic: percent}.
// An account counts once in total, split equally between its topics. People you know, unclear and queued accounts are left out.
const REST = 'Everything else';
function shares(l = following()) {
  const by = {};
  let n = 0;
  for (const a of l)
    if (a.k !== 'person' && a.c > 1 && a.t?.length && !['queue', 'done'].includes(a.d)) {
      n++;
      for (const t of a.t) by[t] = (by[t] || 0) + 1 / a.t.length;
    }
  return {n, of: t => (n ? ((by[t] || 0) * 100) / n : 0)};
}
const mixGaps = () => {
  const m = taste.mix;
  if (!m) return null;
  const s = shares(),
    named = Object.keys(m).filter(t => t !== REST),
    rows = named.map(t => ({t, want: m[t], now: s.of(t)}));
  if (m[REST]) rows.push({t: REST, want: m[REST], now: Math.max(0, (s.n ? 100 : 0) - rows.reduce((x, r) => x + r.now, 0))});
  return {n: s.n, rows: rows.map(r => ({...r, gap: Math.round(r.want) - Math.round(r.now)}))};
};
function mixCard() {
  const g = mixGaps();
  if (!g)
    return demo && !store
      ? ''
      : `<button class="box sumrow" data-a="mix" style="width:100%;min-height:58px;margin-top:22px;text-align:left"><span style="color:var(--tint)">${i('chart-pie-slice')}</span>Set a target mix<span style="margin-left:auto;color:var(--quiet)">${i('caret-right')}</span></button>`;
  const top = Math.max(...g.rows.map(r => Math.max(r.want, r.now)), 1);
  return `<div class="sec"><h2>Your mix</h2><div class="box mix">${g.rows.map(r => `<button ${r.t === REST ? 'disabled' : `data-a="mixgo" data-k="${esc(r.t)}"`} aria-label="${esc(r.t)}: ${Math.round(r.now)}% now, target ${r.want}%"><span class="mt">${r.t === REST ? '' : i(faceOf(r.t))}${esc(r.t)}</span><span class="mv"><b>${Math.round(r.now)}%</b> of ${r.want}%</span><span class="mb"><i style="width:${(r.now * 100) / top}%"></i><u style="left:${(r.want * 100) / top}%"></u></span><span class="q s mg">${!r.gap ? 'On target' : `${Math.abs(r.gap)} ${Math.abs(r.gap) === 1 ? 'point' : 'points'} ${r.gap > 0 ? 'short' : 'over'}`}</span></button>`).join('')}<p class="q s">From ${plural(g.n, 'account')} with a clear topic. It measures who you follow, not what the apps show you.</p><button class="link" data-a="mix">Change targets</button></div></div>`;
}
function mixSheet(m, msg = '') {
  if (!m) {
    m = {...taste.mix};
    if (!taste.mix) {
      const w = topicsAll()
          .filter(t => taste.w[t] > 0)
          .slice(0, 5),
        each = w.length ? Math.floor(80 / w.length / 5) * 5 : 0;
      for (const t of w) m[t] = each;
      m[REST] = 100 - each * w.length;
    }
  }
  S.mix = m;
  m[REST] ??= 0;
  const s = shares(),
    names = [...Object.keys(m).filter(t => t !== REST), REST];
  sheet(`<h2 id="dlgT">Target mix</h2><div class="box">${names.map(t => `<div class="dial"><span class="t">${esc(t)}<span>${t === REST ? '' : Math.round(s.of(t)) + '% now'}</span></span><div class="step"><button data-a="mixstep" data-k="${esc(t)}|-5" aria-label="Less ${esc(t)}">${i('minus-b')}</button><input data-mix="${esc(t)}" inputmode="numeric" maxlength="3" value="${m[t]}" aria-label="${esc(t)}, percent"><button data-a="mixstep" data-k="${esc(t)}|5" aria-label="More ${esc(t)}">${i('plus-b')}</button></div></div>`).join('')}</div>
  <div class="picks">${topicsAll()
    .filter(t => !(t in m) && !(taste.w[t] < 0))
    .sort((x, y) => (taste.w[y] || 0) - (taste.w[x] || 0))
    .slice(0, 8)
    .map(t => `<button data-a="mixadd" data-k="${esc(t)}">${i('plus')}${esc(t)}</button>`)
    .join('')}</div>
  <p id="mixSum" role="status"></p>${msg ? `<p role="alert" style="color:var(--warn)">${esc(msg)}</p>` : ''}<div class="two">${taste.mix ? '<button class="cta plain" data-a="mixoff">Remove</button>' : '<button class="cta plain" data-a="shut">Cancel</button>'}<button class="cta" id="mixOk" data-a="mixset">${i('check-b')}Save</button></div>`);
  mixSum();
}
const mixTotal = () => Object.values(S.mix).reduce((a, b) => a + b, 0);
function mixSum() {
  const n = mixTotal(),
    left = 100 - n,
    ok = n === 100 && Object.keys(S.mix).some(t => t !== REST && S.mix[t] > 0);
  $('mixOk').disabled = !ok;
  $('mixSum').innerHTML =
    `<b>${n}%</b> ${n === 100 ? (ok ? 'in total' : 'in total. Give at least one topic a share.') : left > 0 ? `in total. ${left}% left to give.` : `in total. ${-left}% too much.`}${left > 0 || (S.mix[REST] + left >= 0 && left < 0) ? ` <button class="link" data-a="mixrest" style="min-height:44px">${left > 0 ? 'Give it to' : 'Take it from'} everything else</button>` : ''}`;
}
$('dlg').addEventListener('input', e => {
  const t = e.target.dataset.mix;
  if (t == null) return;
  const v = e.target.value.replace(/\D/g, '');
  S.mix[t] = Math.min(100, +v || 0);
  mixSum();
});

// ---------- Trends ----------
// One reading a day of the score, saved as taste.days['2026-12-23'] = [score, accounts followed]. Days without a visit stay empty.
const dayKey = t => {
  const d = new Date(t);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
function keepDay() {
  if (demo || !loaded) return;
  const l = following('all').filter(a => a.d !== 'done'),
    n = T(l),
    k = dayKey(Date.now()),
    v = [n.enough ? n.score : null, l.length];
  if (!l.length || JSON.stringify(taste.days?.[k]) === JSON.stringify(v)) return;
  const d = {...taste.days, [k]: v},
    old = Object.keys(d).sort().slice(0, -400);
  for (const x of old) delete d[x];
  taste.days = d;
  touch('me');
}
const RANGE = {1: '24 hours', 7: '7 days', 30: '30 days'},
  DAY = 864e5;
const scoreLine = () =>
  Object.entries(taste.days || {})
    .filter(([, v]) => v[0] != null)
    .map(([k, v]) => ({t: new Date(k + 'T12:00').getTime(), v: v[0]}))
    .sort((a, b) => a.t - b.t);
const folLine = p => observed(counts[p], 'fol').map(r => ({t: r.at, v: r.fol}));
// Lines join readings. A gap of more than two days is dashed, because nobody knows what happened in between.
function lineChart(all, days, unit, title) {
  const now = Date.now(),
    l = all.filter(r => r.t >= now - days * DAY),
    f = v => fmt(v) + unit;
  if (l.length < 2)
    return `<div class="tr"><p class="s"><b>${title}</b></p><p class="q s">${l.length ? `One reading in the last ${RANGE[days]}: ${f(l[0].v)}. Another one will start the line.` : `No reading in the last ${RANGE[days]}.${all.length ? ` The latest is ${f(all.at(-1).v)}, ${day(all.at(-1).t)}.` : ''}`}</p></div>`;
  const W = 320,
    H = 116,
    lo = Math.min(...l.map(r => r.v)),
    hi = Math.max(...l.map(r => r.v)),
    pad = Math.max(1, (hi - lo) * 0.15),
    t0 = l[0].t,
    t1 = l.at(-1).t,
    x = r => 8 + ((r.t - t0) / Math.max(1, t1 - t0)) * (W - 16),
    y = r => H - 12 - ((r.v - lo + pad) / (hi - lo + pad * 2)) * (H - 24),
    d = l.at(-1).v - l[0].v,
    pts = l.map(r => [x(r).toFixed(1), y(r).toFixed(1), `${f(r.v)}, ${day(r.t)}`]);
  return `<div class="tr" data-pts="${esc(JSON.stringify(pts))}"><p class="s trh"><b>${title}</b><span class="trv">${f(l.at(-1).v)} <span class="q">${d ? signed(d) + (unit ? ' points' : '') : 'no change'}</span></span></p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}: ${f(l[0].v)} on ${day(t0)}, ${f(l.at(-1).v)} on ${day(t1)}"><path class="gr" d="M0 ${H - 1}H${W}"/>${l
    .slice(1)
    .map(
      (r, q) =>
        `<path class="ln" ${r.t - l[q].t > 2 * DAY ? 'stroke-dasharray="2 6"' : ''} d="M${pts[q][0]} ${pts[q][1]}L${pts[q + 1][0]} ${pts[q + 1][1]}"/>`,
    )
    .join(
      '',
    )}<circle class="pt" r="4.5" cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}"/><g class="hv" hidden><path class="gr"/><circle class="pt" r="5.5"/></g></svg><p class="q s trd"><span>${day(t0)}</span><span class="trt" aria-hidden="true"></span><span>${day(t1)}</span></p>
  <details><summary class="link">All ${l.length} readings</summary><table><tbody>${[...l]
    .reverse()
    .map(r => `<tr><th scope="row">${day(r.t)}</th><td>${f(r.v)}</td></tr>`)
    .join('')}</tbody></table></details></div>`;
}
// This month, counted from the decisions themselves, so undoing one changes the total straight away.
function monthSummary(now = new Date()) {
  const from = new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
    out = [...acc.values()].filter(a => a.d === 'done' && a.at2 >= from && (ui.plat === 'all' || a.p === ui.plat)),
    days = scoreLine().filter(r => r.t >= from);
  return {
    name: now.toLocaleDateString(undefined, {month: 'long'}),
    un: out.length,
    ok: out.filter(a => a.ok).length,
    from: days.length > 1 ? days[0].v : null,
    to: days.length > 1 ? days.at(-1).v : null,
  };
}
function trendSheet(days = S.range || 30) {
  S.range = days;
  const ps = Object.keys(PLATFORMS).filter(p => (ui.plat === 'all' || p === ui.plat) && folLine(p).length),
    m = monthSummary(),
    line = (ic, t, v) => `<div class="sumrow">${i(ic)}<span>${t}</span><b>${v}</b></div>`;
  sheet(`<h2 id="dlgT">Trends</h2>${slide(['1', '7', '30'], String(days), 'range', k => `>${{1: '24 h', 7: '7 days', 30: '30 days'}[k]}`).replace('class="seg"', 'class="seg" style="margin:0"')}<div class="box">${lineChart(scoreLine(), days, '%', 'Fits you, all platforms')}</div>${ps.map(p => `<div class="box">${lineChart(folLine(p), days, '', `Following on ${PLATFORMS[p].name}`)}</div>`).join('')}
  <h3 class="mh">${esc(m.name)}</h3><div class="box">${line('user-minus', 'Unfollowed, as you told the app', fmt(m.un))}${line('check', 'Confirmed by a later list', fmt(m.ok))}${line('sparkle', 'Fits you', m.from == null ? 'Too early' : `${m.from}% to ${m.to}%`)}</div><p class="q s">The score is noted once on each day you open the app. Following changes only when you import a list or add your totals. Days without a reading are left empty, never counted as zero.</p>`);
}
const trendCard = () =>
  demo
    ? ''
    : `<button class="box sumrow" data-a="trends" style="width:100%;min-height:58px;margin-top:10px;text-align:left"><span style="color:var(--tint)">${i('chart-line-up')}</span>Trends<span style="margin-left:auto;color:var(--quiet)">${i('caret-right')}</span></button>`;
{
  const move = e => {
    const s = e.target.closest?.('.tr svg'),
      box = s?.closest('.tr');
    if (!box) return;
    const r = s.getBoundingClientRect(),
      X = ((e.clientX - r.left) / r.width) * 320,
      p = JSON.parse(box.dataset.pts).reduce((a, b) => (Math.abs(b[0] - X) < Math.abs(a[0] - X) ? b : a)),
      g = s.querySelector('.hv');
    g.removeAttribute('hidden');
    g.querySelector('path').setAttribute('d', `M${p[0]} 0V115`);
    g.querySelector('circle').setAttribute('cx', p[0]);
    g.querySelector('circle').setAttribute('cy', p[1]);
    box.querySelector('.trt').textContent = p[2];
  };
  for (const n of ['pointermove', 'pointerdown']) $('dlg').addEventListener(n, move);
}
