// Sort: the quickest way to teach the app. It starts with what needs no thought and ends with one tap an account.
//   1. Public records.  2. Closed accounts.  3. A page of guesses for one topic.  4. One account and a field of topics.
const SKIPPED = new Set();
const sortLeft = () => closedOnes().length + unsorted().length;
function nextBatch() {
  const by = new Map();
  for (const a of unsorted())
    if (a.c === 2) {
      const t = guess(a)[0];
      if (t) by.set(t, [...(by.get(t) || []), a]);
    }
  const [t, l] =
    [...by].sort(
      (x, y) => Math.sign(Math.abs(taste.w[y[0]] || 0)) - Math.sign(Math.abs(taste.w[x[0]] || 0)) || y[1].length - x[1].length,
    )[0] || [];
  return l?.length > 2 ? {t, l: l.slice(0, 12), all: l.length} : null;
}
const nextOne = () =>
  unsorted()
    .filter(a => !SKIPPED.has(idOf(a.p, a.h)))
    .map(a => [a, (a.e?.n || 0) + (guess(a).length ? 5 : 0) + (a.n ? 2 : 0)])
    .sort((x, y) => y[1] - x[1])[0]?.[0];
function sortPanel(from) {
  const log = [];
  let field = null,
    busy = false;
  const snap = ids => {
    const was = ids.map(id => [id, JSON.stringify(acc.get(id))]);
    log.push(() => {
      for (const [id, s] of was) {
        acc.set(id, JSON.parse(s));
        if (demo) demoRows.add(acc.get(id));
        touchAcc(id);
      }
      forget();
    });
  };
  openPanel(
    {
      name: 'sort',
      closed() {
        if (field) field.dead = true;
      },
      draw(el) {
        el.innerHTML = `<div class="ptop"><button class="round glass" data-a="shutpanel" aria-label="Close">${i('x')}</button><div class="mid" id="sHead" aria-live="polite"></div><button class="round glass" id="sBack" aria-label="Undo" disabled>${i('arrow-counter-clockwise')}</button></div><div class="stage" id="sBody"></div>`;
        const body = $('sBody'),
          me = S.panel,
          start = sortLeft();
        const head = () => {
          const n = sortLeft();
          $('sHead').innerHTML =
            `<div class="know" role="img" aria-label="${n} left"><i style="width:${start ? 100 - (n * 100) / start : 100}%"></i></div><p class="q s">${fmt(n)} left</p>`;
          $('sBack').disabled = !log.length;
        };
        const swap = html => {
          if (field) {
            field.dead = true;
            field = null;
          }
          body.innerHTML = html;
          if (!CALM.matches)
            body.firstElementChild?.animate(
              {opacity: [0, 1], transform: ['translateY(14px)', 'none']},
              {duration: 380, easing: 'cubic-bezier(.22,1,.36,1)'},
            );
        };
        const show = () => {
          if (S.panel !== me) return;
          head();
          if (recordsDue()) return records();
          const gone = closedOnes();
          if (gone.length) return page({t: '', l: gone.slice(0, 12), all: gone.length});
          const b = nextBatch();
          if (b) return page(b);
          const a = nextOne();
          a ? one(a) : done();
        };
        const records = () => {
          const n = following('all').length;
          swap(
            `<div class="fin"><div class="ok">${i('shield-check-b')}</div><h1>Official accounts first</h1><p>Compares your ${fmt(n)} accounts with a public list of clubs, artists, media and brands.</p><p class="q s">Runs on this phone. Your list is not sent anywhere. Downloads about 3 MB once.</p><button class="cta" id="sGo">${i('magnifying-glass')}Check them</button><button class="link" id="sNo">Not now</button></div>`,
          );
          $('sNo').onclick = () => {
            taste.recs = {...taste.recs, v: RECORDS, off: 1};
            show();
          };
          $('sGo').onclick = async e => {
            if (busy) return;
            busy = true;
            e.currentTarget.innerHTML = '<div class="dots" aria-hidden="true"><i></i><i></i><i></i></div>';
            try {
              await keepPoint('Before checking records');
              const r = await checkRecords();
              busy = false;
              if (S.panel !== me) return;
              render();
              head();
              swap(
                `<div class="fin"><div class="ok">${i('check-b')}</div><h1>${fmt(r.found)} found</h1><p>${r.people ? `${fmt(r.people)} of them had been filed as people you know.` : 'They now have a confirmed topic.'}</p><button class="cta" id="sOn">Continue</button></div>`,
              );
              $('sOn').onclick = show;
            } catch (x) {
              busy = false;
              show();
              toast(x.message || 'That did not work. Try again.');
            }
          };
        };
        // A page of accounts that may share a topic. Only names that say it themselves start ticked, because the AI's guesses are often wrong.
        const page = ({t, l, all}) => {
          const says = a => !t || [...wordsOf(a)].some(w => WORD.get(w) === t || learned().get(w)?.[t]);
          l = [...l].sort((x, y) => says(y) - says(x));
          swap(
            `<div class="sheetin"><div class="quest"><h1>${t ? `Which are ${esc(t)}?` : `${fmt(all)} closed ${all === 1 ? 'account' : 'accounts'}`}</h1><p class="q s">${t ? 'Tick the right ones. The rest go back to unclear.' : 'Instagram has already removed these. Clear them from your list here.'}</p></div><div class="ticks">${l.map(a => `<button data-id="${esc(idOf(a.p, a.h))}" aria-pressed="${says(a)}">${mark(a)}<span><b>${esc(nameOf(a))}</b><span class="q">${esc(underOf(a))}</span></span><i>${i('check-b')}</i></button>`).join('')}</div></div><div class="two foot"><button class="cta plain" id="sAll">All</button><button class="cta" id="sOk"></button></div>`,
          );
          const btns = [...body.querySelectorAll('.ticks button')],
            count = () => {
              const n = btns.filter(b => b.getAttribute('aria-pressed') === 'true').length;
              $('sOk').innerHTML = `${i('check-b')}${t ? (n ? `${n} ${esc(short(t))}` : 'None') : `Clear ${n}`}`;
              $('sAll').textContent = n === btns.length ? 'None' : 'All';
              $('sOk').disabled = !t && !n;
              return n;
            };
          count();
          body.querySelector('.ticks').onclick = e => {
            const b = e.target.closest('button');
            if (b) {
              b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
              count();
            }
          };
          $('sAll').onclick = () => {
            const on = count() !== btns.length;
            for (const b of btns) b.setAttribute('aria-pressed', on);
            count();
          };
          $('sOk').onclick = () => {
            const ids = btns.map(b => b.dataset.id);
            snap(ids);
            for (const b of btns) {
              const a = acc.get(b.dataset.id),
                on = b.getAttribute('aria-pressed') === 'true';
              if (!a) continue;
              if (!t) {
                if (on) {
                  a.d = 'done';
                  a.at2 = Date.now();
                  touchAcc(b.dataset.id);
                } else {
                  a.pr = 1;
                  touchAcc(b.dataset.id);
                }
              } else if (on) answer(a, [t]);
              else {
                a.no = [...new Set([...(a.no || []), t])];
                a.o ||= {t: [...(a.t || [])], c: a.c || 0, k: a.k || '', s: a.s || ''};
                a.t = (a.t || []).filter(x => x !== t);
                a.c = 1;
                touchAcc(b.dataset.id);
              }
            }
            forget();
            show();
          };
        };
        const one = a => {
          const id = idOf(a.p, a.h),
            g = guess(a).slice(0, 3),
            used = new Map();
          for (const b of acc.values()) if (b.f && b.c === 3) for (const t of b.t || []) used.set(t, (used.get(t) || 0) + 1);
          const more = [...topicsAll()]
              .filter(t => !g.includes(t))
              .sort((x, y) => Math.abs(taste.w[y] || 0) - Math.abs(taste.w[x] || 0) || (used.get(y) || 0) - (used.get(x) || 0))
              .slice(0, 11 - g.length),
            re = reacts(a);
          swap(
            `<div class="asked"><span class="av">${initials(a)}</span><div><h2>${esc(nameOf(a))}</h2><span class="at">${logo(a.p)}${esc(underOf(a))}</span>${re ? `<span class="at q">${i('heart')}${esc(re)}</span>` : ''}</div>${demoRows.has(a) ? '' : `<a class="round glass" href="${esc(url(a))}" target="_blank" rel="noopener noreferrer" aria-label="Look at the profile">${i('arrow-up-right-b')}</a>`}</div><p class="q s" style="padding:6px 4px 0">${a.c === 1 && !g.length ? 'Nothing to go on yet. Look at the profile, or choose Later.' : g.length ? 'Dashed ones are guesses from the name. Look at the profile if you are not sure.' : ''}</p><div class="field" id="sField"></div><div class="tools foot"><button class="act" id="sKnow">${i('user')}I know them</button><button class="act" id="sLater">${i('skip-forward')}Later</button></div>`,
          );
          const go = (t, at) => {
            if (busy) return;
            busy = true;
            snap([id]);
            const near = alike(a, t),
              like = near.filter(b => !b.no?.includes(t));
            like.word = near.word;
            answer(a, [t]);
            const chip = body.querySelector('.asked .av'),
              end = () => {
                busy = false;
                if (S.panel !== me) return;
                like.length > 1 ? same(t, like) : show();
              };
            if (CALM.matches || !at) return end();
            const c = centre(chip, body),
              f = $('sField');
            chip.style.zIndex = 5;
            field.list.find(b => b.id === 't:' + t)?.el.classList.add('press');
            chip.animate(
              {transform: ['none', `translate(${at.x - c.x}px,${at.y + f.offsetTop - c.y}px) scale(.35)`], opacity: [1, 1, 0]},
              {duration: 420, easing: 'cubic-bezier(.5,0,.2,1)'},
            ).onfinish = end;
          };
          field = new Field($('sField'), (b, at) => (b === 'more' ? topicSheet(id) : go(b.slice(2), at)), {
            fill: 0.6,
            small: 34,
            big: 0.2,
            home: 0.48,
            tuck: 0,
            pull: 1,
            slip: 0,
          });
          field.floor = 0;
          field.on = true;
          $('sField').onclick = e => field?.click(e);
          field.set([
            ...g.map((t, q) => ({
              id: 't:' + t,
              kind: 'maybe',
              weight: [1.7, 1.4, 1.2][q],
              label: `${t}, a guess`,
              html: `<span>${esc(short(t))}</span>`,
            })),
            ...more.map(t => ({id: 't:' + t, kind: 'neutral', weight: 1, label: t, html: `<span>${esc(short(t))}</span>`})),
            {id: 'more', kind: 'add neutral', weight: 0.3, label: 'Another topic', html: i('plus-b')},
          ]);
          $('sKnow').onclick = () => {
            snap([id]);
            a.o ||= {t: [...(a.t || [])], c: a.c || 0, k: a.k || '', s: a.s || ''};
            a.k = 'person';
            a.km = 1;
            touchAcc(id);
            show();
          };
          $('sLater').onclick = () => {
            SKIPPED.add(id);
            show();
          };
        };
        const same = (t, l) => {
          head();
          swap(
            `<div class="sheetin"><div class="quest"><h1>${esc(short(t))} too?</h1><p class="q s">These also have “${esc(l.word || '')}” in the name.</p></div><div class="ticks">${l
              .slice(0, 12)
              .map(
                a =>
                  `<button data-id="${esc(idOf(a.p, a.h))}" aria-pressed="true">${mark(a)}<span><b>${esc(nameOf(a))}</b><span class="q">${esc(underOf(a))}</span></span><i>${i('check-b')}</i></button>`,
              )
              .join(
                '',
              )}</div></div><div class="two foot"><button class="cta plain" id="sNone">Skip</button><button class="cta" id="sOk">${i('check-b')}Yes</button></div>`,
          );
          const btns = [...body.querySelectorAll('.ticks button')];
          body.querySelector('.ticks').onclick = e => {
            const b = e.target.closest('button');
            if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
          };
          $('sNone').onclick = show;
          $('sOk').onclick = () => {
            const ids = btns.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.id);
            snap(ids);
            for (const id of ids) answer(acc.get(id), [t]);
            show();
          };
        };
        const done = () => {
          const n = knowledge();
          swap(
            `<div class="fin"><div class="ok">${i('check-b')}</div><h1>${SKIPPED.size ? 'That’s all for now' : 'All sorted'}</h1><p class="q">The app knows ${fmt(n.sure)} of ${fmt(n.all)} accounts.</p><button class="cta" data-a="shutpanel">Finish</button></div>`,
          );
          SKIPPED.clear();
        };
        $('sBack').onclick = () => {
          if (busy) return;
          log.pop()?.();
          show();
        };
        // The topic sheet saves by itself, so move on once it has an answer.
        me.redraw = () => head();
        me.answered = () => show();
        show();
      },
    },
    from,
  );
}
