// printables.html (3 бет, A4): 1) жатық «Сенің дискриминантың қандай?» 2) тік «Күн жүйесі» постері 3) тік «Іс карточкалары» 2×2; printables.pdf (Playwright).
// node tools/make_printables.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { dCardSVG } from '../src/bagalau/svg.js';
import { PROBLEMS } from '../src/data/problems.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright')); }
const b64 = (f) => fs.readFileSync(path.join(root, 'assets/fonts', f)).toString('base64');
const font = (w, f, fam = 'Inter') => `@font-face{font-family:'${fam}';font-weight:${w};src:url(data:font/woff2;base64,${b64(f)}) format('woff2')}`;

const PLANETS = [
  ['Меркурий', 'Өте ұнады, бәрін түсіндім!', '#9a948f', 20, 20], ['Венера', 'Ұнады, түсінікті', '#e3c78a', 30, 110],
  ['Жер', 'Жақсы, бірақ сұрағым бар', '#3f78b8', 40, 200], ['Марс', 'Қиындау болды', '#c0603a', 50, 290],
  ['Юпитер', 'Көмек керек', '#c9a27a', 61, 55], ['Сатурн', 'Ұнамады, түсінбедім', '#d9c38a', 72, 150],
];
const sizes = [2.2, 3.2, 3.4, 2.6, 6, 5];
const CX = 105, CY = 76;
const svg = (() => {
  let s = `<svg viewBox="0 0 210 156" width="210mm" height="156mm" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="sun"><stop offset="0" stop-color="#fff6c8"/><stop offset=".5" stop-color="#ffc233"/><stop offset="1" stop-color="#ff8a1e"/></radialGradient></defs>`;
  PLANETS.forEach(([, , , r]) => { s += `<circle cx="${CX}" cy="${CY}" r="${r}" fill="none" stroke="#8c7bd0" stroke-width=".4" stroke-dasharray="1.6 1.4"/>`; });
  s += `<circle cx="${CX}" cy="${CY}" r="11" fill="url(#sun)"/><text x="${CX}" y="${CY + 1.6}" text-anchor="middle" font-size="4.2" font-weight="800" fill="#7a3b00">Күн</text>`;
  PLANETS.forEach(([name, , col, r, ang], i) => {
    const a = ang * Math.PI / 180, x = CX + Math.cos(a) * r, y = CY + Math.sin(a) * r, pr = sizes[i];
    if (name === 'Сатурн') s += `<ellipse cx="${x}" cy="${y}" rx="${pr * 1.9}" ry="${pr * 0.55}" fill="none" stroke="#c9a85a" stroke-width="1.2" transform="rotate(-18 ${x} ${y})"/>`;
    s += `<circle cx="${x}" cy="${y}" r="${pr}" fill="${col}" stroke="#2a1a3a" stroke-width=".5"/>`;
    if (name === 'Юпитер') s += `<path d="M${x - pr} ${y - 1.2}H${x + pr}M${x - pr * 0.9} ${y + 1.6}H${x + pr * 0.9}" stroke="#a67b52" stroke-width=".9"/>`;
    const lx = x + (Math.cos(a) >= 0 ? pr + 1.6 : -pr - 1.6), anchor = Math.cos(a) >= 0 ? 'start' : 'end';
    s += `<text x="${lx}" y="${y + 1.4}" text-anchor="${anchor}" font-size="4" font-weight="700" fill="#2a1a3a">${name}</text>`;
  });
  return s + '</svg>';
})();
const legend = PLANETS.map(([n, m, c], i) => `<div class="lg"><i style="background:${c}"></i><b>${n}</b><span>«${m}»</span><em></em></div>`).join('');

// мысық аватарлары: src/cats/paint.js-ті esbuild-пен бумалап, беттің ішінде canvas-қа саламыз
const paintBundle = (await build({ stdin: { contents: "import { paintCat, CATS, CW, CH } from './src/cats/paint.js'; window.__cats = { paintCat, CATS, CW, CH };", resolveDir: root, sourcefile: 'p.js' }, bundle: true, format: 'iife', write: false, logLevel: 'warning' })).outputFiles[0].text;
const browser = await chromium.launch();
const pg0 = await browser.newPage();
await pg0.goto('about:blank');
await pg0.addScriptTag({ content: paintBundle });
const avatars = await pg0.evaluate(() => [0, 1, 2, 3].map((i) => {
  const { paintCat, CATS, CW, CH } = window.__cats;
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  paintCat(c.getContext('2d'), { cat: CATS[i], face: 'happy', shut: 0, side: 1, pose: { ax: [-0.74, 2.0], ay: [1.32, 1.3], tilt: 0.05, lean: 3, lg: 1, tail: 0, bob: 0, prop: 'lens', look: 0 } });
  return c.toDataURL('image/png');
}));
const CAT_NAMES = ['Батыр', 'Күшті', 'Сәнқой', 'Мерекелік'];
await pg0.close();
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const dcards = ['pos', 'zero', 'neg'].map((l) => `<div class="dc">${dCardSVG(l, { w: 600, h: 900 })}</div>`).join('');
const cases = PROBLEMS.map((p) => `<div class="ic"><div class="ih"><img src="${avatars[p.cat]}" alt=""><div><div class="ig">${CAT_NAMES[p.cat]} мысық тобы</div><div class="ik">ІС №${p.n}</div></div></div><div class="ie">${esc(p.dano[0])}</div><div class="il">${p.case.map((l) => `<div>${esc(l).replace(/ (=|⇒|<|−|\+) /g, '\u00a0$1\u00a0')}</div>`).join('')}</div><div class="if">Қатені тап → түсіндір → дұрыс шығар → плакатта қорға</div></div>`).join('');

const html = `<!DOCTYPE html><html lang="kk"><head><meta charset="utf-8"><title>Басып шығаруға: D-шкала, «Күн жүйесі», іс карточкалары</title>
<style>${font(500, 'inter-500.woff2')}${font(700, 'inter-700.woff2')}${font(800, 'inter-800.woff2')}${font(700, 'jbmono-700.woff2', 'JetBrains Mono')}${font(400, 'jbmono-400.woff2', 'JetBrains Mono')}
@page land{size:A4 landscape;margin:0}@page port{size:A4 portrait;margin:0}
*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Inter',sans-serif;color:#1d1530}
.page{position:relative;overflow:hidden;break-after:page}
.land{page:land;width:297mm;height:210mm;padding:9mm 12mm}.port{page:port;width:210mm;height:297mm;padding:0}
h1{font-size:9.5mm;font-weight:800;color:#4b2a8c}.sub{font-size:5mm;color:#6b5d86;margin-top:1.5mm;font-weight:700}
.dwrap{background:repeating-linear-gradient(0deg,#f4efff 0 .3mm,#fff 0 5mm),repeating-linear-gradient(90deg,#f4efff 0 .3mm,transparent 0 5mm)}
.dcs{display:flex;gap:6mm;justify-content:center;margin-top:5mm}.dc{width:88mm}.dc svg{display:block;width:88mm;height:auto}
.poster{background:linear-gradient(#f3eeff,#e6dcff);padding:11mm 12mm 0}.poster h1{text-align:center}.poster .sub{text-align:center;font-size:4mm}
.poster svg{display:block;margin:0 -12mm}
.lgs{display:grid;gap:2.6mm;margin-top:1mm}.lg{display:grid;grid-template-columns:8mm 26mm 1fr 52mm;align-items:center;gap:3mm;font-size:3.9mm}.lg i{width:7mm;height:7mm;border-radius:50%;border:.4mm solid #2a1a3a}.lg b{font-weight:800}.lg em{height:11mm;border:.5mm dashed #8c7bd0;border-radius:3mm;background:#fff8}
.cases{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;width:210mm;height:297mm}
.ic{border:.35mm dashed #8a8a9a;padding:5mm 6mm 4mm;display:flex;flex-direction:column;justify-content:space-between;background:#fff}
.ih{display:flex;align-items:center;gap:3mm}.ih img{height:30mm;width:auto;margin:-2mm 0}.ig{font-size:4.6mm;font-weight:800;color:#4b2a8c}.ik{font-size:10mm;font-weight:800;color:#c43d3d;line-height:1}
.ie{font:800 7.2mm/1.2 'Inter';color:#14304f;margin:3mm 0 2mm}.il{font-size:5.7mm;font-weight:700;line-height:1.4}.il div{margin:1.6mm 0}
.if{font-size:4.1mm;font-weight:800;color:#4b2a8c;border-top:.3mm solid #cfc6ea;padding-top:2mm;text-align:center}
</style></head><body>
<section class="page land dwrap"><h1>Сенің дискриминантың қандай?</h1><div class="sub">Өз деңгейіңе стикер жапсыр</div><div class="dcs">${dcards}</div></section>
<section class="page port poster"><h1>Күн жүйесі</h1><div class="sub">Стикеріңе атыңды жазып, өз планетаңа жапсыр</div>${svg}<div class="lgs">${legend}</div></section>
<section class="page port"><div class="cases">${cases}</div></section>
</body></html>`;
fs.writeFileSync(path.join(root, 'printables.html'), html);
const page = await browser.newPage();
await page.goto(pathToFileURL(path.join(root, 'printables.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: path.join(root, 'printables.pdf'), preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log('written printables.html, printables.pdf');
