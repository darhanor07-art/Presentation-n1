// Overlap audit: nothing may cover numbers / "?" / answer letters (SPEC §3).
//   NODE_PATH=/opt/node-tools/node_modules node sequences/tools/audit_overlap.mjs <deck.html> [--step 250] [--shards 4] [--only 3,7]
// For every slide: final state (all clicks) and every --step ms after the entering move has finished (?capture=1 + MX.seek).
// Checks on text nodes of the main layer that contain a digit, "?" or an option letter:
//   (a) fully inside the frame with a margin >= 24 px (always in the FINAL state with the actually displayed camera; otherwise while at the rest frame),
//   (d) not clipped by its own card (horizontal bbox outside the card, or scrollWidth > clientWidth),
//   (b) no intersection with a visible [data-cover] element (props / front / photos / stickers / stamps) unless the text lies inside it,
//   (c) no intersection with another text node.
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
  [X.g, X.gp, X.gf].forEach(g => g.querySelectorAll('[data-cover]').forEach(el => { if (vis(el)) { const r = el.getBoundingClientRect(); if (r.width > 4) covers.push({ el, r }); } }));
  const cam = D.camNow, vis0 = 0, c0 = sp.shots[0], rest = cam && Math.abs(cam.x - c0.x) < .5 && Math.abs(cam.y - c0.y) < .5 && Math.abs(cam.w - c0.w) < .5 && Math.abs((cam.r || 0) - (c0.r || 0)) < .05;
  const hit = (p, q, sx, sy) => { const px = p.width * sx, py = p.height * sy, qx = q.width * sx, qy = q.height * sy; return !(p.left + px > q.right - qx || q.left + qx > p.right - px || p.top + py > q.bottom - qy || q.top + qy > p.bottom - py); };
  const out = [];
  texts.forEach((T, k) => {
    if (!T.key) return;
    if ((rest || isFinal) && (T.r.left < MARGIN || T.r.top < MARGIN || T.r.right > 1920 - MARGIN || T.r.bottom > 1080 - MARGIN)) out.push({ kind: 'frame', text: T.t.slice(0, 40) });
    { const card = T.el.closest('.vx-card, .vx-tile'); if (card) { const cr = card.getBoundingClientRect(); if (T.r.left < cr.left - 12 || T.r.right > cr.right + 12) out.push({ kind: 'clipped', text: T.t.slice(0, 40), other: 'outside own card' }); }
      if (T.el.scrollWidth > T.el.clientWidth + 2 && T.el.clientWidth > 0 && getComputedStyle(T.el).overflow !== 'visible') out.push({ kind: 'clipped', text: T.t.slice(0, 40), other: 'scrollWidth' }); }
    covers.forEach(K => { if (K.el.contains(T.el) || T.el.contains(K.el)) return; if (hit(T.r, K.r, .06, .12)) out.push({ kind: 'cover', text: T.t.slice(0, 40), other: (K.el.className || K.el.tagName).toString().slice(0, 30) }); });
    texts.forEach((U, m) => { if (m === k || U.el.contains(T.el) || T.el.contains(U.el)) return; if (hit(T.r, U.r, .08, .2)) out.push({ kind: 'text', text: T.t.slice(0, 40), other: U.t.slice(0, 40) }); });
  });
  const ells = [...X.g.querySelectorAll('path.vx-ell')].filter(vis).map(e => e.getBoundingClientRect());
  [...X.g.querySelectorAll('.vx-stamp')].filter(vis).forEach(st => { const r = st.getBoundingClientRect(); ells.forEach(e => { if (!(r.left > e.right || r.right < e.left || r.top > e.bottom || r.bottom < e.top)) out.push({ kind: 'stamp-ellipse', text: st.textContent.slice(0, 20) }); }); });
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
