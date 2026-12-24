// The first visit: what you want more of, what you want less of, and how to bring your list in. It can be skipped, and opened again from Profile.
// Every topic has its own icon and pattern here, used on the cards and in the guide.
const FACES = {
  AI: 'brain',
  'Data & analytics': 'chart-line-up',
  Technology: 'cpu',
  Programming: 'code',
  Football: 'soccer-ball',
  'Other sports': 'basketball',
  Gaming: 'game-controller',
  Books: 'book-open',
  Education: 'graduation-cap',
  Science: 'flask',
  Business: 'briefcase',
  Money: 'coins',
  News: 'newspaper',
  Politics: 'bank',
  Music: 'music-notes',
  'Film & TV': 'film-slate',
  Anime: 'star-four',
  'Comedy & memes': 'smiley',
  'Art & design': 'palette',
  Photography: 'camera',
  'Fashion & beauty': 'dress',
  Food: 'fork-knife',
  Fitness: 'barbell',
  Health: 'heartbeat',
  Travel: 'airplane-tilt',
  Nature: 'leaf',
  Faith: 'hands-praying',
  Motivation: 'mountains',
  'Shopping & promos': 'shopping-bag',
  Gossip: 'chat-circle-dots',
  Drama: 'mask-sad',
  Clickbait: 'cursor-click',
};
const faceOf = t => FACES[t] || 'hash';
// Six backgrounds, spread so that topics which often sit side by side do not share one.
const patternOf = t => {
  const n = Object.keys(FACES).indexOf(t);
  return n < 0 ? 0 : n % 6;
};

// ---------- Weekly reminder ----------
// A calendar file the person adds themselves. The app cannot send notifications and does not pretend to.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  two = n => String(n).padStart(2, '0');
function calendarFile({day: d, at}, now = new Date(), n = 0) {
  const [h, m] = at.split(':').map(Number),
    s = new Date(now);
  s.setHours(h, m, 0, 0);
  s.setDate(s.getDate() + ((d - s.getDay() + 7) % 7));
  if (s <= now) s.setDate(s.getDate() + 7);
  const local = x => `${x.getFullYear()}${two(x.getMonth() + 1)}${two(x.getDate())}T${two(x.getHours())}${two(x.getMinutes())}00`,
    e = new Date(s.getTime() + 6e5);
  // No time zone, so it rings at this time wherever the phone is. The same UID each time, so adding it again replaces it.
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Feed Cleanser//EN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:weekly-review@feed-cleanser',
    `SEQUENCE:${n}`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${local(s)}`,
    `DTEND:${local(e)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${DAYS[d].slice(0, 2).toUpperCase()}`,
    'SUMMARY:Clean my feed',
    `DESCRIPTION:Review ten accounts in Feed Cleanser.\\n${location.origin}${location.pathname}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Clean my feed',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
const zoneName = () => Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop().replace(/_/g, ' ');
function remindSheet(note = '') {
  const r = taste.rem,
    pick = (S.rem ||= {day: r?.day ?? 6, at: r?.at || '19:00'});
  sheet(`<h2 id="dlgT">Weekly reminder</h2><p class="q">${r ? `Added for ${DAYS[r.day]}s at ${esc(r.at)}, ${esc(zoneName())} time.` : 'Ten accounts a week keeps a feed clean. This adds it to your calendar.'}</p>
  <div class="days" role="group" aria-label="Day">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button data-a="remday" data-k="${d}" aria-label="${DAYS[d]}" aria-pressed="${pick.day === d}">${DAYS[d].slice(0, 2)}</button>`).join('')}</div>
  <label class="box sumrow" style="min-height:56px">${i('clock-counter-clockwise')}Time<input type="time" id="remAt" value="${esc(pick.at)}" aria-label="Time" style="width:auto;margin-left:auto;padding:0;min-height:44px;background:none"></label>
  <button class="cta" data-a="remadd">${i('calendar-plus')}${r ? 'Replace it' : 'Add to calendar'}</button>${r ? `<button class="link" data-a="remoff">I removed it</button>` : ''}
  <p class="q s">${note || 'To stop it, delete “Clean my feed” in your calendar app.'}</p>`);
  $('remAt').onchange = e => {
    if (e.target.value) pick.at = e.target.value;
  };
}
async function remindAdd() {
  const pick = S.rem,
    n = (taste.rem?.n ?? -1) + 1;
  if ($('remAt')?.value) pick.at = $('remAt').value;
  try {
    const d = await window.claude?.use('downloads');
    await d.save({filename: 'clean-my-feed.ics', data: new Blob([calendarFile(pick, new Date(), n)], {type: 'text/calendar'})});
  } catch {
    return toast('The calendar file was not saved');
  }
  taste.rem = {...pick, n};
  touch('me');
  remindSheet('Open the file and choose Add. To stop it, delete “Clean my feed” in your calendar app.');
}

// ---------- The guide ----------
const ASK = {
  ig: 'https://accountscenter.instagram.com/info_and_permissions/',
  tt: 'https://www.tiktok.com/setting/',
  yt: 'https://takeout.google.com/takeout/custom/youtube',
};
const guideDue = () => !!store && demo && !taste.hi,
  waitingFor = () => (taste.ask && PLATFORMS[taste.ask.p] ? taste.ask : null);
function guide(from) {
  const again = !!taste.hi || !demo,
    pick = {};
  let step = 0,
    field = null;
  if (again) for (const t in taste.w) if (taste.w[t]) pick[t] = Math.sign(taste.w[t]);
  const N = 4,
    mine = new Set(again || taste.apps ? apps() : []);
  openPanel(
    {
      name: 'guide',
      closed() {
        if (field) field.dead = true;
        if (!taste.hi) {
          taste.hi = Date.now();
          touch('me');
        }
      },
      draw(el) {
        el.innerHTML = `<div class="ptop"><button class="round glass" id="uBack" aria-label="Back">${i('caret-left')}</button><div class="steps mid" role="img"></div><button class="link" data-a="shutpanel" id="uSkip">Skip</button></div><div class="stage" id="uBody"></div>`;
        const body = $('uBody'),
          me = S.panel;
        const put = html => {
          if (field) {
            field.dead = true;
            field = null;
          }
          body.innerHTML = html;
          if (!CALM.matches)
            body.animate({opacity: [0, 1], transform: ['translateY(12px)', 'none']}, {duration: 380, easing: 'cubic-bezier(.22,1,.36,1)'});
        };
        const save = () => {
          for (const t of topicsAll()) pick[t] ? (taste.w[t] = pick[t]) : delete taste.w[t];
          S.order = null;
          touch('me');
        };
        const topics = v => {
          const mine = () => topicsAll().filter(t => pick[t] === v).length,
            list = topicsAll().filter(t => pick[t] !== -v),
            hot = ['Gossip', 'Drama', 'Clickbait', 'Shopping & promos', 'Politics', 'Comedy & memes'],
            order =
              v < 0
                ? [...hot.filter(t => list.includes(t)), ...list.filter(t => !hot.includes(t))]
                : list.filter(t => !hot.slice(0, 3).includes(t)),
            show = [...new Set([...order.filter(t => pick[t] === v), ...order])].slice(0, v < 0 ? 14 : 20);
          put(
            `<div class="quest" style="padding-top:14px"><h1>${v > 0 ? 'What do you want more of?' : 'And less of?'}</h1>${v > 0 && sample ? `<button class="link" id="uSay" style="justify-self:start">${i('sparkle')}Say it in your own words</button>` : ''}</div><div class="field" id="uField" role="group" aria-label="Topics"></div><div class="foot"><button class="cta" id="uNext" style="width:100%"></button></div>`,
          );
          const paint = () => {
            field.set(
              show.map(t => ({
                id: t,
                kind: pick[t] === v ? 'pick' : 'neutral',
                weight: pick[t] === v ? 1.7 : 1,
                label: `${t}${pick[t] === v ? ', chosen' : ''}`,
                html: `${i(faceOf(t))}<span>${esc(short(t))}</span>`,
              })),
            );
            const n = mine();
            $('uNext').innerHTML = n ? `${i('check-b')}${n} chosen` : v > 0 ? 'Choose one or more' : 'Nothing to avoid';
            $('uNext').disabled = v > 0 && !n;
          };
          field = new Field(
            $('uField'),
            t => {
              pick[t] === v ? delete pick[t] : (pick[t] = v);
              paint();
            },
            {fill: 0.62, small: 30, big: 0.17, home: 0.5, tuck: 0, pull: 1, slip: 0},
          );
          field.on = true;
          paint();
          $('uField').onclick = e => field?.click(e);
          if ($('uSay'))
            $('uSay').onclick = () => {
              sayFeed(l => {
                for (const x of l) pick[x.t] = x.v;
                go(1);
              });
            };
          $('uNext').onclick = () => {
            save();
            go(step + 1);
          };
        };
        const list = () => {
          if (!apps().includes(ui.imp)) ui.imp = apps()[0];
          const p = ui.imp,
            slow = !!ASK[p],
            ask = taste.ask?.p === p;
          put(`<div class="sheetin"><div class="quest"><h1>Bring in who you follow</h1></div><div class="pp" role="group" aria-label="Platform">${apps()
            .map(k => [k, PLATFORMS[k]])
            .map(([k, x]) => `<button data-p="${k}" aria-pressed="${k === p}"><span>${logo(k)}</span>${x.name}</button>`)
            .join('')}</div>
      <ol class="box" style="margin-top:20px">${HOW[p].map(x => `<li>${esc(x.replace(' above', ''))}</li>`).join('')}</ol><p class="q s" style="margin:12px 6px">${slow ? `${p === 'yt' ? 'Google' : PLATFORMS[p].name} prepares the file and tells you when it is ready. That can take a few minutes or a few days. ` : ''}Read on this phone. Never uploaded, and never your password.</p></div>
      <div class="foot" style="display:grid;gap:8px">${slow ? `<a class="cta" href="${ASK[p]}" target="_blank" rel="noopener noreferrer">${logo(p)}Open ${p === 'yt' ? 'Google Takeout' : PLATFORMS[p].name}</a><div class="two"><button class="cta plain" id="uHave">${i('file-zip')}I have it</button><button class="cta plain" id="uAsked" aria-pressed="${ask}">${i('hourglass')}I asked for it</button></div>` : `<button class="cta" id="uHave">${i('images')}Add screenshots</button>`}</div>`);
          body.querySelector('.pp').onclick = e => {
            const b = e.target.closest('[data-p]');
            if (b) {
              ui.imp = b.dataset.p;
              list();
            }
          };
          $('uHave').onclick = () => {
            pend = null;
            closePanel();
            $('import').innerHTML = '';
            tab('import');
          };
          if (slow)
            $('uAsked').onclick = () => {
              taste.ask = {p, at: Date.now()};
              touch('me');
              go(4);
            };
        };
        const which = () => {
          put(
            `<div class="sheetin"><div class="quest"><h1>Which apps do you use?</h1><p>Choose any. You can add more later.</p></div>${pickGrid(mine)}</div><div class="foot"><button class="cta" id="uNext" style="width:100%"></button></div>`,
          );
          const paint = () => {
            $('uNext').disabled = !mine.size;
            $('uNext').innerHTML = mine.size ? `${i('check-b')}${mine.size} chosen` : 'Choose one or more';
          };
          wirePick(body.querySelector('.appgrid'), mine, paint);
          paint();
          $('uNext').onclick = () => {
            taste.apps = ORDER.filter(p => mine.has(p));
            ui.imp = taste.apps[0];
            touch('me');
            go(1);
          };
        };
        const wait = () => {
          put(
            `<div class="fin"><div class="ok">${i('hourglass')}</div><h1>Come back with the file</h1><p>Your topics are saved. Home will remind you what you are waiting for.</p><button class="cta" data-a="remind">${i('calendar-plus')}Remind me weekly</button><button class="link" data-a="shutpanel">Look around first</button></div>`,
          );
        };
        const go = n => {
          step = n;
          const s = el.querySelector('.steps');
          s.setAttribute('aria-label', `Step ${Math.min(n + 1, N)} of ${N}`);
          s.innerHTML = Array.from({length: N}, (_, k) => `<i class="${k <= n ? 'on' : ''}"></i>`).join('');
          $('uBack').style.visibility = n ? '' : 'hidden';
          $('uSkip').textContent = n < N ? (again ? 'Close' : 'Skip') : 'Close';
          [which, () => topics(1), () => topics(-1), list, wait][n]();
        };
        $('uBack').onclick = () => go(step - 1);
        me.redraw = () => {};
        go(0);
      },
    },
    from,
  );
}
