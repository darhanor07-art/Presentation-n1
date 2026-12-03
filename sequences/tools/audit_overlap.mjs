// Overlap audit: nothing may cover numbers / "?" / answer letters (SPEC §3).
//   NODE_PATH=/opt/node-tools/node_modules node sequences/tools/audit_overlap.mjs <deck.html> [--step 250] [--shards 4] [--only 3,7]
// For every slide: final state (all clicks) and every --step ms after the entering move has finished (?capture=1 + MX.seek).
// Checks on text nodes of the main layer that contain a digit, "?" or an option letter:
//   (a) fully inside the frame with a margin >= 24 px (always in the FINAL state with the actually displayed camera; otherwise while at the rest frame),
//   (d) not clipped by its own card (horizontal bbox outside the card, or scrollWidth > clientWidth),
//   (b) no intersection with a visible [data-cover] element (props / front / photos / stickers / stamps) unless the text lies inside it,
//   (c) no intersection with another text node.
// Phase-4 rules (T5):
//   (e) 'ell-text'   : a red ellipse stroke (path.vx-ell, sampled with getPointAtLength / getScreenCTM, only the part already drawn) never crosses a glyph box,
//   (f) 'margin'     : text inside a card keeps >= 30 card-px from the card's red margin line (rotation aware, probes in card space),
//   (g) 'thread'     : the red string (path.vx-thread) is drawn under the cards (its svg precedes the slide group in the DOM, no z-index) and never crosses text outside a card,
//   (h) 'typed'      : in the FINAL state every [data-full] element (plates, typed lines) shows exactly its full text,
//   (j) 'plate'      : a plate / typed line stays inside its card (right edge) and inside the frame,
//   (i) 'clipped'    : no element with overflow != visible hides content (scrollHeight/scrollWidth) and, in the FINAL state, no inset() clip-path hides the end of a text.
// Output: JSON summary on stdout; exit code 1 if there are violations.
import { createRequire } from 'module'; import path from 'path';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(process.env.NODE_PATH || '/opt/node-tools/node_modules', 'playwright'))); }
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
const file = a.find(x => !x.startsWith('--') && (a.indexOf(x) === 0 || !a[a.indexOf(x) - 1].startsWith('--')));
if (!file) { console.error('usage: audit_overlap.mjs <deck.html> [--step 250] [--shards 4] [--only 3,7]'); process.exit(2); }
const url = 'file://' + path.resolve(file) + '?capture=1', STEP = +arg('step', 250), SH = +arg('shards', 4), only = arg('only', '') ? arg('only', '').split(',').map(Number) : null;

function pageAudit(i, isFinal) {
  const D = MX.deck, sp = D.slides[i], X = sp.X, MARGIN = 24;
  const vis = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05) return false; const cp = cs.clipPath; if (cp && cp !== 'none') { const m = cp.match(/inset\([^)]*?([\d.]+)%[^)]*\)/); const mm = cp.match(/inset\(\s*(-?[\d.]+)%\s+(-?[\d.]+)%/); if (mm && +mm[2] >= 99) return false; } } return true; };
  const texts = [], rg = document.createRange();
  const wk = document.createTreeWalker(X.g, NodeFilter.SHOW_TEXT);
  for (let n; (n = wk.nextNode());) {
    const t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (!t) continue;
    const el = n.parentElement; if (!el || el.closest('svg') || !vis(el)) continue;
    rg.selectNodeContents(n); const r = rg.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    texts.push({ t, el, r, key: /[0-9?=≈]|^[A-D]\)|\([A-D]\)/.test(t) });
  }
  const covers = [];
  [X.g, X.gp, X.gf].forEach(g => g.querySelectorAll('[data-cover]').forEach(el => { if (vis(el)) { let r = el.getBoundingClientRect(); const im = el.querySelector('img.bl, img.sh'); if (im) { const q = im.getBoundingClientRect(); r = { left: Math.min(r.left, q.left), top: Math.min(r.top, q.top), right: Math.max(r.right, q.right), bottom: Math.max(r.bottom, q.bottom), width: 0, height: 0 }; r.width = r.right - r.left; r.height = r.bottom - r.top; } if (r.width > 4) covers.push({ el, r }); } }));   // blurred / shadowed variants are drawn scaled beyond their element box: use the img rect
  const cam = D.camNow, vis0 = 0, c0 = sp.shots[0], rest = cam && Math.abs(cam.x - c0.x) < .5 && Math.abs(cam.y - c0.y) < .5 && Math.abs(cam.w - c0.w) < .5 && Math.abs((cam.r || 0) - (c0.r || 0)) < .05;
  const hit = (p, q, sx, sy) => { const px = p.width * sx, py = p.height * sy, qx = q.width * sx, qy = q.height * sy; return !(p.left + px > q.right - qx || q.left + qx > p.right - px || p.top + py > q.bottom - qy || q.top + qy > p.bottom - py); };
  const out = [];
  texts.forEach((T, k) => {
    if (!T.el.closest('svg')) covers.forEach(K => { if (!T.key && !/vx-plate|vx-opt|vx-ask|vx-card/.test(T.el.className + ' ' + (T.el.closest('.vx-plate,.vx-opt,.vx-ask,.vx-card') || {}).className)) return; if (K.el.contains(T.el) || T.el.contains(K.el)) return; if (!T.key && hit(T.r, K.r, .06, .12)) out.push({ kind: 'cover', text: T.t.slice(0, 40), other: (K.el.className || K.el.tagName).toString().slice(0, 30) }); });
    if (!T.key) return;
    if ((rest || isFinal) && (T.r.left < MARGIN || T.r.top < MARGIN || T.r.right > 1920 - MARGIN || T.r.bottom > 1080 - MARGIN)) out.push({ kind: 'frame', text: T.t.slice(0, 40) });
    { const card = T.el.closest('.vx-card, .vx-tile'); if (card) { const cr = card.getBoundingClientRect(); if (T.r.left < cr.left - 12 || T.r.right > cr.right + 12) out.push({ kind: 'clipped', text: T.t.slice(0, 40), other: 'outside own card' }); }
      if (T.el.scrollWidth > T.el.clientWidth + 2 && T.el.clientWidth > 0 && getComputedStyle(T.el).overflow !== 'visible') out.push({ kind: 'clipped', text: T.t.slice(0, 40), other: 'scrollWidth' }); }
    covers.forEach(K => { if (K.el.contains(T.el) || T.el.contains(K.el)) return; if (hit(T.r, K.r, .06, .12)) out.push({ kind: 'cover', text: T.t.slice(0, 40), other: (K.el.className || K.el.tagName).toString().slice(0, 30) }); });
    texts.forEach((U, m) => { if (m === k || U.el.contains(T.el) || T.el.contains(U.el)) return; if (hit(T.r, U.r, .08, .2)) out.push({ kind: 'text', text: T.t.slice(0, 40), other: U.t.slice(0, 40) }); });
  });
  const ells = [...X.g.querySelectorAll('path.vx-ell')].filter(vis).map(e => e.getBoundingClientRect());
  [...X.g.querySelectorAll('.vx-stamp')].filter(vis).forEach(st => { const r = st.getBoundingClientRect(); ells.forEach(e => { if (!(r.left > e.right || r.right < e.left || r.top > e.bottom || r.bottom < e.top)) out.push({ kind: 'stamp-ellipse', text: st.textContent.slice(0, 20) }); }); });
  // ---- phase 4 rules
  const ink = r => { const h = r.height; return { left: r.left, right: r.right, top: r.top + .15 * h, bottom: r.bottom - .2 * h }; };
  const allInk = texts.map(T => ink(T.r));
  const inRect = (x, y, q, pad) => x >= q.left - pad && x <= q.right + pad && y >= q.top - pad && y <= q.bottom + pad;
  const drawn = p => { const d = parseFloat(p.style.strokeDashoffset); return isNaN(d) ? 1 : Math.max(0, Math.min(1, 1 - d)); };
  const samplePath = (p, frac) => { const m = p.getScreenCTM(), L = p.getTotalLength(), pts = [], n = 160; for (let k = 0; k <= n; k++) { if (k / n > frac) break; const q = p.getPointAtLength(L * k / n); pts.push([m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]); } return { pts, sc: Math.hypot(m.a, m.b) }; };
  [...X.g.querySelectorAll('path.vx-ell')].filter(vis).forEach(pth => {
    const fr = drawn(pth); if (fr <= 0) return; const sm = samplePath(pth, fr), hw = 3.5 * sm.sc, seen = new Set();
    sm.pts.forEach(pt => texts.forEach((T, k) => { if (!seen.has(k) && inRect(pt[0], pt[1], allInk[k], hw)) { seen.add(k); out.push({ kind: "ell-text", text: T.t.slice(0, 40), other: Math.round(pt[0]) + "," + Math.round(pt[1]) + " in " + JSON.stringify(allInk[k], (kk, v) => typeof v === "number" ? Math.round(v) : v) }); } }));
  });
  // margin lines
  [...X.g.querySelectorAll('.vx-card')].filter(vis).forEach(card => {
    if (card.classList.contains('blank') || card.classList.contains('black')) return;
    const cs = getComputedStyle(card, '::before'); if (cs.display === 'none' || cs.content === 'none') return;
    const ml = parseFloat(cs.left), top = parseFloat(cs.top) || 0, hgt = card.offsetHeight - top - (parseFloat(cs.bottom) || 0), wd = parseFloat(cs.width) || 3;
    const probe = (x, y) => { const e = document.createElement('i'); e.style.cssText = 'position:absolute;width:0;height:0;left:' + x + 'px;top:' + y + 'px'; card.appendChild(e); const r = e.getBoundingClientRect(); e.remove(); return [r.left, r.top]; };
    const o = probe(0, 0), ex = probe(1, 0), ey = probe(0, 1), ux = [ex[0] - o[0], ex[1] - o[1]], uy = [ey[0] - o[0], ey[1] - o[1]], sc = Math.hypot(ux[0], ux[1]) || 1;
    // card-space coords of a screen point: solve o + a*ux + b*uy
    const det = ux[0] * uy[1] - ux[1] * uy[0], toCard = (x, y) => { const dx = x - o[0], dy = y - o[1]; return [(dx * uy[1] - dy * uy[0]) / det, (dy * ux[0] - dx * ux[1]) / det]; };
    texts.forEach((T, k) => {
      if (T.el.closest('.vx-card') !== card) return; const q = allInk[k];
      const cs4 = [toCard(q.left, q.top), toCard(q.right, q.top), toCard(q.left, q.bottom), toCard(q.right, q.bottom)], x0 = Math.min(...cs4.map(c => c[0])), x1 = Math.max(...cs4.map(c => c[0])), y0 = Math.min(...cs4.map(c => c[1])), y1 = Math.max(...cs4.map(c => c[1]));
      if (y1 < top || y0 > top + hgt) return;                      // beside the line's vertical extent
      const gap = x0 >= ml + wd ? x0 - (ml + wd) : x1 <= ml ? ml - x1 : 0;     // 0 = the line crosses the text box
      if (x1 > ml && x0 < ml + wd + 30 && gap < 30) out.push({ kind: 'margin', text: T.t.slice(0, 40), other: 'gap ' + Math.round(gap) + 'px (line at ' + Math.round(ml) + ')' });
    });
  });
  // thread
  [...document.querySelectorAll('path.vx-thread')].filter(vis).forEach(pth => {
    const svg = pth.ownerSVGElement;
    if (X.g.contains(svg) ? !!svg.style.zIndex : !(svg.compareDocumentPosition(X.g) & Node.DOCUMENT_POSITION_FOLLOWING && !svg.style.zIndex)) out.push({ kind: 'thread', text: 'string drawn above the cards' });
    const fr = drawn(pth); if (fr <= 0) return; const sm = samplePath(pth, fr), cards = [...X.g.querySelectorAll('.vx-card, .vx-plate, [data-cover]')].filter(vis).map(e => e.getBoundingClientRect()), seen = new Set();
    sm.pts.forEach(pt => { if (cards.some(c => inRect(pt[0], pt[1], c, 0))) return; texts.forEach((T, k) => { if (!seen.has(k) && inRect(pt[0], pt[1], allInk[k], 3 * sm.sc)) { seen.add(k); out.push({ kind: 'thread', text: T.t.slice(0, 40), other: 'crosses text' }); } }); });
  });
  [...X.g.querySelectorAll('.vx-plate, .vx-typed')].filter(vis).forEach(e => { const card = e.closest('.vx-card'); if (!card) return; const r = e.getBoundingClientRect(), cr = card.getBoundingClientRect(); if (r.right > cr.right + 6 || r.left < cr.left - 6) out.push({ kind: 'plate', text: e.textContent.trim().slice(0, 40), other: 'outside own card' }); });
  // typed / plates reach their full text; clipping
  if (isFinal) {
    [...X.g.querySelectorAll('[data-full]')].forEach(e => { if (X.cells && !vis(e)) return; const a = e.textContent.replace(/\s+/g, ' ').trim(), b = e.getAttribute('data-full').replace(/\s+/g, ' ').trim(); if (a !== b) out.push({ kind: 'typed', text: a.slice(0, 30), other: 'expected ' + b.slice(0, 40) }); });
    [...X.g.querySelectorAll('[style*="clip-path"]')].filter(e => e.closest('svg') === null && e.textContent.trim() && !/polygon/.test(e.style.clipPath)).forEach(e => { const m = e.style.clipPath.match(/inset\(\s*(-?[\d.]+)%\s+(-?[\d.]+)%/); if (m && +m[2] > .5 && vis(e)) out.push({ kind: 'clipped', text: e.textContent.slice(0, 30), other: 'clip-path ' + e.style.clipPath }); });
  }
  [...X.g.querySelectorAll('*')].forEach(e => { if (e.closest('svg') || !e.textContent.trim()) return; const o = getComputedStyle(e); if (o.overflow !== 'visible' && o.display !== 'none' && vis(e) && (e.scrollHeight > e.clientHeight + 2 || (e.scrollWidth > e.clientWidth + 2 && !/addr/.test(e.className)))) out.push({ kind: 'clipped', text: e.textContent.trim().slice(0, 40), other: 'overflow ' + e.scrollWidth + 'x' + e.scrollHeight + ' > ' + e.clientWidth + 'x' + e.clientHeight }); });
  return { out, rest };
}

const slidesInfo = await (async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); await p.goto(url); await p.evaluate(() => MX.ready); const r = await p.evaluate(() => MX.deck.slides.map(s => ({ n: s.n, S: s.S, total: s.total, E: s.E, D: s.D }))); await b.close(); return r; })();
const todo = slidesInfo.map((s, i) => i).filter(i => !only || only.includes(slidesInfo[i].n));
const viol = new Map(); let samples = 0;
async function worker(list) {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.evaluate(() => MX.ready);
  for (const i of list) {
    const s = slidesInfo[i], times = []; for (let t = s.S + s.E + 150; t < s.S + s.total - 5; t += STEP) times.push(t); times.push(s.S + s.total - 5);
    for (const [mi, ms] of times.entries()) {
      const r = await p.evaluate(([ms, i, f, fin]) => { MX.seek(ms); return new Promise(res => requestAnimationFrame(() => res(eval('(' + f + ')')(i, fin)))); }, [ms, i, pageAudit.toString(), mi === times.length - 1]);
      samples++;
      r.out.forEach(v => { const k = [s.n, v.kind, v.text, v.other || ''].join('|'); if (!viol.has(k)) viol.set(k, { slide: s.n, ms: Math.round(ms - s.S), count: 0, ...v }); viol.get(k).count++; });
    }
  }
  await b.close(); return errs;
}
const lists = Array.from({ length: SH }, () => []); todo.forEach((i, k) => lists[k % SH].push(i));
const errs = (await Promise.all(lists.filter(l => l.length).map(worker))).flat();
const violations = [...viol.values()].sort((x, y) => x.slide - y.slide);
console.log(JSON.stringify({ deck: file, slides: todo.length, samples, consoleErrors: errs.slice(0, 5), violationCount: violations.length, violations }, null, 1));
process.exit(violations.length || errs.length ? 1 : 0);
