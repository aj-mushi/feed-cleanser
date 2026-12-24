'use strict';
// Slide a finger along the dock, the platform row or any switch, and the highlight follows it. Letting go chooses what is under it.
// A plain tap still works as before, and so does the keyboard: letting go simply presses the button.
(() => {
  const ROWS = '.dock,.plats,.seg';
  let g = null,
    quiet = 0;
  const mid = b => b.offsetLeft + b.offsetWidth / 2;
  const mark = b => {
    if (g.near === b) return;
    g.near?.classList.remove('near');
    b?.classList.add('near');
    if (g.near && b) navigator.vibrate?.(4);
    g.near = b;
  };
  function follow(x) {
    const at = Math.max(mid(g.all[0]), Math.min(mid(g.all.at(-1)), x - g.box.left)),
      half = g.pill.offsetWidth / 2;
    // Where the highlight would sit with no movement: its left edge plus any margin the screen gives it.
    g.pill.style.translate = `${at - half - g.pill.offsetLeft}px 0`;
    mark(g.all.reduce((a, b) => (Math.abs(mid(b) - at) < Math.abs(mid(a) - at) ? b : a)));
  }
  function stop(choose) {
    const {near, row, pill, was} = g;
    near?.classList.remove('near');
    row.classList.remove('gliding');
    void pill.offsetWidth;
    g = null;
    // The highlight goes home first, so choosing where it already was, or being interrupted, never leaves it stranded.
    if (!choose || !near || near.matches('[aria-current],[aria-pressed="true"]')) pill.style.cssText = was;
    if (choose && near && !near.matches('[aria-current],[aria-pressed="true"]')) {
      near.click();
      // Most screens draw the switch again. If one did not, the highlight goes back to what is really chosen.
      setTimeout(() => {
        if (pill.isConnected && !g && pill.classList.contains('pill') && pill.style.translate.includes('px')) pill.style.cssText = was;
      }, 500);
    }
    quiet = performance.now() + 60;
  }
  document.addEventListener('pointerdown', e => {
    if (g || !e.isPrimary || e.button) return;
    const row = e.target.closest?.(ROWS),
      pill = row?.querySelector('.pill,.bead');
    if (!pill) return;
    g = {row, pill, id: e.pointerId, x: e.clientX, y: e.clientY, was: pill.style.cssText, on: false};
  });
  addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    // The screen may have been drawn again underneath the finger.
    if (!g.pill.isConnected) return (g = null);
    if (!g.on) {
      const dx = Math.abs(e.clientX - g.x);
      if (dx < 8 || dx < Math.abs(e.clientY - g.y)) return;
      g.on = true;
      g.all = [...g.row.querySelectorAll('button')];
      g.box = g.row.getBoundingClientRect();
      g.box = {left: g.box.left + g.row.clientLeft};
      g.row.classList.add('gliding');
      g.pill.style.opacity = 1;
    }
    follow(e.clientX);
  });
  addEventListener('pointerup', e => {
    if (g && e.pointerId === g.id) g.on ? stop(true) : (g = null);
  });
  addEventListener('pointercancel', e => {
    if (g && e.pointerId === g.id) g.on ? stop(false) : (g = null);
  });
  // A mouse also sends a click where it was let go. The slide has already chosen, so that one is ignored.
  addEventListener(
    'click',
    e => {
      if (e.isTrusted && performance.now() < quiet && e.target.closest?.(ROWS)) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
})();
