// printables.html (A4: жатық «Бағалау парағы» + тік «Күн жүйесі» постері) және printables.pdf (Playwright).
// node tools/make_printables.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright')); }
const b64 = (f) => fs.readFileSync(path.join(root, 'assets/fonts', f)).toString('base64');
const font = (w, f) => `@font-face{font-family:'Inter';font-weight:${w};src:url(data:font/woff2;base64,${b64(f)}) format('woff2')}`;

const STAGES = ['Жұптық жұмыс', 'Топтық жұмыс', 'Жеке жұмыс', 'Белсенділік'];
const PLANETS = [
  ['Меркурий', 'Өте ұнады, бәрін түсіндім!', '#9a948f', 20, 20], ['Венера', 'Ұнады, түсінікті', '#e3c78a', 30, 110],
  ['Жер', 'Жақсы, бірақ сұрағым бар', '#3f78b8', 40, 200], ['Марс', 'Қиындау болды', '#c0603a', 50, 290],
  ['Юпитер', 'Көмек керек', '#c9a27a', 61, 55], ['Сатурн', 'Ұнамады, түсінбедім', '#d9c38a', 72, 150],
];
const sizes = [2.2, 3.2, 3.4, 2.6, 6, 5];
const rows = Array.from({ length: 6 }, (_, i) => `<tr><td class="n">${i + 1}</td><td class="nm"></td>${STAGES.map(() => '<td class="cell"></td>').join('')}</tr>`).join('');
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

const html = `<!DOCTYPE html><html lang="kk"><head><meta charset="utf-8"><title>Басып шығаруға: бағалау парағы және «Күн жүйесі»</title>
<style>${font(500, 'inter-500.woff2')}${font(700, 'inter-700.woff2')}${font(800, 'inter-800.woff2')}
@page land{size:A4 landscape;margin:0}@page port{size:A4 portrait;margin:0}
*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Inter',sans-serif;color:#1d1530}
.page{position:relative;overflow:hidden;break-after:page}
.land{page:land;width:297mm;height:210mm;padding:10mm 12mm}.port{page:port;width:210mm;height:297mm;padding:0}
h1{font-size:8.5mm;font-weight:800;color:#4b2a8c}.sub{font-size:3.6mm;color:#6b5d86;margin-top:1mm}
.top{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:4mm}.grp{font-size:4.2mm;font-weight:700}.grp u{display:inline-block;width:70mm;border-bottom:.4mm solid #1d1530;margin-left:2mm}
table{width:100%;border-collapse:collapse;table-layout:fixed}th{background:#6B4FC9;color:#fff;font-size:3.8mm;padding:2.4mm 1mm;border:.35mm solid #4b2a8c}
td{border:.35mm solid #7b6cc0;height:22mm}td.n{width:9mm;text-align:center;font-weight:800;font-size:4.5mm;color:#6B4FC9}td.nm{width:62mm}td.cell{background:repeating-linear-gradient(135deg,#fff 0 3mm,#f6f2ff 3mm 6mm)}
.leg{display:flex;gap:8mm;margin-top:5mm;font-size:3.7mm;font-weight:700}.leg div{display:flex;align-items:center;gap:2.5mm}.leg i{width:7mm;height:7mm;border-radius:50%;display:inline-block;border:.4mm solid #2a1a3a}
.poster{background:linear-gradient(#f3eeff,#e6dcff);padding:11mm 12mm 0}.poster h1{text-align:center}.poster .sub{text-align:center;font-size:4mm}
.poster svg{display:block;margin:0 -12mm}
.lgs{display:grid;gap:2.6mm;margin-top:1mm}.lg{display:grid;grid-template-columns:8mm 26mm 1fr 52mm;align-items:center;gap:3mm;font-size:3.9mm}.lg i{width:7mm;height:7mm;border-radius:50%;border:.4mm solid #2a1a3a}.lg b{font-weight:800}.lg em{height:11mm;border:.5mm dashed #8c7bd0;border-radius:3mm;background:#fff8}
</style></head><body>
<section class="page land"><div class="top"><div><h1>Бағалау парағы</h1><div class="sub">Алгебра, 8-сынып · Квадрат теңдеулерге келтірілетін теңдеулер · әр кезеңнен кейін стикер жапсырамыз</div></div><div class="grp">Топ: <u></u></div></div>
<table><tr><th style="width:9mm">№</th><th>Аты-жөні</th>${STAGES.map((s) => `<th>${s}</th>`).join('')}</tr>${rows}</table>
<div class="leg"><div><i style="background:#8BE56A"></i>Жасыл — «Өзім шештім»</div><div><i style="background:#FFD166"></i>Сары — «Аздап көмек керек болды»</div><div><i style="background:#FF6B6B"></i>Қызыл — «Әлі түсінбедім»</div></div></section>
<section class="page port poster"><h1>Күн жүйесі</h1><div class="sub">Стикеріңе атыңды жазып, өз планетаңа жапсыр</div>${svg}<div class="lgs">${legend}</div></section>
</body></html>`;
fs.writeFileSync(path.join(root, 'printables.html'), html);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(path.join(root, 'printables.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: path.join(root, 'printables.pdf'), preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log('written printables.html, printables.pdf');
