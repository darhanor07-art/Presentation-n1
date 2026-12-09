// Renders softclil/index.html in capture mode and dumps, per slide: the text of every scenario element ([data-sc=k], k >= 1 = a click, k = 0 = auto)
// at the final state, whether each click's text was hidden just before the click and complete just before the next one, font families and
// font sizes of every text node inside scenario elements, and every computed CSS filter / backdrop-filter in the deck.
// usage: NODE_PATH=<playwright> node softclil/tools/check_dom.mjs  -> JSON on stdout (consumed by check_content.py)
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
  // text of an element: text nodes, svg only through its <title>; onlyVisible = skip text whose parent has visibility:hidden
  function txt(el, onlyVisible) {
    let out = '';
    (function walk(n) {
      if (n.nodeType === 3) { const pe = n.parentElement; if (onlyVisible && getComputedStyle(pe).visibility === 'hidden') return; out += n.nodeValue; return; }
      if (n.nodeType !== 1) return;
      if (n.tagName.toLowerCase() === 'svg') { const t = n.querySelector('title'); if (t && !(onlyVisible && getComputedStyle(n).visibility === 'hidden')) out += t.textContent; return; }
      for (const c of n.childNodes) walk(c);
    })(el);
    return out.replace(/\s+/g, ' ').trim();
  }
  function sizes(el) {   // computed font-size / family of every text node below el
    const sz = [], fam = new Set(), w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { if (!n.nodeValue.trim()) continue; const cs = getComputedStyle(n.parentElement); sz.push(parseFloat(cs.fontSize)); fam.add(cs.fontFamily.split(',')[0].replace(/["']/g, '').trim()); }
    return { min: sz.length ? Math.min(...sz) : 0, fam: [...fam] };
  }
  const out = [];
  for (const s of MX.deck.slides) {
    const g = s.X.g, rec = { n: s.n, notes: s.notes || '', nb: s.capB.length - 1, ks: {}, auto: [], fonts: [], filters: [] };
    MX.seek(s.S + s.total - 5); await raf();
    const els = [...g.querySelectorAll('[data-sc]')], fonts = new Set();
    for (const e of els) {
      const k = +e.getAttribute('data-sc'), sz = sizes(e); sz.fam.forEach(f => fonts.add(f));
      if (k === 0) rec.auto.push({ ai: +e.getAttribute('data-ai'), final: txt(e, false), visFinal: txt(e, true), min: sz.min });
      else { const r = rec.ks[k] || (rec.ks[k] = { final: [], visFinal: [], min: 1e9 }); r.final.push(txt(e, false)); r.visFinal.push(txt(e, true)); r.min = Math.min(r.min, sz.min); }
    }
    for (const k in rec.ks) { rec.ks[k].final = rec.ks[k].final.join(' '); rec.ks[k].visFinal = rec.ks[k].visFinal.join(' '); }
    // every other text of the slide (decorations, plates) must also use only the deck fonts
    for (const e of g.querySelectorAll('*')) if ([...e.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim())) fonts.add(getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim());
    rec.fonts = [...fonts];
    // auto lines complete at entry: just before the first click (or at the end when the slide has no click)
    MX.seek(s.S + (rec.nb >= 1 ? s.capB[1] : s.total) - 5); await raf();
    for (const a of rec.auto) { const e = els.find(x => +x.getAttribute('data-sc') === 0 && +x.getAttribute('data-ai') === a.ai); a.visEntry = txt(e, true); }
    for (let k = 1; k <= rec.nb; k++) {
      const mine = () => [...g.querySelectorAll('[data-sc="' + k + '"]')];
      MX.seek(s.S + s.capB[k] - 5); await raf(); rec.ks[k].before = mine().map(e => txt(e, true)).join('').length;
      const after = k + 1 <= rec.nb ? s.capB[k + 1] - 5 : s.total - 5; MX.seek(s.S + after); await raf();
      rec.ks[k].afterText = mine().map(e => txt(e, true)).join(' ').replace(/\s+/g, ' ').trim();
    }
    MX.seek(s.S + s.total - 5); await raf();
    for (const e of [g, s.X.gu, s.X.gp, s.X.gf]) for (const x of [e, ...e.querySelectorAll('*')]) { const cs = getComputedStyle(x); if ((cs.filter && cs.filter !== 'none') || (cs.backdropFilter && cs.backdropFilter !== 'none')) rec.filters.push(x.className + ':' + cs.filter + '/' + cs.backdropFilter); }
    out.push(rec);
  }
  const top = []; for (const x of document.querySelectorAll('#stage, #stage *')) { const cs = getComputedStyle(x); if ((cs.filter && cs.filter !== 'none') || (cs.backdropFilter && cs.backdropFilter !== 'none')) top.push((x.className || x.tagName) + ':' + cs.filter + '/' + cs.backdropFilter); }
  return { slides: out, filtersAll: top };
});
console.log(JSON.stringify({ slides: res.slides, filtersAll: res.filtersAll, errors: errs })); await b.close();
