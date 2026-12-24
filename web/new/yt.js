'use strict';
// Connecting YouTube with Google. The person says yes on Google's own page, and Google sends them back with a pass that lasts an hour
// and can only read. The phone uses it to load the list, straight from Google, and never saves it or sends it to our server.
//
// YouTube's rules: a channel that came this way is refreshed or deleted within 30 days. So each one carries the time it was loaded
// (via). After 30 days its ID and name go, and what the person decided stays under a code made from the ID, which cannot be turned
// back into it. When they load the list again, each decision finds its channel. The server does the same for people who stay away.
const YT_DAYS = 30,
  YT_SOON = 23,
  YT_MINE = ['d', 'ok', 'pr', 'at2', 't', 'c', 'm', 'k', 'km'],
  DAY_MS = 864e5;
let ytPass = '';
const ytOn = () => {
  const c = window.FEED_CLEANSER || {};
  try {
    return !!(c.google && window.FC_USER && (c.youtube || localStorage.getItem('fc-try') === 'youtube'));
  } catch {
    return false;
  }
};
const ytCode = async h =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(h)))]
    .slice(0, 8)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
const ytLoaded = () => [...acc.values()].filter(a => a.p === 'yt' && a.via);
const ytOldest = () => ytLoaded().reduce((m, a) => Math.min(m, a.via), Infinity);
// '' when nothing is due, 'soon' in the last week, 'gone' once names have been removed.
const ytDue = (now = Date.now()) =>
  !ytOn() || demo || !apps().includes('yt') ? '' : held.size ? 'gone' : ytOldest() < now - YT_SOON * DAY_MS ? 'soon' : '';

async function ytConnect() {
  const s = 'yt.' + [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem('fc-yt', JSON.stringify({s, at: Date.now()}));
  } catch {
    return tell('This browser does not allow it. Use a file instead.');
  }
  await flush();
  location.assign(
    'https://accounts.google.com/o/oauth2/v2/auth?' +
      new URLSearchParams({
        client_id: FEED_CLEANSER.google,
        redirect_uri: new URL('./', document.baseURI).href,
        response_type: 'token',
        scope: 'https://www.googleapis.com/auth/youtube.readonly',
        prompt: 'select_account',
        state: s,
      }),
  );
}
const YT_SAY = {
  access_denied: 'You did not allow it, so nothing was loaded.',
  state: 'That took too long or was started somewhere else. Try again.',
  scope: 'Google did not give access to YouTube. Try again, and tick the YouTube box when Google asks.',
  insufficientPermissions: 'Google did not give access to YouTube. Try again, and tick the YouTube box when Google asks.',
  quotaExceeded: 'Too many people loaded YouTube today. Try again tomorrow, or use a file.',
  accessNotConfigured: 'YouTube access is not switched on yet. Use a file for now.',
  none: 'This account has no subscriptions. If you have another YouTube channel, choose it when Google asks.',
  offline: 'There is no connection to YouTube. Try again.',
};
async function ytList(pass) {
  const out = [];
  for (let next = '', n = 0; n < 200; n++) {
    let r, b;
    try {
      r = await fetch(
        'https://www.googleapis.com/youtube/v3/subscriptions?' +
          new URLSearchParams({part: 'snippet', mine: 'true', maxResults: '50', order: 'alphabetical', ...(next && {pageToken: next})}),
        {headers: {authorization: 'Bearer ' + pass}},
      );
      b = await r.json();
    } catch {
      throw {code: 'offline'};
    }
    if (!r.ok) throw {code: b?.error?.errors?.[0]?.reason || 'failed'};
    for (const x of b.items || []) {
      const h = cleanHandle(x.snippet?.resourceId?.channelId, 'yt');
      if (h) out.push({h, n: String(x.snippet.title || '').slice(0, 80)});
    }
    if (out.length) tell(`${fmt(out.length)} channels so far`, true);
    next = b.nextPageToken;
    if (!next) return out;
  }
  // A list that never ends is not a whole list, and a part of one would look like channels had been left.
  throw {code: 'failed'};
}
// Back from Google. gate.js has already taken the answer out of the address.
async function ytBack() {
  const x = window.FC_YT;
  delete window.FC_YT;
  if (!x) return;
  if (!apps().includes('yt')) {
    taste.apps = ORDER.filter(p => p === 'yt' || apps().includes(p));
    touch('me');
  }
  ui.imp = 'yt';
  pend = null;
  $('import').innerHTML = '';
  tab('import');
  const say = code => tell(YT_SAY[code] || 'YouTube could not be loaded. Try again, or use a file.');
  if (x.error) return say(x.error);
  if (!(x.scope || '').includes('youtube.readonly')) return say('scope');
  tell('Loading your channels', true);
  try {
    const fol = await ytList(x.token);
    ytPass = x.token;
    if (!fol.length) return say('none');
    pend = {r: mergeReads([{fol, fans: [], hasFol: true, hasFans: false}]), p: 'yt', c: null, whole: true, act: null, via: Date.now()};
    if (S.tab === 'import' && ui.imp === 'yt') bringNow();
  } catch (e) {
    say(e?.code);
  }
}
// After any YouTube import. was: how the channels stood before it.
async function ytSettle(r, via, whole, was) {
  const back = held.size > 0;
  for (const {h} of r.fol.values()) {
    const id = idOf('yt', h),
      a = acc.get(id),
      old = was.get(id);
    if (!a) continue;
    // A channel from the person's own file is theirs to keep. Loading the same one from Google does not put a date on it.
    if (via && old && !old.via) a.n = old.n || a.n;
    else if (via) a.via = via;
    else delete a.via;
    if (back) {
      const x = await ytCode(h),
        k = held.get(x);
      if (k) {
        if (!old) for (const f of YT_MINE) if (k.row[f] !== undefined) a[f] = k.row[f];
        // Still in the list, so it was not unsubscribed after all.
        if (a.d === 'done') a.d = 'queue';
        held.delete(x);
        touch('a' + k.b);
      }
    }
    touchAcc(id);
  }
  // What is left belongs to channels that are no longer in the list.
  if (whole) {
    for (const k of held.values()) touch('a' + k.b);
    held.clear();
  }
}
async function ytExpire(now = Date.now()) {
  if (demo || !loaded) return 0;
  const old = ytLoaded().filter(a => a.via < now - YT_DAYS * DAY_MS);
  if (!old.length) return 0;
  const codes = await Promise.all(old.map(a => ytCode(a.h)));
  old.forEach((a, n) => {
    const id = idOf('yt', a.h),
      b = bucketOf(id);
    if (acc.get(id) !== a) return;
    acc.delete(id);
    const row = {p: 'yt', x: codes[n]};
    for (const f of YT_MINE) if (a[f] !== undefined) row[f] = a[f];
    held.set(codes[n], {b, row});
    touch('a' + b);
  });
  ui.skip = ui.skip.filter(id => !id.startsWith('yt:'));
  if (taste.run?.ids?.some(id => id.startsWith('yt:'))) delete taste.run;
  touch('me');
  render();
  return old.length;
}
const ytOffAsk = () =>
  sheet(
    `<h2 id="dlgT">Disconnect YouTube?</h2><p class="q">The channels loaded from Google, and what you decided about them, are deleted from here now. Channels from a file stay. Your subscriptions on YouTube do not change.</p><div class="two"><button class="cta plain" data-a="shut">Cancel</button><button class="cta bad" data-a="ytoff">Disconnect</button></div>`,
  );
function ytOff() {
  for (const a of ytLoaded()) {
    const id = idOf('yt', a.h);
    acc.delete(id);
    touchAcc(id);
  }
  for (const k of held.values()) touch('a' + k.b);
  held.clear();
  ui.skip = ui.skip.filter(id => !id.startsWith('yt:'));
  if (taste.run?.ids?.some(id => id.startsWith('yt:'))) delete taste.run;
  touch('me');
  // The pass is only here if the list was loaded since the app was opened. Otherwise it ran out by itself.
  if (ytPass)
    fetch('https://oauth2.googleapis.com/revoke', {method: 'POST', mode: 'no-cors', body: new URLSearchParams({token: ytPass})}).catch(
      () => {},
    );
  ytPass = '';
  render();
  sheet(
    `<h2 id="dlgT">Disconnected</h2><p class="q">To also remove Feed Cleanser from your Google account, open your Google permissions and choose Feed Cleanser. If you sign in here with Google, that asks you again next time.</p><a class="cta" href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">${i('arrow-up-right')}Google permissions</a><button class="link" data-a="shut">Done</button>`,
  );
}
const ytCard = () => {
  const l = ytLoaded(),
    at = ytOldest(),
    due = ytDue();
  return `<div class="ytcard"><span class="appic big">${i('youtube-logo')}</span><h2>${l.length || held.size ? 'YouTube is connected' : 'Connect YouTube'}</h2><p class="q">${
    due === 'gone'
      ? 'Your channel names were removed after 30 days, as YouTube asks. Your decisions are kept. Refresh to bring the names back.'
      : l.length
        ? `Loaded ${day(at)}. Refresh before ${day(at + YT_DAYS * DAY_MS)} to keep the names.`
        : 'Your subscriptions load by themselves. Google asks you first.'
  }</p><button class="cta" data-a="ytconnect">${i('google-logo')}${l.length || held.size ? 'Refresh with Google' : 'Continue with Google'}</button>${
    l.length || held.size
      ? '<button class="link" data-a="ytoffask">Disconnect</button>'
      : `<ul class="can"><li>${i('check')}Can see the channels you subscribe to</li><li>${i('x')}Cannot subscribe, unsubscribe, post or comment</li><li>${i('x')}Never sees your Google password</li></ul>`
  }<p class="q s">By connecting you agree to the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube Terms of Service</a>. <a href="${lang === 'en' ? 'privacy' : 'privacy-' + lang}.html">What is kept, and for how long</a></p></div>`;
};
