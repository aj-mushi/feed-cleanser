'use strict';
// App lock: a PIN, and Face ID or a fingerprint where the phone offers it, before the list is shown.
// It is for this device only. The PIN itself is never stored or sent: only a slow, salted check of it stays in this browser.
// It keeps out somebody holding the phone. It does not encrypt the copy on the device, and the app never says that it does.
window.FC_LOCK = (() => {
  const KEY = 'fc-lock',
    AWAY = 'fc-away',
    SIZE = 6,
    ROUNDS = 310000;
  const svg = n => `<svg aria-hidden="true"><use href="new/icons.svg#${n}"/></svg>`,
    b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))),
    raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
    bytes = n => crypto.getRandomValues(new Uint8Array(n));
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY));
    } catch {
      return null;
    }
  };
  const write = o => {
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
      return true;
    } catch {
      return false;
    }
  };
  const drop = k => {
    try {
      localStorage.removeItem(k);
    } catch {}
  };
  const change = o => write({...read(), ...o});
  async function digest(pin, salt, rounds) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds}, k, 256));
  }
  const matches = async (pin, l) => (await digest(pin, raw(l.salt), l.rounds)) === l.check;
  // 000000, 123456 and 654321 are the first ones anybody tries.
  const easy = p => [0, 1, -1].some(d => [...p].every((c, n) => !n || c - p[n - 1] === d));

  // ---------- Face ID or fingerprint ----------
  let asking = false;
  const canBio = async () => {
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  };
  async function bioAsk(options, make) {
    asking = true;
    try {
      return await navigator.credentials[make ? 'create' : 'get']({publicKey: {challenge: bytes(32), timeout: 60000, ...options}});
    } catch {
      return null;
    } finally {
      asking = false;
    }
  }
  async function bioOn() {
    const c = await bioAsk(
      {
        rp: {name: 'Feed Cleanser'},
        user: {id: bytes(16), name: 'App lock', displayName: 'Feed Cleanser app lock'},
        pubKeyCredParams: [
          {type: 'public-key', alg: -7},
          {type: 'public-key', alg: -257},
        ],
        authenticatorSelection: {authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged'},
      },
      true,
    );
    return !!c && change({bio: b64(c.rawId)});
  }
  async function bioCheck() {
    const l = read();
    if (!l?.bio) return false;
    const c = await bioAsk({allowCredentials: [{type: 'public-key', id: raw(l.bio)}], userVerification: 'required'});
    // The phone marks its answer when it really checked a face, a finger or its own passcode.
    return !!c && b64(c.rawId) === l.bio && !!(new Uint8Array(c.response.authenticatorData)[32] & 4);
  }
  function bioOff() {
    const id = read()?.bio;
    change({bio: ''});
    if (id)
      try {
        PublicKeyCredential.signalUnknownCredential?.({
          rpId: location.hostname,
          credentialId: id.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''),
        })?.catch?.(() => {});
      } catch {}
  }

  // ---------- The number pad ----------
  // Resolves with the PIN that "ok" accepted, true for a face or finger, or null when it is closed.
  let box = null;
  function pad({title, note = '', ok, bio = false, close = false, forgot = false}) {
    return new Promise(done => {
      const d = document.createElement('dialog');
      d.id = 'lock';
      d.setAttribute('aria-labelledby', 'lockT');
      d.setAttribute('closedby', 'none');
      const key = n => `<button type="button" class="nkey glass" data-n="${n}">${n}</button>`;
      d.innerHTML = `<div class="orbs" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><div class="lockin">
  <span class="lockic">${svg('lock-simple')}</span><h2 id="lockT">${title}</h2><p id="lockN" role="status">${note}</p>
  <div class="pins" role="img" aria-label="0 of ${SIZE} numbers entered">${'<i></i>'.repeat(SIZE)}</div>
  <div class="npad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(key).join('')}${bio ? `<button type="button" class="nkey" data-n="bio" aria-label="Use face or fingerprint">${svg('fingerprint')}</button>` : '<span></span>'}${key(0)}<button type="button" class="nkey" data-n="del" aria-label="Delete the last number">${svg('backspace')}</button></div>
  ${close ? '<button type="button" class="link" data-n="close">Cancel</button>' : ''}${forgot ? '<button type="button" class="link" data-n="forgot">Forgot PIN?</button>' : ''}</div>`;
      document.body.append(d);
      let pin = '',
        busy = false,
        over = false,
        clock;
      const say = (t, bad) => {
          const n = d.querySelector('#lockN');
          n.textContent = t;
          n.className = bad ? 'gerr' : '';
        },
        show = () => {
          const p = d.querySelector('.pins');
          [...p.children].forEach((x, n) => x.classList.toggle('on', n < pin.length));
          p.setAttribute('aria-label', `${pin.length} of ${SIZE} numbers entered`);
        },
        end = v => {
          if (over) return;
          over = true;
          clearInterval(clock);
          removeEventListener('keydown', typed, true);
          box = null;
          d.close();
          d.remove();
          done(v);
        },
        held = () => Math.ceil(((read()?.until || 0) - Date.now()) / 1000),
        wait = () => {
          clearInterval(clock);
          const tick = () => {
            const s = held(),
              on = forgot && s > 0;
            for (const b of d.querySelectorAll('.nkey')) if (b.dataset.n !== 'bio') b.disabled = on;
            if (on) return say(`Too many tries. Wait ${s} s.`, true);
            clearInterval(clock);
            if (d.querySelector('#lockN').textContent.includes('Wait')) say('');
          };
          clock = setInterval(tick, 500);
          tick();
        };
      async function press(n) {
        if (busy || over) return;
        if (n === 'close') return end(null);
        if (n === 'forgot') return forget(d);
        if (n === 'bio') {
          busy = true;
          const yes = await bioCheck();
          busy = false;
          if (yes) end(true);
          else say('Not recognised. Use your PIN.');
          return;
        }
        if (forgot && held() > 0) return;
        if (n === 'del') pin = pin.slice(0, -1);
        else if (pin.length < SIZE) pin += n;
        show();
        if (pin.length < SIZE) return;
        busy = true;
        const r = await ok(pin);
        busy = false;
        if (over) return;
        if (r === true) return end(pin);
        pin = '';
        d.querySelector('.pins').animate?.(
          matchMedia('(prefers-reduced-motion: reduce)').matches ? [] : [0, -9, 8, -6, 4, 0].map(x => ({translate: x + 'px 0'})),
          320,
        );
        show();
        say(r, true);
        wait();
      }
      function typed(e) {
        if (d.querySelector('.lockask')) return;
        if (/^\d$/.test(e.key)) press(e.key);
        else if (e.key === 'Backspace') press('del');
        else if (e.key === 'Escape') close && press('close');
        else return;
        e.preventDefault();
        e.stopPropagation();
      }
      addEventListener('keydown', typed, true);
      d.addEventListener('click', e => {
        const n = e.target.closest('[data-n]')?.dataset.n;
        if (n) press(n);
      });
      d.addEventListener('cancel', e => {
        e.preventDefault();
        if (close) end(null);
      });
      // Some phones close a dialog with their back gesture whatever the page says, so it opens again.
      d.addEventListener('close', () => !over && d.isConnected && !d.open && d.showModal());
      box = d;
      d.showModal();
      wait();
      // Phones may refuse to ask for a face before a touch. The button is there for that.
      if (bio) {
        busy = true;
        bioCheck().then(yes => {
          busy = false;
          if (yes) end(true);
        });
      }
    });
  }
  function forget(d) {
    const s = document.createElement('div');
    s.className = 'lockask';
    s.innerHTML = `<h2>Forgot your PIN?</h2><p class="q">Sign out, then sign in again. Your saved list stays in your account. Changes made without a connection and not saved yet are lost.</p><div class="two"><button type="button" class="cta plain" data-q="no">Cancel</button><button type="button" class="cta" data-q="yes">Sign out</button></div>`;
    d.querySelector('.lockin').inert = true;
    d.append(s);
    s.querySelector('button').focus();
    s.onclick = e => {
      const q = e.target.closest('[data-q]')?.dataset.q;
      if (q === 'no') {
        s.remove();
        d.querySelector('.lockin').inert = false;
      }
      if (q === 'yes') {
        e.target.closest('[data-q]').disabled = true;
        FC_ACCOUNT.signOut();
      }
    };
  }

  // ---------- When it asks ----------
  let locked = false;
  const tries = async pin => {
    const l = read();
    if (await matches(pin, l)) {
      change({miss: 0, until: 0});
      return true;
    }
    const miss = (l.miss || 0) + 1;
    // Five tries, then a wait that grows. It is kept, so closing the app does not start the count again.
    change({miss, until: miss % 5 ? 0 : Date.now() + [30, 60, 300, 900][Math.min(3, miss / 5 - 1)] * 1000});
    return 'Wrong PIN';
  };
  const due = () => {
    const l = read();
    if (!l) return false;
    let at = 0;
    try {
      at = +localStorage.getItem(AWAY) || 0;
    } catch {}
    const gone = Date.now() - at;
    return !at || gone < 0 || gone >= (l.wait || 0) * 60000;
  };
  async function ask() {
    if (locked) return;
    locked = true;
    document.documentElement.classList.add('locked');
    await pad({title: 'Feed Cleanser is locked', note: 'Enter your PIN', ok: tries, bio: !!read()?.bio, forgot: true});
    locked = false;
    drop(AWAY);
    document.documentElement.classList.remove('locked', 'veil');
  }
  const leaving = () => {
    if (!read() || asking) return;
    document.documentElement.classList.add('veil');
    // While it is locked the clock is left alone. Otherwise closing the locked app would count as having just used it.
    if (!locked && window.FC_USER)
      try {
        localStorage.setItem(AWAY, Date.now());
      } catch {}
  };
  const back = () => {
    if (window.FC_USER && !locked && due() && localStorage.getItem(AWAY)) return ask();
    document.documentElement.classList.remove('veil');
    if (!locked) drop(AWAY);
  };
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? leaving() : back()));
  addEventListener('pagehide', leaving);
  addEventListener('pageshow', e => e.persisted && back());

  // ---------- Setting it up ----------
  async function choose() {
    for (let note = 'Six numbers, for this phone only'; ; note = 'Those did not match. Choose again.') {
      const first = await pad({
        title: 'Choose a PIN',
        note,
        close: true,
        ok: async p => (easy(p) ? 'Too easy to guess. Choose another.' : true),
      });
      if (!first) return false;
      let same = false;
      const again = await pad({title: 'Enter it again', close: true, ok: async p => ((same = p === first), true)});
      if (!again) return false;
      if (!same) continue;
      const salt = bytes(16);
      return change({
        salt: b64(salt),
        rounds: ROUNDS,
        check: await digest(first, salt, ROUNDS),
        miss: 0,
        until: 0,
        wait: read()?.wait ?? 5,
      });
    }
  }
  const prove = () => pad({title: 'Enter your PIN', ok: tries, bio: !!read()?.bio, close: true, forgot: true});
  return {
    on: () => !!read(),
    get: read,
    due,
    ask,
    canBio,
    choose,
    prove,
    bioOn,
    bioOff,
    setWait: m => change({wait: m}),
    off: () => {
      if (read()?.bio) bioOff();
      drop(KEY);
      drop(AWAY);
    },
    // Another sheet that opens later would sit on top, so the lock goes back above it.
    raise: () => {
      if (!locked || !box) return;
      box.close();
      box.showModal();
    },
  };
})();
