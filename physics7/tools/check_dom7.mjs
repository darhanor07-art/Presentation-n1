// Renders physics7/index.html in capture mode and dumps, per slide: role badge, the text of every scenario element ([data-sc=k]) at the
// final state, and for every click k whether it was hidden just before the click and fully visible just before the next one.
// usage: NODE_PATH=<playwright> node physics7/tools/check_dom7.mjs  -> JSON on stdout (consumed by check_content7.py)
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(process.env.NODE_PATH || '/opt/node-tools/node_modules', 'playwright'))); }
const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.resolve(here, '../index.html');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file://' + file + '?capture=1'); await p.evaluate(() => MX.ready);
const res = await p.evaluate(async () => {
  const raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  // text of an element: text nodes, <sub> as _xxx, svg only through its <title>; onlyVisible = skip text whose parent has visibility:hidden
  function txt(el, onlyVisible) {
    let out = '';
    (function walk(n) {
      if (n.nodeType === 3) { const pe = n.parentElement; if (onlyVisible && getComputedStyle(pe).visibility === 'hidden') return; out += n.nodeValue; return; }
      if (n.nodeType !== 1) return;
      if (n.tagName.toLowerCase() === 'svg') { const t = n.querySelector('title'); if (t && !(onlyVisible && getComputedStyle(n).visibility === 'hidden')) out += t.textContent; return; }
      if (n.tagName.toLowerCase() === 'sub' && !(onlyVisible && getComputedStyle(n).visibility === 'hidden')) out += '_';
      if (onlyVisible && getComputedStyle(n).visibility === 'hidden' && n.getAttribute('data-sc') == null) { /* children may override visibility: keep walking */ }
      for (const c of n.childNodes) walk(c);
    })(el);
    return out.replace(/\s+/g, ' ').trim();
  }
  const out = [];
  for (const s of MX.deck.slides) {
    const g = s.X.g, rec = { n: s.n, role: null, roleClass: null, roleColor: null, notes: s.notes || '', nb: s.capB.length - 1, ks: {}, fonts: [], timer: null };
    MX.seek(s.S + s.total - 5); await raf();
    const rb = g.querySelector('.p7-role'); if (rb) { rec.role = rb.textContent.trim(); rec.roleClass = rb.className; rec.roleColor = getComputedStyle(rb.querySelector('i')).backgroundColor; }
    const els = [...g.querySelectorAll('[data-sc]')];
    const ks = [...new Set(els.map(e => +e.getAttribute('data-sc')))].sort((a, c) => a - c);
    for (const k of ks) { const mine = els.filter(e => +e.getAttribute('data-sc') === k); rec.ks[k] = { final: mine.map(e => txt(e, false)).join(' ').replace(/\s+/g, ' ').trim(), visFinal: mine.map(e => txt(e, true)).join(' ').replace(/\s+/g, ' ').trim() }; }
    rec.fonts = [...new Set([...g.querySelectorAll('*')].filter(e => e.childNodes.length && [...e.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim())).map(e => getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim()))];
    rec.subs = g.querySelectorAll('sub').length;
    for (const k of ks) {
      const mine = () => [...g.querySelectorAll('[data-sc="' + k + '"]')];
      if (k >= 1 && k < s.capB.length) {
        MX.seek(s.S + s.capB[k] - 5); await raf(); rec.ks[k].before = mine().map(e => txt(e, true)).join('').length;
        const after = k + 1 < s.capB.length ? s.capB[k + 1] - 5 : s.total - 5; MX.seek(s.S + after); await raf();
        rec.ks[k].afterText = mine().map(e => txt(e, true)).join(' ').replace(/\s+/g, ' ').trim();
      }
    }
    if (s.n === 22) { MX.seek(s.S + s.capB[1] + 100); await raf(); const tm = g.querySelector('.p7-tm'); rec.timer = tm ? tm.textContent.replace(/\s+/g, '') : null; }
    out.push(rec);
  }
  return out;
});
console.log(JSON.stringify({ slides: res, errors: errs })); await b.close();
