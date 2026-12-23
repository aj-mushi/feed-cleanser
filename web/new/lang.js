'use strict';
// Shows the app in another language. The app itself is written in English; this changes what is put on the screen, as it is put there.
// Names of accounts, usernames and anything typed are left alone. The phrases are in lang/sw.txt, which anybody can edit.
const LANGS = {en: 'English', sw: 'Kiswahili'};
const NUM = /[−+]?\d+(?:[.,:]\d+)*/g;
const KEEP = '.item b,.item .q,.ticks b,.ticks .q,.face h2,.at,.av,.art,textarea,script,style,[data-keep]';
let lang = 'en';
try {
  lang = LANGS[localStorage.getItem('fc-lang')] ? localStorage.getItem('fc-lang') : 'en';
} catch {}
const phrases = new Map(),
  shapes = [],
  done = new Map(),
  written = new Set(), // what this file wrote itself, so it is never read as English again
  missing = new Set();

function readPhrases(text) {
  for (const l of text.split('\n')) {
    const at = l.indexOf(' | ');
    if (at < 1) continue;
    const from = l.slice(0, at).trim(),
      to = l.slice(at + 3).trim();
    if (!from.includes('*')) phrases.set(from, to);
    else {
      const re = from.replace(/[.?+^$()[\]{}|\\]/g, '\\$&').replace(/[*#]/g, c => (c === '#' ? '([−+]?\\d+(?:[.,:]\\d+)*)' : '(.+?)'));
      shapes.push({re: new RegExp('^' + re + '$'), to, size: from.length});
    }
  }
  shapes.sort((a, b) => b.size - a.size);
}
// Puts the numbers and names back, in order, or where {1} and {2} say.
function fill(to, parts) {
  if (/\{\d\}/.test(to)) return to.replace(/\{(\d)\}/g, (_, n) => parts[n - 1] ?? '');
  let q = 0;
  return to.replace(/[*#]/g, () => parts[q++] ?? '');
}
function tr(s) {
  if (lang === 'en' || !s || !phrases.size) return s;
  const core = s.replace(/\s+/g, ' ').trim();
  if (!/\p{L}/u.test(core) || written.has(core)) return s;
  if (!done.has(core)) {
    if (done.size > 6000) (done.clear(), written.clear());
    let out = phrases.get(core);
    if (out === undefined) {
      const nums = core.match(NUM) || [],
        plain = phrases.get(core.replace(NUM, '#'));
      if (nums.length && plain !== undefined) out = fill(plain, nums);
    }
    if (out === undefined)
      for (const x of shapes) {
        const m = core.match(x.re);
        if (m) {
          out = fill(
            x.to,
            m.slice(1).map(p => phrases.get(p) ?? p),
          );
          break;
        }
      }
    if (out === undefined) missing.add(core);
    else written.add(out);
    done.set(core, out);
  }
  const out = done.get(core);
  return out === undefined ? s : s.match(/^\s*/)[0] + out + s.match(/\s*$/)[0];
}

const ATTRS = ['aria-label', 'placeholder', 'alt'];
function translate(n) {
  if (n.nodeType === 3) {
    if (n.parentElement?.closest(KEEP)) return;
    const t = tr(n.data);
    if (t !== n.data) n.data = t;
    return;
  }
  if (n.nodeType !== 1) return;
  for (const a of ATTRS)
    if (n.hasAttribute(a)) {
      const v = n.getAttribute(a),
        t = tr(v);
      if (t !== v) n.setAttribute(a, t);
    }
  n.childNodes.forEach(translate);
}
const LOCALE = lang === 'en' ? undefined : lang;
function setLang(k) {
  try {
    localStorage.setItem('fc-lang', k);
  } catch {}
  location.reload();
}
if (lang !== 'en') {
  document.documentElement.lang = lang;
  // Watches what the app draws. This runs before the screen is painted, so English does not flash by.
  new MutationObserver(l => {
    if (!phrases.size) return;
    for (const m of l) {
      if (m.type === 'childList') m.addedNodes.forEach(translate);
      else translate(m.target);
    }
  }).observe(document.documentElement, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS});
  fetch('new/lang/' + lang + '.txt')
    .then(r => (r.ok ? r.text() : ''))
    .then(t => {
      readPhrases(t);
      translate(document.body);
      for (const a of document.querySelectorAll('a[href="privacy.html"]')) a.href = 'privacy-' + lang + '.html';
    })
    .catch(() => {});
}
document.addEventListener('click', e => {
  const k = e.target.closest?.('[data-lang]')?.dataset.lang;
  if (k && k !== lang) setLang(k);
});
