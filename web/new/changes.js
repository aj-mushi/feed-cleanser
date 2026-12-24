// What changed between two complete lists of the same platform. Names are only given when both lists were complete,
// so a few screenshots, a typed list or a number from a profile can never say that somebody left.
const lastWhole = (p, k) => {
  const l = counts[p] || [];
  for (let q = l.length - 1; q >= 0; q--)
    if (l[q][k] != null && l[q][k + 'Src'] === 'Import' && (l[q][k + 'At'] ?? l[q].at) === l[q].at) return {at: l[q].at, n: l[q][k]};
  return null;
};
// before: the accounts as they are. r: the new file. Runs before the import is applied.
function compareLists(before, p, r, whole, now) {
  const out = {p, at: now},
    mine = [...before.values()].filter(a => a.p === p),
    cut = l => ({n: l.length, l: l.slice(0, 150)});
  for (const [k, has, on] of [
    ['fol', r.hasFol, 'f'],
    ['fans', r.hasFans, 'b'],
  ]) {
    const was = whole && has ? lastWhole(p, k) : null;
    if (!was) continue;
    const old = new Map(mine.filter(a => a[on]).map(a => [a.h.toLowerCase(), a]));
    // An account you marked as unfollowed is your own doing, not news.
    out[k] = {
      since: was.at,
      was: old.size,
      now: r[k].size,
      came: cut([...r[k]].filter(([h]) => !old.has(h)).map(x => x[1].h)),
      left: cut([...old].filter(([h, a]) => !r[k].has(h) && !(k === 'fol' && a.d === 'done')).map(x => x[1].h)),
    };
  }
  // A channel that is gone from the list is gone from here too, so its name is kept with the news.
  if (p === 'yt' && out.fol) out.names = Object.fromEntries(out.fol.left.l.map(h => [h, before.get(idOf(p, h))?.n || '']));
  return out.fol || out.fans ? out : null;
}
const keepChanges = c => {
  if (c) {
    taste.log = [...(taste.log || []), c].slice(-4);
    touch('me');
  }
};
const lastChange = () => (taste.log || []).findLast(c => ui.plat === 'all' || c.p === ui.plat);
const PARTS = [
  ['fol', 'came', 'plus', 'You now follow', 'var(--good)'],
  ['fol', 'left', 'minus', 'You no longer follow', 'var(--warn)'],
  ['fans', 'came', 'user-plus', 'New followers', 'var(--good)'],
  ['fans', 'left', 'user-minus', 'Stopped following you', 'var(--warn)'],
];
const partsOf = c => PARTS.filter(([k]) => c[k]);
const span = c => {
  const s = (c.fol || c.fans).since;
  return `${day(s)} to ${day(c.at)}`;
};
const signed = n => (n > 0 ? '+' + fmt(n) : n < 0 ? '−' + fmt(-n) : 'no change');
function changesSheet(c = lastChange()) {
  if (!c) return;
  const line = (h, k) => {
    const a = acc.get(idOf(c.p, h)) || {p: c.p, h, n: c.names?.[h]};
    return `<a class="item" href="${esc(url(a))}" target="_blank" rel="noopener noreferrer"><span class="av" aria-hidden="true">${initials(a)}</span><span class="t"><b>${esc(nameOf(a))}</b><span class="q">${esc(underOf(a))}</span></span><span style="padding:0 10px;color:var(--quiet)">${i('arrow-up-right')}</span></a>`;
  };
  sheet(`<h2 id="dlgT">What changed</h2><p class="q s">${PLATFORMS[c.p].name}, ${span(c)}${c.fol ? `. Following ${fmt(c.fol.was)} to ${fmt(c.fol.now)}` : ''}${c.fans ? `. Followers ${fmt(c.fans.was)} to ${fmt(c.fans.now)}` : ''}.</p>
  ${partsOf(c)
    .map(([k, w, ic, t, col]) => {
      const x = c[k][w];
      return `<details class="box" ${x.n && x.n < 6 ? 'open' : ''}><summary class="sumrow"><span style="color:${col}">${i(ic)}</span>${t}<b>${fmt(x.n)}</b></summary>${x.l
        .slice(0, 60)
        .map(h => line(h, k))
        .join('')}${x.n > 60 ? `<p class="q s" style="padding:10px 16px;margin:0">The first 60 of ${fmt(x.n)}.</p>` : ''}</details>`;
    })
    .join('')}
  <p class="q s">Compares two complete lists. Someone who changed their username, or closed their account, shows here too.</p>`);
}
const changesCard = () => {
  const c = lastChange();
  if (!c) return '';
  return `<div class="sec"><h2>Since ${day((c.fol || c.fans).since)}</h2><button class="box chg" data-a="changes" aria-label="What changed">${partsOf(
    c,
  )
    .map(
      ([k, w, ic, t]) =>
        `<span>${i(ic)}<b>${fmt(c[k][w].n)}</b><span class="q">${{'fol came': 'new', 'fol left': 'gone', 'fans came': 'followers', 'fans left': 'left you'}[k + ' ' + w]}</span></span>`,
    )
    .join('')}</button></div>`;
};
// The bubbles on Home count an account under each of its topics, so they add up to more than the score does. This says why.
function bubblesNote() {
  const l = following()
      .filter(a => a.k !== 'person' && a.c > 1 && !['queue', 'done'].includes(a.d))
      .map(a => [a, (a.t || []).filter(t => taste.w[t] > 0).length])
      .filter(x => x[1]),
    sum = l.reduce((n, x) => n + x[1], 0),
    twice = l.filter(x => x[1] > 1).length,
    mixed = l.filter(x => J(x[0]).v === 'unsure').length;
  if (!twice && !mixed) return '';
  return `<p class="q s">The violet bubbles add up to ${fmt(sum)}. ${[twice && `${plural(twice, 'account')} ${twice === 1 ? 'is' : 'are'} in more than one`, mixed && `${plural(mixed, 'account')} also ${mixed === 1 ? 'posts' : 'post'} about something you want less of, so ${mixed === 1 ? 'it is' : 'they are'} not counted as fitting`].filter(Boolean).join(', and ')}.</p>`;
}
// How the percentage is worked out, with the person's own numbers.
function scoreSheet() {
  const n = T(following().filter(a => a.d !== 'done')),
    line = (t, v, s = '') =>
      `<div class="sumrow"><span>${t}${s ? `<span class="q s" style="display:block">${s}</span>` : ''}</span><b>${v}</b></div>`;
  sheet(
    `<h2 id="dlgT">${n.enough ? n.score + '% fits you' : 'No score yet'}</h2>${n.enough ? '' : '<p class="q">A score needs six in ten accounts read first.</p>'}<div class="box">${line('Fit what you want', fmt(n.fits), 'About a topic you want more of')}${line('Kept by you', fmt(n.kept))}${line('Counted accounts', fmt(n.read), `Left out: ${plural(n.person, 'person', 'people')} you know${n.unread ? `, ${fmt(n.unread)} not read` : ''}`)}</div>${n.enough ? `<p>${fmt(n.fits)} + ${fmt(n.kept)}, out of ${fmt(n.read)}, is <b>${n.score}%</b>.</p>` : ''}${n.goal && n.after > n.score ? `<p class="q s">Without the ${fmt(n.off)} off-topic ones it would be ${n.after}%.</p>` : ''}${bubblesNote()}<p class="q s">It measures who you follow, not what each app decides to show you.</p>`,
  );
}
