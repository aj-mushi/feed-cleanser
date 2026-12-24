'use strict';
// The preview's copy of ../platform.js. Only the scripts it opens and the parts of the page it touches differ.
// Connects the app to its own login, storage and AI. app.js asks for "db", "user", "sample" and "downloads";
// this file provides them through Supabase, so the app itself does not care where it runs.
(() => {
  const $ = id => document.getElementById(id),
    cfg = window.FEED_CLEANSER || {},
    ready = /^https:\/\//.test(cfg.url || '') && !!cfg.key;
  // Back from Google with YouTube. This is taken out of the address first, so the login below never mistakes it for its own.
  if (/[#&]state=yt\./.test(location.hash)) {
    const q = new URLSearchParams(location.hash.slice(1));
    let mine = null;
    try {
      mine = JSON.parse(localStorage.getItem('fc-yt'));
      localStorage.removeItem('fc-yt');
    } catch {}
    history.replaceState(null, '', location.pathname);
    // Only an answer to a question this browser asked in the last quarter of an hour counts.
    window.FC_YT =
      mine?.s !== q.get('state') || Date.now() - mine.at > 9e5
        ? {error: 'state'}
        : q.get('access_token')
          ? {token: q.get('access_token'), scope: q.get('scope')}
          : {error: q.get('error') || 'failed'};
  }
  // Lets a tester see Connect YouTube before everyone does.
  if (/[?&]try=youtube\b/.test(location.search))
    try {
      localStorage.setItem('fc-try', 'youtube');
      history.replaceState(null, '', location.pathname);
    } catch {}
  const sb = ready ? supabase.createClient(cfg.url, cfg.key, {auth: {flowType: 'pkce'}}) : null;
  let who = null;

  // ---------- A copy on this device ----------
  // Lets the app open without a connection. Signing out or deleting the account removes it.
  const local = {
    open: () =>
      new Promise((ok, no) => {
        const r = indexedDB.open('feed-cleanser', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => ok(r.result);
        r.onerror = no;
      }),
    async run(mode, f) {
      const db = await this.open();
      try {
        return await new Promise((ok, no) => {
          const t = db.transaction('kv', mode),
            q = f(t.objectStore('kv'));
          t.oncomplete = () => ok(q.result);
          t.onerror = t.onabort = no;
        });
      } finally {
        db.close();
      }
    },
    get(k) {
      return this.run('readonly', s => s.get(k)).catch(() => undefined);
    },
    put(k, v) {
      return this.run('readwrite', s => s.put(v, k)).catch(() => {});
    },
    clear() {
      try {
        for (const k of ['fc-user', 'fc-visit', 'fc-lock', 'fc-away', 'fc-yt']) localStorage.removeItem(k);
        // Without a connection the login cannot be ended on the server, so its key is removed here as well.
        for (const k of Object.keys(localStorage)) if (k.startsWith('sb-')) localStorage.removeItem(k);
      } catch {}
      return this.run('readwrite', s => s.clear()).catch(() => {});
    },
  };
  const offlineError = e => !navigator.onLine || e?.name === 'AuthRetryableFetchError';

  // ---------- Private storage ----------
  function storage(id) {
    const mem = new Map(),
      heard = new Set();
    let live = false,
      last = '';
    const snap = (path, b) => ({id: path, exists: b !== undefined, data: () => b, metadata: {fromCache: false, hasPendingWrites: false}});
    let copyT;
    const copy = () => {
      clearTimeout(copyT);
      copyT = setTimeout(() => local.put('docs:' + id, Object.fromEntries(mem)), 700);
    };
    const tell = () => {
      if (live) copy();
      if (live) for (const f of heard) f({docs: [...mem].map(([k, b]) => snap(k, b)), metadata: {fromCache: false}});
    };
    const table = () => sb.from('documents'),
      fail = e => {
        throw {code: 'unavailable', message: e.message};
      };
    const doc = path => ({
      id: path,
      async get() {
        const {data, error} = await table().select('body').eq('path', path).maybeSingle();
        if (error) fail(error);
        return snap(path, data?.body);
      },
      async set(body) {
        const {error} = await table().upsert({user_id: id, path, body}, {onConflict: 'user_id,path'});
        if (error) fail(error);
        if (!path.includes('/')) {
          mem.set(path, body);
          tell();
        }
      },
      async delete() {
        const {error} = await table().delete().eq('path', path);
        if (error) fail(error);
        if (mem.delete(path)) tell();
      },
      collection: () => ({doc: x => doc(path + '/' + x)}),
    });
    async function pull() {
      // Restore points are left out here: they are only read when someone restores one.
      let q = table().select('path,body,updated_at').not('path', 'like', 'vault/%').order('updated_at');
      if (last) q = q.gt('updated_at', last);
      const {data, error} = await q;
      if (error) return live;
      for (const r of data) {
        mem.set(r.path, r.body);
        last = r.updated_at;
      }
      const first = !live;
      live = true;
      if (first || data.length) tell();
      return true;
    }
    let soon;
    const later = () => {
      clearTimeout(soon);
      soon = setTimeout(pull, 600);
    };
    return {
      doc,
      stash: o => local.put('edits:' + id, Object.keys(o).length ? o : null),
      async onSnapshot(f) {
        heard.add(f);
        if (live) return tell();
        const [saved, edits] = await Promise.all([local.get('docs:' + id), local.get('edits:' + id)]);
        if (saved) f({docs: Object.entries(saved).map(([k, b]) => snap(k, b)), metadata: {fromCache: true, stash: edits}});
        const go = async () => {
          if (!(await pull())) setTimeout(go, 5000);
        };
        go();
        sb.channel('docs')
          .on('postgres_changes', {event: '*', schema: 'public', table: 'documents', filter: 'user_id=eq.' + id}, later)
          .subscribe();
        addEventListener('visibilitychange', () => document.visibilityState === 'visible' && pull());
        addEventListener('online', pull);
      },
    };
  }

  // ---------- AI ----------
  const pause = (s, signal) =>
    new Promise((ok, no) => {
      const t = setTimeout(ok, s * 1000);
      signal?.addEventListener(
        'abort',
        () => {
          clearTimeout(t);
          no({code: 'cancelled'});
        },
        {once: true},
      );
    });
  async function call(task, args, signal) {
    for (let tries = 0; ; tries++) {
      if (signal?.aborted) throw {code: 'cancelled'};
      const {
        data: {session},
      } = await sb.auth.getSession();
      if (!session) throw {code: 'session_expired'};
      let r, b;
      try {
        r = await fetch(cfg.url + '/functions/v1/ai', {
          method: 'POST',
          signal,
          headers: {authorization: 'Bearer ' + session.access_token, apikey: cfg.key, 'content-type': 'application/json'},
          body: JSON.stringify({task, args}),
        });
        b = await r.json();
      } catch (e) {
        throw {code: e?.name === 'AbortError' ? 'cancelled' : 'upstream_error'};
      }
      if (r.ok) return b.data;
      // The free AI allows a few requests a minute, so wait and carry on by itself.
      if (b.error === 'busy' && b.wait <= 70 && tries < 4) {
        await pause(Math.max(3, b.wait) + 1, signal);
        continue;
      }
      throw {
        code:
          {daily_limit: 'rate_limited', busy: 'busy', signed_out: 'session_expired', not_set_up: 'sampling_disabled'}[b.error] ||
          'upstream_error',
      };
    }
  }
  const sample = {limits: async () => ({}), ask: call};

  const first = u => u.user_metadata?.full_name || u.user_metadata?.name || '';
  const parts = {
    db: () => who && {collection: () => storage(who.id)},
    user: () => who && {id: async () => who.id, me: async () => ({id: who.id, name: first(who), avatarUrl: ''})},
    sample: () => who && sample,
    downloads: () => ({
      save: async ({filename, data}) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(data);
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 9000);
      },
    }),
  };
  window.claude = {use: async name => parts[name]?.() || null};

  // ---------- Sign in ----------
  const msg = (t, bad) => {
    $('gateMsg').textContent = t;
    $('gateMsg').className = bad ? 'gerr' : '';
  };
  const busy = (b, on) => {
    b.disabled = on;
  };
  async function open(user) {
    // Nothing of the list is loaded until the lock is open.
    if (user && FC_LOCK.due()) await FC_LOCK.ask();
    who = user;
    if (user)
      try {
        localStorage.setItem('fc-user', JSON.stringify({id: user.id, email: user.email, user_metadata: {full_name: first(user)}}));
      } catch {}
    window.FC_USER = user ? {mail: user.email || first(user)} : null;
    $('gate').classList.add('gone');
    setTimeout(() => $('gate').remove(), 700);
    $('app').inert = false;
    for (const s of [
      'core.js',
      'sample.js',
      'shots.js',
      'new/glide.js',
      'new/data.js',
      'new/know.js',
      'new/bubbles.js',
      'new/sort.js',
      'new/apps.js',
      'new/yt.js',
      'new/start.js',
      'new/changes.js',
      'new/totals.js',
      'new/mix.js',
      'new/app.js',
    ]) {
      const e = document.createElement('script');
      e.src = s;
      e.async = false;
      document.body.append(e);
    }
  }
  let mail = '';
  $('gGoogle').onclick = async e => {
    busy(e.currentTarget, true);
    const {error} = await sb.auth.signInWithOAuth({provider: 'google', options: {redirectTo: location.origin + location.pathname}});
    if (error) {
      busy($('gGoogle'), false);
      msg('Google sign-in did not start. Try again, or use your email.', true);
    }
  };
  $('gMail').onsubmit = async e => {
    e.preventDefault();
    mail = $('gEmail').value.trim();
    const b = $('gSend');
    busy(b, true);
    const {error} = await sb.auth.signInWithOtp({email: mail, options: {emailRedirectTo: location.origin + location.pathname}});
    busy(b, false);
    if (error)
      return msg(
        error.status === 429
          ? 'Too many emails just now. Wait a few minutes, or use Google.'
          : 'That email could not be sent. Check the address.',
        true,
      );
    $('gMail').hidden = true;
    $('gCode').hidden = false;
    $('gDigits').focus();
    msg('We sent an email to ' + mail + '. Type the code in it, or open its link in this same browser.');
  };
  $('gCode').onsubmit = async e => {
    e.preventDefault();
    const b = $('gCheck');
    busy(b, true);
    const {data, error} = await sb.auth.verifyOtp({email: mail, token: $('gDigits').value.replace(/\D/g, ''), type: 'email'});
    busy(b, false);
    if (error || !data.user) return msg('That code is wrong or has expired.', true);
    open(data.user);
  };
  $('gBack').onclick = () => {
    $('gCode').hidden = true;
    $('gMail').hidden = false;
    msg('');
  };
  $('gLook').onclick = () => open(null);
  window.FC_ACCOUNT = {
    signIn: () => location.reload(),
    remove: async () => {
      const {error} = await sb.rpc('delete_my_account');
      if (error) return false;
      await sb.auth.signOut({scope: 'local'}).catch(() => {});
      await local.clear();
      location.reload();
      return true;
    },
    signOut: async () => {
      await sb.auth.signOut({scope: 'local'}).catch(() => {});
      await local.clear();
      location.reload();
    },
  };

  (async () => {
    try {
      const l = JSON.parse(localStorage.getItem('fc-look'));
      if (l?.theme && l.theme !== 'auto') document.documentElement.dataset.look = l.theme;
    } catch {}
    // Coming back to the samples after changing the language.
    let sampling = false;
    try {
      sampling = !!sessionStorage.getItem('fc-sample');
    } catch {}
    if (!sb && sampling) return open(null);
    if (!sb) {
      $('gIn').hidden = true;
      $('gateLoad').hidden = true;
      $('gLook').hidden = false;
      return msg('Sign-in is not connected yet. You can still look around with sample accounts.');
    }
    const {
      data: {session},
      error,
    } = await sb.auth.getSession();
    $('gateLoad').hidden = true;
    if (session) return open(session.user);
    if (sampling) return open(null);
    // The login needs a connection to renew. Without one, open the copy on this device for the person who was signed in.
    let before;
    try {
      before = JSON.parse(localStorage.getItem('fc-user'));
    } catch {}
    if (before && offlineError(error)) return open(before);
    // Offer Google only once it is switched on in Supabase.
    const google = await fetch(cfg.url + '/auth/v1/settings', {headers: {apikey: cfg.key}, signal: AbortSignal.timeout(2500)})
      .then(r => r.json())
      .then(x => x.external?.google !== false)
      .catch(() => true);
    $('gGoogle').hidden = $('gOr').hidden = !google;
    $('gIn').hidden = $('gLook').hidden = false;
    if (/[?&#]error(_code|_description)?=/.test(location.search + location.hash)) {
      history.replaceState(null, '', location.pathname);
      msg('That sign-in link has expired or was already used. Ask for a new one.', true);
    }
  })();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
