// Your own profiles and their totals. Saved the same way as in the current app: taste.profiles[platform] = {h, a}, readings in counts,
// and an earlier profile's totals under taste.past, so two different profiles are never compared with each other.
const prof = k => taste.profiles?.[k] || {},
  pastKey = (k, h) => k + ':' + h.toLowerCase(),
  setProf = (k, x) => {
    taste.profiles = {...taste.profiles, [k]: x};
    touch('me');
  };
const okPic = a => (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a || '') && a.length < 40000 ? a : '');
const face = k =>
  okPic(prof(k).a) ? `<img class="av" src="${okPic(prof(k).a)}" alt="">` : `<span class="av" aria-hidden="true">${logo(k)}</span>`;
const pastOf = k =>
  Object.entries(taste.past || {})
    .filter(([x]) => x.startsWith(k + ':') && x !== pastKey(k, prof(k).h || ''))
    .map(x => x[1].h);
const totalsCard = () =>
  `<div class="box tots">${apps()
    .filter(k => k !== 'yt')
    .map(k => {
      const p = PLATFORMS[k],
        r = f => readingOf(counts[k], f),
        a = r('fans'),
        b = r('fol');
      return `<button data-a="totals" data-k="${k}" aria-label="${p.name}: ${a ? fmt(a.n) + ' followers' : 'followers not set'}, ${b ? fmt(b.n) + ' following' : 'following not set'}">${face(k)}${a || b ? `<b>${a ? fmt(a.n) : '–'}</b><span class="q">followers</span><b>${b ? fmt(b.n) : '–'}</b><span class="q">following</span>` : `<span class="q add">${i('plus-b')}</span>`}</button>`;
    })
    .join('')}</div>`;
function totalsSheet(k, msg = '') {
  const me = prof(k),
    p = PLATFORMS[k],
    box = (f, t) => {
      const r = readingOf(counts[k], f),
        l = observed(counts[k], f),
        was = l.at(-2),
        diff = r && was ? r.n - was[f] : null;
      return `<label class="tot"><span class="q s">${t}</span><input id="t_${f}" inputmode="numeric" maxlength="13" autocomplete="off" placeholder="${r ? fmt(r.n) : '–'}" aria-label="${t}, ${r ? 'now ' + fmt(r.n) : 'not set'}"><span class="q s">${r ? `${esc(r.src || 'Import')}, ${day(r.at)}` : 'Not set yet'}${diff ? `<br>${signed(diff)} since ${day(was.at)}` : ''}</span></label>`;
    },
    n = following(k).length;
  sheet(`<form id="totForm" data-k="${k}" style="display:grid;gap:16px"><div class="who"><label class="pic" aria-label="${okPic(me.a) ? 'Change' : 'Add'} picture">${face(k)}<input type="file" id="tPic" accept="image/*"></label><div style="flex:1"><h2 id="dlgT">${p.name}</h2><span class="at">${me.h ? esc(me.h) : 'Your profile'}</span></div></div>
  <input id="tName" maxlength="${p.max + 1}" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" value="${esc(me.h || '')}" placeholder="Your username" aria-label="Your ${p.name} username">
  <div class="two">${box('fans', 'Followers')}${box('fol', 'Following')}</div>${msg ? `<p role="alert" style="color:var(--warn)">${esc(msg)}</p>` : ''}
  <div class="two"><button type="button" class="cta plain" data-a="totshot" data-k="${k}">${i('images')}Screenshot</button><button class="cta">${i('check-b')}Save</button></div>
  <p class="q s">${!demo && n ? `Your list here holds ${plural(n, 'account')}. ` : ''}This only labels your totals. It does not sign in to ${p.name}.</p>${pastOf(
    k,
  )
    .map(h => `<button type="button" class="link" data-a="totswitch" data-k="${esc(k + ':' + h)}">Switch to ${esc(h)}</button>`)
    .join('')}</form>`);
  $('tPic').onchange = e => e.target.files[0] && takePic(k, e.target.files[0]);
}
async function takePic(k, f) {
  try {
    const b = await createImageBitmap(f),
      n = Math.min(b.width, b.height),
      c = document.createElement('canvas');
    c.width = c.height = 120;
    c.getContext('2d').drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, 120, 120);
    const a = c.toDataURL('image/jpeg', 0.82);
    if (!okPic(a)) throw 0;
    const typed = $('tName')?.value;
    setProf(k, {...prof(k), a});
    totalsSheet(k);
    if (typed != null) $('tName').value = typed;
  } catch {
    toast('That picture could not be read');
  }
}
function saveTotals(k, sure) {
  const raw = $('tName').value.trim(),
    h = cleanHandle(raw, k),
    old = prof(k).h,
    num = f => {
      const s = $('t_' + f).value.replace(/[\s,.]/g, '');
      return s === '' ? null : /^\d{1,10}$/.test(s) ? +s : NaN;
    },
    x = {fans: num('fans'), fol: num('fol')};
  if (raw && !h) return totalsSheet(k, 'That is not a valid username.');
  if (Number.isNaN(x.fans) || Number.isNaN(x.fol)) return totalsSheet(k, 'Type whole numbers, such as 1240.');
  if (!sure && old && h && h.toLowerCase() !== old.toLowerCase() && counts[k]?.length) {
    S.tot = {k, h, x};
    return sheet(
      `<h2 id="dlgT">Is ${esc(h)} the same account?</h2><p class="q">Your saved totals belong to ${esc(old)}.</p><button class="cta" data-a="totsame">I changed my username</button><button class="cta plain" data-a="totother">It is a different account</button><button class="link" data-a="shut">Cancel</button>`,
    );
  }
  putTotals(k, h, x);
}
function putTotals(k, h, x) {
  if (h !== (prof(k).h || '')) setProf(k, {...prof(k), h});
  if (x.fans != null || x.fol != null) addCount(k, {...x, src: 'Typed'});
  profile();
  toast('Saved');
  render();
}
function switchProf(k, h, x) {
  const old = prof(k),
    past = {...taste.past};
  if (old.h) past[pastKey(k, old.h)] = {...old, counts: counts[k] || []};
  const next = past[pastKey(k, h)] || {h};
  delete past[pastKey(k, h)];
  taste.past = past;
  counts[k] = next.counts || [];
  setProf(k, {h: next.h, ...(next.a && {a: next.a})});
  putTotals(k, next.h, x || {});
  toast(`Showing ${next.h}. Import its list to review who it follows.`);
}

// ---------- Your feed in your own words ----------
// The AI proposes, the person decides: nothing is set until they have seen it and pressed Set.
function sayFeed(done) {
  S.say = {done};
  sheet(
    sample
      ? `<h2 id="dlgT">Your feed, in your words</h2><form id="sayForm" style="display:grid;gap:14px"><textarea id="sayX" rows="4" maxlength="600" style="border-radius:22px" placeholder="More Swahili tech and football. Less gossip, and no clickbait." aria-label="Describe the feed you want"></textarea><button class="cta" id="sayGo">${i('sparkle-b')}Suggest topics</button><p class="q s">These words and your topic names go to Groq, the AI service. Not your list.</p></form>`
      : `<h2 id="dlgT">Your feed, in your words</h2><p class="q">Sign in to have the AI turn a sentence into topics.</p><button class="cta" data-a="signin">Sign in</button>`,
  );
}
async function sayAsk() {
  const text = $('sayX').value.trim(),
    b = $('sayGo'),
    mine = S.say;
  if (!text) return $('sayX').focus();
  b.disabled = true;
  b.innerHTML = '<div class="dots" aria-label="Thinking"><i></i><i></i><i></i></div>';
  try {
    const o = await sample.ask('dials', {text, topics: topicsAll()});
    if (S.say !== mine || !$('sayX')) return;
    const all = new Map(topicsAll().map(t => [t.toLowerCase(), t])),
      tidy = l => [...new Set((Array.isArray(l) ? l : []).map(t => String(t).replace(/[;|]/g, '').trim().slice(0, 40)).filter(Boolean))],
      made = new Map(
        tidy(o.new)
          .slice(0, 4)
          .filter(t => !all.has(t.toLowerCase()))
          .map(t => [t.toLowerCase(), t]),
      );
    const out = new Map();
    for (const [l, v] of [
      [o.more, 1],
      [o.less, -1],
    ])
      for (const t of tidy(l)) {
        const name = all.get(t.toLowerCase()) || made.get(t.toLowerCase());
        if (name && !out.has(name)) out.set(name, {t: name, v, fresh: !all.has(name.toLowerCase()), on: true});
      }
    mine.l = [...out.values()];
    mine.l.length ? sayShow() : fail('No topics found in that. Try naming what you like.');
  } catch (e) {
    if (S.say === mine) fail(say(e));
  }
  function fail(t) {
    const b = $('sayGo');
    if (b) {
      b.disabled = false;
      b.innerHTML = i('sparkle-b') + 'Suggest topics';
    }
    toast(t);
  }
}
function sayShow() {
  const l = S.say.l,
    n = l.filter(x => x.on).length,
    part = (v, t) => {
      const m = l.filter(x => x.v === v);
      return m.length
        ? `<div><p class="q s" style="margin:0 4px 8px">${t}</p><div class="picks">${m.map(x => `<button data-a="saypick" data-k="${esc(x.t)}" aria-pressed="${x.on}">${i(faceOf(x.t))}${esc(x.t)}${x.fresh ? ' <small>new</small>' : ''}</button>`).join('')}</div></div>`
        : '';
    };
  sheet(
    `<h2 id="dlgT">Is this right?</h2>${part(1, 'More of')}${part(-1, 'Less of')}<p class="q s">Tap one to leave it out. Your other topics stay as they are.</p><div class="two"><button class="cta plain" data-a="shut">Cancel</button><button class="cta" data-a="sayset" ${n ? '' : 'disabled'}>${i('check-b')}Set ${n}</button></div>`,
  );
}
function saySet() {
  const {l, done} = S.say,
    on = l.filter(x => x.on),
    was = JSON.stringify([taste.w, taste.custom]);
  for (const x of on) {
    if (!topicsAll().includes(x.t)) taste.custom.push(x.t);
    taste.w[x.t] = x.v;
  }
  S.order = null;
  touch('me');
  shut();
  render();
  done?.(on);
  toast(
    `${plural(on.length, 'topic')} set`,
    done
      ? null
      : () => {
          [taste.w, taste.custom] = JSON.parse(was);
          S.order = null;
          touch('me');
        },
  );
}

// ---------- Before and after ----------
// Three kinds of number that are never mixed: what is only planned, what the person says they did, and what a list or profile showed.
function beforeAfter(p) {
  const mine = [...acc.values()].filter(a => a.p === p),
    done = mine.filter(a => a.d === 'done'),
    now = T(mine.filter(a => a.f && a.d !== 'done')),
    was = T(mine.filter(a => a.f || a.d === 'done').map(a => (a.d === 'done' ? {...a, d: ''} : a))),
    l = observed(counts[p], 'fol'),
    a = l[0],
    b = l.at(-1);
  return {
    p,
    planned: mine.filter(a => a.f && a.d === 'queue').length,
    said: done.length,
    seen: done.filter(a => a.ok && !a.f).length,
    score: done.length && now.enough && was.enough ? [was.score, now.score] : null,
    read: l.length > 1 && a.at !== b.at ? {from: a.fol, to: b.fol, at: a.at, now: b.at} : null,
    since: Math.min(...done.map(a => a.at2 || Infinity)),
  };
}
const baPlats = () =>
  demo
    ? []
    : apps().filter(p => {
        const x = beforeAfter(p);
        return x.said || x.read;
      });
const baCard = () => {
  const l = baPlats();
  return l.length
    ? `<button class="box sumrow" data-a="ba" style="width:100%;min-height:58px;margin-top:22px;text-align:left"><span style="color:var(--tint)">${i('arrows-clockwise')}</span>Before and after<span style="margin-left:auto;color:var(--quiet)">${i('caret-right')}</span></button>`
    : '';
};
async function baDraw(x, name) {
  await document.fonts.load('700 80px Display').catch(() => {});
  const c = document.createElement('canvas'),
    g = c.getContext('2d'),
    W = (c.width = 1080),
    H = (c.height = 1350),
    F = 'Display, -apple-system, sans-serif',
    T2 = '-apple-system, "SF Pro Text", system-ui, sans-serif';
  const text = (s, X, Y, font, col, al = 'center') => {
      g.font = font;
      g.fillStyle = col;
      g.textAlign = al;
      g.fillText(tr(s), X, Y);
    },
    ball = (X, Y, r, col, deep) => {
      g.save();
      if (deep) {
        g.shadowColor = '#7a35ff59';
        g.shadowBlur = 70;
        g.shadowOffsetY = 28;
      }
      g.fillStyle = col;
      g.beginPath();
      g.arc(X, Y, r, 0, 7);
      g.fill();
      g.restore();
      const s = g.createRadialGradient(X, Y - r * 0.3, r * 0.6, X, Y, r);
      s.addColorStop(0, '#0000');
      s.addColorStop(1, deep ? '#3c0a9c66' : '#16121f0d');
      g.fillStyle = s;
      g.beginPath();
      g.arc(X, Y, r, 0, 7);
      g.fill();
    };
  g.fillStyle = '#F0F2F5';
  g.fillRect(0, 0, W, H);
  text('My feed', 80, 150, `700 84px ${F}`, '#16121F', 'left');
  text(
    [PLATFORMS[x.p].name, name, day(x.read ? x.read.now : Date.now())].filter(Boolean).join(' · '),
    80,
    208,
    `500 34px ${T2}`,
    '#5B5769',
    'left',
  );
  ball(930, 150, 62, '#D9C8FF');
  ball(1010, 262, 30, '#fff');
  ball(150, 455, 38, '#fff');
  ball(985, 900, 50, '#DCE0E8');
  const big = x.score ? x.score.map(n => n + '%') : [fmt(x.read ? x.read.from : 0), fmt(x.read ? x.read.to : x.said)],
    fit = (s, r) => Math.min(r * 0.74, (r * 3) / s.length);
  if (x.score || x.read) {
    ball(248, 690, 168, '#D9C8FF');
    text(big[0], 248, 710, `700 ${fit(big[0], 168)}px ${F}`, '#16121F');
    text('Before', 248, 768, `600 34px ${T2}`, '#4A4263');
    ball(710, 570, 290, '#7A35FF', true);
    text(big[1], 710, 600, `700 ${fit(big[1], 290)}px ${F}`, '#fff');
    text('Now', 710, 690, `600 42px ${T2}`, '#fff');
  } else {
    ball(540, 680, 300, '#7A35FF', true);
    text(big[1], 540, 710, `700 ${fit(big[1], 300)}px ${F}`, '#fff');
    text('unfollowed', 540, 800, `600 42px ${T2}`, '#fff');
  }
  if (x.score || x.read) text(x.score ? 'of the accounts I follow fit me' : 'accounts followed', 540, 955, `500 36px ${T2}`, '#5B5769');
  const facts = [
    ...(x.score && x.read
      ? [[`${fmt(x.read.from)} to ${fmt(x.read.to)}`, `following, since ${day(x.read.at)}`]]
      : x.read
        ? [[signed(x.read.to - x.read.from), `since ${day(x.read.at)}`]]
        : []),
    ...(x.said && (x.score || x.read) ? [[fmt(x.said), x.said === 1 ? 'account unfollowed' : 'accounts unfollowed']] : []),
  ];
  facts.forEach(([a, b], q) => {
    const Y = 1010 + q * 122;
    g.fillStyle = '#fff';
    g.beginPath();
    g.roundRect(80, Y, 920, 106, 36);
    g.fill();
    text(a, 120, Y + 69, `700 46px ${F}`, '#16121F', 'left');
    text(b, 960, Y + 66, `500 30px ${T2}`, '#5B5769', 'right');
  });
  text('Feed Cleanser', 540, 1304, `600 28px ${T2}`, '#6A1FF5');
  return new Promise(r => c.toBlob(r, 'image/png'));
}
async function baSheet(p) {
  const all = baPlats();
  p = all.includes(p) ? p : all.includes(ui.plat) ? ui.plat : all[0];
  if (!p) return;
  const x = beforeAfter(p),
    h = prof(p).h,
    own = S.ba?.p === p && S.ba.name,
    st = (S.ba = {p, name: own}),
    line = (ic, t, v, s) =>
      `<div class="sumrow">${i(ic)}<span>${t}<span class="q s" style="display:block">${s}</span></span><b>${v}</b></div>`;
  const words = `${x.score ? `Fits before ${x.score[0]}%, now ${x.score[1]}%. ` : ''}${x.read ? `Following ${fmt(x.read.from)}, now ${fmt(x.read.to)}. ` : ''}${x.said ? `${fmt(x.said)} unfollowed.` : ''}`;
  sheet(`<h2 id="dlgT">Before and after</h2>${all.length > 1 ? slide(all, p, 'baplat', k => `aria-label="${PLATFORMS[k].name}">${logo(k)}`).replace('class="seg"', 'class="seg" style="margin:0"') : ''}<div class="bapic" id="baPic"><div class="dots" aria-hidden="true"><i></i><i></i><i></i></div></div>
  <div class="box">${x.read ? line('list-plus', 'Measured', signed(x.read.to - x.read.from), `Following, ${day(x.read.at)} to ${day(x.read.now)}`) : ''}${line('user-minus', 'Unfollowed, as you told the app', fmt(x.said), `${fmt(x.seen)} confirmed by a later list`)}${line('hourglass', 'Only planned', fmt(x.planned), 'In your queue, so not counted')}${h ? `<label class="sumrow">${i('user')}Show my username<input type="checkbox" class="sw" id="baName" ${own ? 'checked' : ''}></label>` : ''}</div>
  <div class="two"><button class="cta plain" id="baSave" disabled>${i('arrow-down')}Save</button><button class="cta" id="baShare" disabled>${i('export')}Share</button></div><p class="q s">The picture has no names of accounts. ${x.score ? 'Both percentages use your topics as they are today. ' : ''}Nothing is sent until you choose where.</p>`);
  if (h)
    $('baName').onchange = e => {
      st.name = e.target.checked;
      draw();
    };
  const draw = async () => {
    const b = await baDraw(x, st.name ? h : '');
    if (S.ba !== st || !$('baPic')) return;
    st.blob = b;
    if (st.url) URL.revokeObjectURL(st.url);
    st.url = URL.createObjectURL(b);
    $('baPic').innerHTML = `<img src="${st.url}" alt="${esc(words)}">`;
    $('baSave').disabled = false;
    const f = new File([b], 'my-feed.png', {type: 'image/png'});
    st.file = f;
    $('baShare').disabled = !navigator.canShare?.({files: [f]});
    $('baShare').hidden = $('baShare').disabled;
  };
  $('baSave').onclick = async () => {
    try {
      await (await window.claude?.use('downloads')).save({filename: 'my-feed.png', data: st.blob});
    } catch {
      toast('The picture was not saved');
    }
  };
  $('baShare').onclick = () => navigator.share({files: [st.file]}).catch(() => {});
  draw();
}
