/* Checks the Canva-style Soft CLIL deck (softclil/canva/index.html) with Playwright.
   usage: NODE_PATH=/opt/node-tools/node_modules node softclil/canva/tools/check_canva.mjs
   1 every scenario line appears exactly once on its slide, clicks per slide == lines.length, one new line per click
   2 min rendered font size (48px; refs 32px; cover ministry/university 36px; titles 64px)
   3 no text/panel box overlaps another text box or an image box; everything inside 1920x1080
   4 only Lora / Inter
   5 no console errors / failed requests
   6 image use per file (scene <= 3 slides, prop <= 2 slides; = the scenario's scene/props; lazy loading) */
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';
const require = createRequire((process.env.NODE_PATH || '/opt/node-tools/node_modules') + '/');
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const URL0 = 'file://' + path.resolve(here, '..', 'index.html') + '?capture=1';
const SC = (() => { const w = {}; new Function('window', require('fs').readFileSync(path.resolve(here, '..', '..', 'scenario.js'), 'utf8'))(w); return w.CLIL_SC; })();
const V = []; const bad = (n, kind, msg) => V.push({ slide: n, kind, msg });
const norm = s => s.replace(/\s+/g, ' ').trim();
const plain = s => norm(s.replace(/\*\*/g, ''));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const consoleErr = [];
page.on('console', m => { if (m.type() === 'error') consoleErr.push(m.text()); });
page.on('pageerror', e => consoleErr.push('pageerror: ' + e.message));
page.on('requestfailed', r => consoleErr.push('requestfailed: ' + r.url()));
page.on('response', r => { if (r.status() >= 400) consoleErr.push('http ' + r.status() + ': ' + r.url()); });
await page.goto(URL0); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);

/* ---- 1a: click walk through the whole deck with the keyboard */
await page.evaluate(() => window.CANVA_DECK.go(1, 0));
const clicks = {};
for (let n = 1; n <= 28; n++) {
  const L = SC[n].lines.length; let c = 0, prev = await page.evaluate(n => document.querySelectorAll('.slide[data-n="' + n + '"] [data-line].in').length, n);
  for (;;) {
    await page.keyboard.press('ArrowRight');
    const st = await page.evaluate(() => { const s = window.CANVA_DECK.state(); return { s, k: document.querySelectorAll('.slide[data-n="' + s.n + '"] [data-line].in').length }; });
    if (st.s.n !== n) break;
    if (n === 28 && c >= L) break;
    c++;
    if (st.k !== prev + 1) bad(n, 'click', 'click ' + c + ' shows ' + (st.k - prev) + ' new lines (expected 1)');
    prev = st.k;
    if (c > L + 2) break;
  }
  clicks[n] = c;
  if (c !== L) bad(n, 'click', 'clicks ' + c + ' != lines ' + L);
  if (n === 28) break;
}
/* back undoes one line */
await page.evaluate(() => window.CANVA_DECK.go(14, 3));
await page.keyboard.press('ArrowLeft');
const bk = await page.evaluate(() => window.CANVA_DECK.state());
if (bk.n !== 14 || bk.step !== 2) bad(14, 'back', 'back did not undo one line: ' + JSON.stringify(bk));

/* ---- per slide final state */
const imgUse = {}; const summary = [];
for (let n = 1; n <= 28; n++) {
  const sc = SC[n];
  await page.evaluate(n => window.CANVA_DECK.go(n), n);
  await page.waitForTimeout(40);
  const R = await page.evaluate(({ n }) => {
    const S = document.querySelector('.slide[data-n="' + n + '"]');
    const txt = el => { const c = el.cloneNode(true); c.querySelectorAll('.chips').forEach(ch => { ch.textContent = Array.from(ch.children).map(x => x.textContent).join(ch.getAttribute('data-join') || ' '); }); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const rect = el => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
    const erect = el => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
    const minFont = el => { let m = 1e9; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) { if (!t.textContent.trim()) continue; m = Math.min(m, parseFloat(getComputedStyle(t.parentElement).fontSize)); } return m; };
    const fams = new Set(); const w = document.createTreeWalker(S, NodeFilter.SHOW_TEXT); let t;
    while ((t = w.nextNode())) { if (!t.textContent.trim()) continue; fams.add(getComputedStyle(t.parentElement).fontFamily.split(',')[0].replace(/['"]/g, '').trim()); }
    ['::before', '::after'].forEach(ps => S.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e, ps); if (cs.content && cs.content !== 'none' && cs.content !== 'normal' && cs.content !== '""' && cs.content !== "''") fams.add(cs.fontFamily.split(',')[0].replace(/['"]/g, '').trim()); }));
    const lines = Array.from(S.querySelectorAll('.ln, .ttl')).map(e => ({ cls: e.className, line: e.getAttribute('data-line'), auto: e.hasAttribute('data-auto'), text: txt(e), font: minFont(e), tag: e.tagName }));
    const blocks = [];
    S.querySelectorAll('.ttl .t').forEach(e => blocks.push({ k: 'title', r: rect(e), el: e }));
    S.querySelectorAll('.ln').forEach(e => blocks.push({ k: 'text', r: rect(e), er: erect(e), el: e, txt: txt(e).slice(0, 40) }));
    S.querySelectorAll('.pn, .banner, .pillrow .pill').forEach(e => blocks.push({ k: 'panel', r: erect(e), el: e, txt: (e.className + ' ' + txt(e)).slice(0, 40) }));
    const imgs = [];
    S.querySelectorAll('.ph, .prop').forEach(e => imgs.push({ k: e.classList.contains('ph') ? 'photo' : 'prop', r: erect(e), src: (e.querySelector('img').getAttribute('data-src') || '') }));
    const out = { lines, fams: Array.from(fams), imgs: imgs.map(i => ({ k: i.k, r: i.r, src: i.src })), text: txt(S), over: [], outside: [] };
    const inter = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;
    for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i], b = blocks[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (a.k === 'panel' && b.k === 'panel') continue;                       // panels may touch their own text only; panel/panel layout is by construction
      if (inter(a.r, b.r)) out.over.push((a.k + ':' + (a.txt || a.el.className)) + ' x ' + (b.k + ':' + (b.txt || b.el.className)));
    }
    blocks.forEach(a => imgs.forEach(b => { if (inter(a.r, b.r)) out.over.push(a.k + ':' + (a.txt || a.el.className) + ' x ' + b.k + ':' + b.src); }));
    blocks.forEach(a => { const r = a.r; if (r.x < -0.5 || r.y < -0.5 || r.x + r.w > 1920.5 || r.y + r.h > 1080.5) out.outside.push(a.k + ':' + (a.txt || a.el.className)); });
    imgs.forEach(b => { const r = b.r; if (r.x < -0.5 || r.y < -0.5 || r.x + r.w > 1920.5 || r.y + r.h > 1080.5) out.outside.push(b.k + ':' + b.src); });
    return out;
  }, { n });

  /* 1b text presence */
  const expect = [];
  sc.lines.forEach((l, i) => expect.push({ t: plain(l), line: String(i), kind: 'line' }));
  const autoSkip = a => sc.type !== 'cover' && sc.type !== 'refs' && norm(a).toLowerCase() === norm(sc.title).toLowerCase();
  const autos = sc.type === 'refs' ? sc.auto.slice(1) : sc.auto.filter(a => !autoSkip(a));
  autos.forEach(a => expect.push({ t: norm(a), kind: 'auto' }));
  expect.forEach(e => {
    const els = R.lines.filter(l => l.text === e.t);
    const occ = R.text.split(e.t).length - 1;
    if (els.length !== 1 || occ !== 1) bad(n, 'text', 'line "' + e.t.slice(0, 50) + '" elements=' + els.length + ' occurrences=' + occ);
    if (e.kind === 'line' && els[0] && els[0].line !== e.line) bad(n, 'text', 'line index mismatch for "' + e.t.slice(0, 40) + '"');
  });
  if (sc.type !== 'cover' && !R.lines.some(l => l.tag === 'H1' && l.text === norm(sc.title))) bad(n, 'title', 'title "' + sc.title + '" missing');
  /* 2 font size */
  R.lines.forEach(l => {
    let min = 48;
    if (l.tag === 'H1') min = 64;
    else if (n === 27 && l.auto) min = 32;
    else if (n === 1 && /cv-top|^ln u?$|^ln $/.test(l.cls) === false && false) min = 36;
    if (sc.type === 'cover' && n === 1 && (l.text === norm(sc.auto[0]) || l.text === norm(sc.auto[1]))) min = 36;
    if (/\bxt\b/.test(l.cls)) min = 36;
    if (l.font < min - 0.01) bad(n, 'font', l.font + 'px < ' + min + ' : "' + l.text.slice(0, 40) + '"');
  });
  /* 3 overlap, bounds */
  R.over.forEach(o => bad(n, 'overlap', o));
  R.outside.forEach(o => bad(n, 'outside', o));
  /* 4 fonts */
  R.fams.forEach(f => { if (f !== 'Lora' && f !== 'Inter') bad(n, 'font-family', f); });
  /* 6 image use */
  const files = new Set(R.imgs.map(i => i.src.replace(/^.*\//, '')));
  files.forEach(f => (imgUse[f] = imgUse[f] || new Set()).add(n));
  const want = new Set([sc.scene + '.webp', ...sc.props.map(p => p + '.webp')]);
  if (files.size !== want.size || [...files].some(f => !want.has(f))) bad(n, 'images', 'slide images ' + [...files] + ' != scenario ' + [...want]);
  summary.push({ n, clicks: clicks[n], lines: sc.lines.length, minFont: Math.min(...R.lines.map(l => l.font)), imgs: R.imgs.length });
}
const use = {};
Object.entries(imgUse).forEach(([f, s]) => { use[f] = s.size; const scene = f.startsWith('sc-'); if (s.size > (scene ? 3 : 2)) bad(0, 'images', f + ' used on ' + s.size + ' slides'); });

/* ---- lazy loading: a fresh load on #10 may only fetch slides 9..11 */
const p2 = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await p2.goto(URL0.replace('?capture=1', '?capture=1#10')); await p2.waitForTimeout(400);
const lazy = await p2.evaluate(() => Array.from(document.querySelectorAll('img[src]')).map(i => +i.closest('.slide').getAttribute('data-n')));
const lazySlides = [...new Set(lazy)].sort((a, b) => a - b);
if (lazySlides.some(s => s < 9 || s > 11)) bad(10, 'lazy', 'images loaded for slides ' + lazySlides);
const hashOk = await p2.evaluate(() => window.CANVA_DECK.state().n === 10 && location.hash === '#10');
if (!hashOk) bad(10, 'hash', 'hash restore failed');
await p2.close();
if (consoleErr.length) consoleErr.forEach(e => bad(0, 'console', e));
await browser.close();
console.log(JSON.stringify({ violations: V.length, details: V, imageUse: use, lazyLoadedSlides: lazySlides, slides: summary }, null, 1));
process.exit(V.length ? 1 : 0);
