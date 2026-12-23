// Reads screenshots on the device with Tesseract. Nothing in an image leaves the browser.
// The usernames it finds go into the box for the person to check, because text reading makes mistakes.
const SHOT_WORDS = /^(following|follow|followers?|friends?|message|remove|requested|search|sort|sorted|by|default|verified|subscribe|subscriptions|suggested|mutual|see|all|more|back|home|posts?|likes|edit|share|profile|threads|replies|reposts|cancel|done|for|you|people|accounts?|categories|contacts|discover|inbox|least|most|interacted|shown|feed|with|in|the|and|x)$/i;
const cutPlus = s => s.replace(/^[^@a-z0-9_]+|[^a-z0-9_]+$/gi, '');

// lines: [{text, x, y, h, words: [{text, x}]}] from one screenshot, top to bottom. width: image width.
function shotHandles(lines, p, width) {
  const out = [], good = w => { const h = cleanHandle(w, p); return h && h.length > 2 && !SHOT_WORDS.test(h) && !/^\d+$/.test(h) ? h : ''; };
  const at = lines.flatMap(l => l.words.filter(w => /^[^a-z0-9]?@[a-z0-9_.]{3,}/i.test(w.text)).map(w => good(cutPlus(w.text).replace(/^@/, '')))).filter(Boolean);
  // X, and TikTok in some versions, mark usernames with @.
  if (p === 'x' || at.length > 2) return [...new Set(at)];
  // Elsewhere each row is a username with a display name under it. Buttons sit on the right.
  let prev = null;
  for (const l of lines) {
    const left = l.words.filter(w => w.x < width * .62), txt = left.map(w => cutPlus(w.text)).filter(w => w && !(w.length < 3 && left.length > 1));
    const h = txt.length === 1 && left[0].x < width * .36 ? good(txt[0]) : '', under = prev && l.y - prev.y < Math.max(prev.h, l.h) * 1.95;
    if (h && !under) { out.push(h); prev = l; } else if (txt.length) prev = under ? null : l;
  }
  return [...new Set(out)];
}
function shotCounts(text) {
  const num = s => { const m = s.replace(/\s/g, '').match(/^([\d.,]+)([KM]?)$/i); if (!m) return null; if (m[2]) return Math.round(parseFloat(m[1].replace(',', '.')) * (/k/i.test(m[2]) ? 1e3 : 1e6)); return +m[1].replace(/[.,]/g, ''); };
  const t = text.replace(/\n/g, ' \n '), get = w => { const m = t.match(new RegExp('([\\d][\\d.,]*[KM]?)\\s*' + w + '\\b', 'i')); return m ? num(m[1]) : null; };
  let fans = get('followers'), fol = get('following');
  // Instagram and TikTok put the numbers on one line and the labels on the next.
  const L = text.split('\n').map(x => x.trim()).filter(Boolean);
  L.forEach((l, i) => { const labels = l.toLowerCase().match(/posts|followers|following|likes/g), ns = (L[i - 1] || '').match(/\d[\d.,]*[KM]?/gi); if (labels?.includes('followers') && labels.includes('following') && ns?.length === labels.length) { fans = num(ns[labels.indexOf('followers')]); fol = num(ns[labels.indexOf('following')]); } });
  return {fans, fol};
}
async function readShots(files, p, onStep) {
  const dir = new URL('vendor/ocr/', document.baseURI).href;
  if (!window.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = dir + 'tesseract.min.js'; s.onload = ok; s.onerror = () => no(Error('The screenshot reader could not load. Check your connection and try again.')); document.head.append(s); });
  onStep(0);
  const w = await Tesseract.createWorker('eng', 1, {workerPath: dir + 'worker.min.js', corePath: dir + 'tesseract-core-lstm.js', langPath: dir.replace(/\/$/, ''), workerBlobURL: false});
  const found = [], c = {fans: null, fol: null};
  try {
    await w.setParameters({tessedit_pageseg_mode: '11', preserve_interword_spaces: '1'});
    for (const [i, f] of files.entries()) {
      onStep(i + 1); let img; try { img = await createImageBitmap(f); } catch { throw Error(f.name + ' is not an image this app can read.'); }
      const k = Math.min(2.5, Math.max(1, 1300 / img.width)), cv = document.createElement('canvas'), g = cv.getContext('2d', {willReadFrequently: true});
      if (img.width * img.height > 4e7) throw Error(f.name + ' is too large.');
      cv.width = img.width * k; cv.height = img.height * k; g.filter = 'grayscale(1)'; g.drawImage(img, 0, 0, cv.width, cv.height);
      // Dark mode screenshots read better turned light.
      const d = g.getImageData(0, 0, cv.width, cv.height).data; let sum = 0, n = 0; for (let q = 0; q < d.length; q += 4000) { sum += d[q]; n++; }
      if (sum / n < 110) { g.filter = 'none'; g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); }
      const {data} = await w.recognize(cv, {}, {blocks: true, text: true}), words = [];
      for (const b of data.blocks || []) for (const q of b.paragraphs) for (const l of q.lines) for (const x of l.words) if (x.confidence > 25) words.push({text: x.text, x: x.bbox.x0, y: x.bbox.y0, h: x.bbox.y1 - x.bbox.y0, m: (x.bbox.y0 + x.bbox.y1) / 2});
      // Round profile pictures can be read as one giant letter that would join two rows.
      const mid = words.map(x => x.h).sort((a, b) => a - b)[words.length >> 1] || 0; for (let q = words.length; q--;) if (words[q].h > mid * 1.8) words.splice(q, 1);
      words.sort((a, b) => a.m - b.m); const lines = [];
      for (const x of words) { const l = lines.at(-1); if (l && Math.abs(l.m - x.m) < Math.max(l.h, x.h) * .5) { l.words.push(x); l.h = Math.max(l.h, x.h); } else lines.push({m: x.m, h: x.h, words: [x]}); }
      for (const l of lines) { l.words.sort((a, b) => a.x - b.x); l.y = l.m; l.text = l.words.map(x => x.text).join(' '); }
      const hs = shotHandles(lines, p, cv.width), k2 = shotCounts(lines.map(l => l.text).join('\n'));
      if (hs.length > 1) found.push(...hs); else { c.fans = k2.fans ?? c.fans; c.fol = k2.fol ?? c.fol; if (hs.length && k2.fans == null) found.push(...hs); }
    }
  } finally { await w.terminate(); }
  return {handles: [...new Map(found.map(h => [h.toLowerCase(), h])).values()], counts: c};
}
