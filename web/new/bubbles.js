// Bubbles that drift, push each other and can be thrown. One field runs Home, a second one runs Discover.
// A node is {id, kind: 'action' | 'off' | 'fits' | 'neutral' | 'gap', weight, html, label, level}.
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
class Field {
  constructor(el, tap, o = {}) {
    Object.assign(this, {el, tap, list: [], w: 0, h: 0, t: 0, last: 0, held: null, floor: 0, home: 0.46, action: 52, big: 0.215, ...o});
    new ResizeObserver(() => this.fit()).observe(el);
    const run = now => {
      if (this.dead) return;
      requestAnimationFrame(run);
      this.tick(now);
    };
    requestAnimationFrame(run);
    el.addEventListener('pointerdown', e => this.down(e));
  }
  fit() {
    const {clientWidth: w, clientHeight: h} = this.el;
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w;
    this.h = h;
    if (this.nodes) this.set(this.nodes, null, true);
  }
  get at() {
    return {x: this.w / 2, y: (this.h - this.floor) * this.home};
  }
  // from: where new bubbles come out of, for example the bubble that was tapped.
  set(nodes, from, still) {
    this.nodes = nodes;
    this.woke = this.t;
    if (!this.w) return this.fit();
    const size = this.sizes(nodes),
      known = new Map(this.list.map(b => [b.id, b])),
      first = !this.list.length || !nodes.some(n => n.kind !== 'action' && known.has(n.id));
    for (const b of this.list)
      if (!nodes.some(n => n.id === b.id)) {
        b.gone = true;
        b.goal = 0;
        b.el.disabled = true;
        b.el.tabIndex = -1;
      }
    nodes.forEach((n, i) => {
      let b = known.get(n.id);
      if (b) {
        b.gone = false;
        b.el.disabled = false;
        b.el.tabIndex = 0;
      } else {
        const a = i * 2.399963,
          d = n.kind === 'action' ? 0 : n.kind.endsWith('light') ? 0 : (n.kind === 'off' ? 80 : 140) + i * 9;
        b = {
          id: n.id,
          x: this.at.x + Math.cos(a) * d,
          y: this.at.y + Math.sin(a) * d * 1.25,
          vx: 0,
          vy: 0,
          r: size.get(n.id),
          s: CALM.matches ? 1 : 0,
          wait: i * 0.028,
          p: i * 1.7,
          el: document.createElement('button'),
        };
        b.el.dataset.b = n.id;
        this.el.append(b.el);
        this.list.push(b);
      }
      b.n = n;
      b.goal = size.get(n.id);
      b.el.className = 'bub ' + n.kind + (n.tone ? ' ' + n.tone : '');
      b.el.setAttribute('aria-label', n.label);
      if (b.html !== n.html) b.el.innerHTML = b.html = n.html;
      if (n.level != null) requestAnimationFrame(() => b.el.style.setProperty('--l', n.level));
    });
    if (CALM.matches) {
      this.list = this.list.filter(b => !b.gone || b.el.remove());
      for (const b of this.list) {
        b.r = b.goal;
        b.s = 1;
      }
    }
    if (first || CALM.matches || still) {
      for (let i = 0; i < 600; i++) this.step(1 / 60, false);
      for (const b of this.list) b.vx = b.vy = 0;
    }
    if (from && !CALM.matches)
      for (const b of this.list)
        if (!b.gone && !known.has(b.id)) {
          const dx = b.x - from.x,
            dy = b.y - from.y;
          b.x = from.x + dx * 0.25;
          b.y = from.y + dy * 0.25;
        }
    this.draw();
  }
  // Area follows the numbers, scaled so the bubbles fill the space whether there are 60 accounts or 6,000.
  sizes(list) {
    const room = this.w * (this.h - this.floor * 0.5) * (this.fill || 0.66),
      small = this.small || 31,
      big = Math.min(this.most || 88, this.w * this.big);
    const r = (n, s) =>
      n.kind === 'action' ? n.r || this.action : n.kind.startsWith('add') ? 27 : Math.min(big, Math.max(small, s * Math.sqrt(n.weight)));
    let lo = 0,
      hi = 220;
    for (let i = 0; i < 30; i++) {
      const s = (lo + hi) / 2;
      list.reduce((a, n) => a + Math.PI * r(n, s) ** 2, 0) > room ? (hi = s) : (lo = s);
    }
    return new Map(list.map(n => [n.id, r(n, lo)]));
  }
  tick(now) {
    const dt = Math.min(1 / 30, (now - this.last) / 1000);
    this.last = now;
    if (!this.on || document.hidden || CALM.matches || dt <= 0 || !this.w) {
      if (!this.on) this.woke = this.t;
      return;
    }
    // They drift while the screen settles, then rest, so a bubble stays where the eye left it. Touching one wakes them.
    if (this.held || this.list.some(b => b.gone)) this.woke = this.t;
    const awake = this.t - (this.woke || 0);
    if (awake > 9) return;
    this.t += dt;
    this.step(dt, Math.max(0, Math.min(1, (6 - awake) / 2)));
    const k = 1 - Math.pow(0.0008, dt);
    for (const b of this.list) {
      b.wait -= dt;
      b.r += (b.goal - b.r) * k;
      if (b.gone) b.s += -b.s * Math.min(1, k * 1.6);
      else if (b.wait <= 0) b.s += (1 - b.s) * k;
    }
    this.list = this.list.filter(b => !(b.gone && b.s < 0.04) || b.el.remove());
    this.draw();
  }
  step(dt, drift) {
    const {x: hx, y: hy} = this.at,
      was = this.list.map(b => [b.x, b.y]),
      keep = Math.pow(0.08, dt),
      lim = v => Math.max(-900, Math.min(900, v));
    for (const b of this.list) {
      if (this.held?.b === b) {
        b.x += (this.held.x - b.x) * 0.35;
        b.y += (this.held.y - b.y) * 0.35;
        continue;
      }
      const pull = b.n.kind === 'action' ? 16 : b.n.kind === 'off' || b.n.kind.endsWith('light') ? 2.4 : this.pull || 0.55;
      let ax = (hx - b.x) * pull * 0.8,
        ay = (hy - b.y) * pull;
      if (drift) {
        ax += Math.cos(this.t * 0.55 + b.p) * 9 * drift;
        ay += Math.sin(this.t * 0.45 + b.p * 1.3) * 9 * drift;
      }
      b.vx = (b.vx + ax * dt) * keep;
      b.vy = (b.vy + ay * dt) * keep;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    const L = this.list,
      firm = b =>
        b.gone ? 0 : b.n.kind !== 'action' || this.held?.b === b ? 1 : Math.min(1, Math.max(0, (80 - Math.hypot(b.x - hx, b.y - hy)) / 50)),
      mass = b => (this.held?.b === b ? 40 : b.n.kind === 'action' ? 30 : 1);
    for (let q = 0; q < 7; q++)
      for (let i = 0; i < L.length; i++) {
        const a = L[i];
        for (let j = i + 1; j < L.length; j++) {
          const b = L[j],
            dx = b.x - a.x,
            dy = b.y - a.y,
            gap = Math.max(0.01, Math.hypot(dx, dy)),
            need = a.r + b.r + 4;
          if (gap >= need) continue;
          const f = ((need - gap) * 0.5 * firm(a) * firm(b)) / gap,
            k = (mass(b) / (mass(a) + mass(b))) * 2;
          a.x -= dx * f * k;
          a.y -= dy * f * k;
          b.x += dx * f * (2 - k);
          b.y += dy * f * (2 - k);
        }
        const slip = a.r > 56 ? (this.slip ?? 12) : 1;
        a.x = Math.min(Math.max(a.x, a.r - slip), this.w - a.r + slip);
        a.y = Math.min(Math.max(a.y, a.r + 2), Math.max(a.r, this.h - this.floor - (this.tuck ?? 34)));
      }
    L.forEach((b, i) => {
      b.vx = lim((b.x - was[i][0]) / dt);
      b.vy = lim((b.y - was[i][1]) / dt);
    });
  }
  draw() {
    for (const b of this.list) {
      const d = Math.round(b.r * 2);
      if (b.d !== d) {
        b.d = d;
        b.el.style.width = b.el.style.height = d + 'px';
        b.el.style.setProperty('--d', d + 'px');
      }
      b.el.style.transform = `translate3d(${(b.x - d / 2).toFixed(1)}px,${(b.y - d / 2).toFixed(1)}px,0) scale(${b.s.toFixed(3)})`;
    }
  }
  down(e) {
    const el = e.target.closest('.bub'),
      b = this.list.find(b => b.el === el);
    if (!b || b.gone) return;
    const o = this.el.getBoundingClientRect(),
      x0 = e.clientX,
      y0 = e.clientY,
      pos = e => ({b, x: e.clientX - o.x, y: e.clientY - o.y});
    let moved = false,
      trail = [];
    this.woke = this.t;
    el.classList.add('press');
    const move = e => {
      if (!moved && Math.hypot(e.clientX - x0, e.clientY - y0) < 8) return;
      moved = true;
      this.held = pos(e);
      trail = [...trail.slice(-4), [e.clientX, e.clientY, e.timeStamp]];
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      el.classList.remove('press');
      this.held = null;
      if (moved) {
        const [a, z] = [trail[0], trail.at(-1)],
          t = Math.max(16, z[2] - a[2]) / 1000;
        b.vx = Math.max(-900, Math.min(900, (z[0] - a[0]) / t));
        b.vy = Math.max(-900, Math.min(900, (z[1] - a[1]) / t));
        this.dragged = true;
        setTimeout(() => (this.dragged = false), 60);
      }
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }
  // Taps arrive as clicks, so a keyboard and VoiceOver work too.
  click(e) {
    const el = e.target.closest('.bub');
    if (!el || this.dragged || !this.el.contains(el)) return false;
    const b = this.list.find(b => b.el === el);
    if (b && !b.gone) this.tap(b.id, {x: b.x, y: b.y, r: b.r});
    return true;
  }
}

// A stack of cards. Each card leaves in the direction of its action, by swipe or by button.
// moves: {left: name, right: name, up: name, down: name}. Calls done(id, name).
class Deck {
  constructor(el, {ids, card, moves, done, empty}) {
    Object.assign(this, {el, ids, card, moves, done, empty});
    this.show();
  }
  show() {
    const [a, b] = this.ids;
    this.busy = false;
    this.el.innerHTML = a
      ? (b ? `<div class="card under" aria-hidden="true" inert>${this.card(b)}</div>` : '') +
        `<div class="card top" data-id="${esc(a)}">${this.card(a)}</div>`
      : '';
    this.top = this.el.querySelector('.top');
    this.under = this.el.querySelector('.under');
    if (!a) return this.empty();
    this.drag();
  }
  paint(x, y) {
    const k = Math.min(1, Math.hypot(x, y) / 220);
    this.top.style.transform = `translate3d(${x}px,${y}px,0) rotate(${x / 26}deg)`;
    this.under?.style.setProperty('--k', k);
    const m = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down';
    this.el.dataset.to = k > 0.25 ? this.moves[m] || '' : '';
    this.el.style.setProperty('--k', k);
  }
  drag() {
    const c = this.top;
    c.onpointerdown = e => {
      if (this.busy || e.target.closest('button,a') || e.button) return;
      const x0 = e.clientX,
        y0 = e.clientY,
        two = this.moves.up;
      let x = 0,
        y = 0,
        t = e.timeStamp,
        vx = 0,
        vy = 0;
      c.setPointerCapture(e.pointerId);
      c.style.transition = 'none';
      this.under && (this.under.style.transition = 'none');
      c.onpointermove = e => {
        const nx = e.clientX - x0,
          ny = (e.clientY - y0) * (two ? 1 : 0.15),
          dt = Math.max(1, e.timeStamp - t);
        vx = (nx - x) / dt;
        vy = (ny - y) / dt;
        x = nx;
        y = ny;
        t = e.timeStamp;
        this.paint(x, y);
      };
      c.onpointerup = c.onpointercancel = e => {
        c.onpointermove = c.onpointerup = c.onpointercancel = null;
        const X = x + vx * 160,
          Y = y + vy * 160,
          dir = Math.abs(X) > Math.abs(Y) ? (X < 0 ? 'left' : 'right') : Y < 0 ? 'up' : 'down';
        e.type === 'pointerup' && Math.max(Math.abs(X), Math.abs(Y)) > 110 && this.moves[dir] ? this.leave(dir, x, y) : this.back();
      };
    };
  }
  back() {
    for (const c of [this.top, this.under]) if (c) c.style.transition = '';
    this.top.style.transform = '';
    this.under?.style.setProperty('--k', 0);
    this.el.dataset.to = '';
  }
  go(name) {
    const dir = Object.keys(this.moves).find(k => this.moves[k] === name);
    if (dir && !this.busy && this.top) this.leave(dir, 0, 0);
  }
  leave(dir, x, y) {
    const id = this.ids[0],
      name = this.moves[dir],
      w = innerWidth * 1.25,
      h = innerHeight * 1.1;
    this.busy = true;
    this.el.dataset.to = name;
    this.el.style.setProperty('--k', 1);
    const [X, Y] = {left: [-w, y], right: [w, y], up: [x, -h], down: [x, h]}[dir],
      next = () => {
        this.el.dataset.to = '';
        if (this.done(id, name) === false) return this.show();
        this.ids.shift();
        this.show();
      };
    if (CALM.matches) return next();
    this.top.style.transition = 'transform .3s cubic-bezier(.4,0,.7,.4)';
    this.top.style.transform = `translate3d(${X}px,${Y}px,0) rotate(${X / 40}deg)`;
    if (this.under) {
      this.under.style.transition = '';
      this.under.style.setProperty('--k', 1);
    }
    setTimeout(next, 280);
  }
}
