// Image-use check of softclil: the generated pieces of assets/img are the ONLY pictures of the deck.
//  - spec level: every string of a slide spec (window.CLIL_DECK.specs, walked recursively) that equals an image name (with or without .webp) is a use;
//    per slide the set of uses must equal Scene + Props of SCENARIO.md; each sc-* print on <= 3 slides, every other piece on <= 2; desk on no slide; every piece used >= 1.
//  - DOM level: the <img> elements of every slide (src / data-s) resolve inside softclil/assets/img and name exactly the slide's pieces,
//    .vx-under paints softclil's desk.webp, and no request leaves softclil/ except ../marvix and ../sequences/lib.
// usage: NODE_PATH=<playwright> node softclil/tools/check_images.mjs   (exit 1 on any violation)
import path from 'path'; import fs from 'fs';
import { createRequire } from 'module';
import { fileURLToPath, pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(process.env.NODE_PATH || '/opt/node-tools/node_modules', 'playwright'))); }
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..'), repo = path.resolve(root, '..');
const IMGDIR = path.join(root, 'assets', 'img');
const names = fs.readdirSync(IMGDIR).filter(f => f.endsWith('.webp')).map(f => f.replace(/\.webp$/, ''));
const md = fs.readFileSync(path.join(root, 'SCENARIO.md'), 'utf8'), want = {};
for (const blk of md.split(/^### /m).slice(1)) {
  const m = /^(\d+) · /.exec(blk); if (!m) continue;
  const sc = /^Scene:\s*(.+)$/m.exec(blk), pr = /^Props:\s*(.+)$/m.exec(blk);
  want[+m[1]] = new Set([sc[1].trim(), ...pr[1].split(',').map(s => s.trim()).filter(Boolean)]);
}
const bad = []; let checks = 0;
const chk = (c, ...a) => { checks++; if (!c) bad.push(a.join(' ')); };
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const reqs = []; p.on('request', r => reqs.push(r.url())); const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto(pathToFileURL(path.join(root, 'index.html')).href + '?capture=1'); await p.evaluate(() => MX.ready);
const dom = await p.evaluate(async () => {
  const raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const out = { specs: window.CLIL_DECK.specs, slides: [], under: null };
  for (const s of MX.deck.slides) {
    MX.seek(s.S + s.total - 5); await raf();
    const imgs = []; for (const g of [s.X.g, s.X.gu, s.X.gp, s.X.gf]) g.querySelectorAll('img').forEach(i => imgs.push(i.getAttribute('data-s') || i.getAttribute('src') || ''));
    out.slides.push({ n: s.n, imgs, resolved: [...document.querySelectorAll('img')].length });
    if (!out.under) out.under = getComputedStyle(document.querySelector('.vx-under')).backgroundImage;
  }
  out.allImgs = [...document.querySelectorAll('img')].map(i => i.src || i.getAttribute('data-s') || '');
  return out;
});
await b.close();
// ---- spec level
const uses = {}, perSlide = {};
function walk(o, set) { if (typeof o === 'string') { const nm = o.replace(/\.webp$/, ''); if (names.includes(nm)) set.add(nm); } else if (Array.isArray(o)) o.forEach(x => walk(x, set)); else if (o && typeof o === 'object') for (const k in o) walk(o[k], set); }
for (const sp of dom.specs) { const set = new Set(); walk(sp, set); perSlide[sp.n] = set; set.forEach(nm => (uses[nm] = uses[nm] || []).push(sp.n)); }
chk(dom.specs.length === 28, 'slide count', dom.specs.length);
for (const n in want) {
  const a = [...perSlide[n]].sort().join(','), w = [...want[n]].sort().join(',');
  chk(a === w, `slide ${n}: images [${a}] != scenario [${w}]`);
}
for (const nm of names) {
  const u = uses[nm] || [];
  if (nm === 'desk') { chk(u.length === 0, 'desk is used by a slide', u); continue; }
  chk(u.length >= 1, nm, 'is not used');
  chk(u.length <= (nm.startsWith('sc-') ? 3 : 2), nm, 'used on', u.length, 'slides', u);
}
// ---- DOM level
const inImg = u => { if (!u) return false; const f = u.startsWith('file://') ? decodeURIComponent(new URL(u).pathname) : path.resolve(root, u); return f.startsWith(IMGDIR + path.sep); };
const base = u => path.basename(u).replace(/\.webp$/, '').replace(/-(sh|bl)$/, '');
for (const s of dom.slides) {
  s.imgs.forEach(u => chk(inImg(u), `slide ${s.n}: img outside softclil/assets/img:`, u));
  const set = new Set(s.imgs.map(base));
  chk([...set].sort().join(',') === [...want[s.n]].sort().join(','), `slide ${s.n}: DOM images [${[...set].sort()}] != scenario [${[...want[s.n]].sort()}]`);
}
dom.allImgs.filter(Boolean).forEach(u => chk(inImg(u), 'img outside softclil/assets/img:', u));
chk(/softclil\/assets\/img\/desk\.webp/.test(dom.under || ''), '.vx-under background is not softclil desk.webp:', dom.under);
const okReq = u => { if (/^(data|blob|about):/.test(u)) return true; if (!u.startsWith('file://')) return false; const f = decodeURIComponent(new URL(u).pathname); return [path.join(repo, 'softclil'), path.join(repo, 'marvix'), path.join(repo, 'sequences', 'lib')].some(d => f === d || f.startsWith(d + path.sep)); };
reqs.forEach(u => chk(okReq(u), 'request outside softclil / ../marvix / ../sequences/lib:', u));
const reqImgs = reqs.filter(u => /\.(webp|png|jpe?g|gif|svg)(\?|$)/.test(u));
reqImgs.forEach(u => chk(inImg(u), 'image request outside softclil/assets/img:', u));
errs.forEach(e => bad.push('page error ' + e));
if (bad.length) { console.log(JSON.stringify({ checks, violations: bad.length, bad }, null, 1)); process.exit(1); }
console.log(`images ${names.length - 1} pieces + desk, slides 28, checks ${checks}, requests ${reqs.length} (images ${reqImgs.length}), violations 0`);
