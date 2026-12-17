// Проверка плавности переходов (НЕ capture-режим): разрывы кадров, яркость кадров во время перехода,
// ошибки консоли, рост памяти GPU, отложенная навигация; плюс постоянство размера панели условия при письме.
// node tools/transitions.mjs [--file dist/kvadrat.html] [--out <dir>]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright')); }
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const file = path.resolve(arg('--file', path.join(root, 'dist/kvadrat.html')));
const gapsOnly = argv.includes('--gapsonly');
const out = path.resolve(arg('--out', '/tmp/claude-0/-home-user-Presentation-n1/d859c24b-4c97-534a-9cf7-1786b873c5e5/scratchpad/kv/trans'));
fs.mkdirSync(out, { recursive: true });
const url = pathToFileURL(file).href;
const browser = await chromium.launch();
const errs = [];
const report = { transitions: [], jumps: [], queue: null, panel: [], errors: errs, memory: [] };

// ── 1. переходы в обычном (не capture) режиме ──
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 300)));
const FROM = +arg('--from', 1), TO = +arg("--to", 19);
await page.goto(url + '#' + FROM);
await page.waitForFunction(() => window.__deck && window.__deck.S, null, { timeout: 90000 });
await page.waitForTimeout(1500);
await page.evaluate(() => {
  window.__gaps = []; let last = performance.now();
  (function loop() { const t = performance.now(); window.__gaps.push([t, t - last]); last = t; requestAnimationFrame(loop); })();
});
const lumPage = await browser.newPage();
async function lum(buf) {
  return lumPage.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 36);
    const d = g.getImageData(0, 0, 64, 36).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    return s / (d.length / 4);
  }, buf.toString('base64'));
}
const mem = () => page.evaluate(() => { const i = window.__deck.world.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs ? i.programs.length : 0 }; });
const settle = async () => { await page.waitForFunction(() => !window.__deck.tr && !window.__deck.pend, null, { timeout: 60000 }); };

async function doTransition(label, trigger) {
  await settle();
  const before = await page.evaluate(() => { const d = window.__deck; return d.n; });
  const preLum = gapsOnly ? 0 : await lum(await page.screenshot({ type: 'jpeg', quality: 60 }));
  const t0 = await page.evaluate(() => performance.now());
  await trigger();
  const lums = [];
  const shotAt = [100, 250, 400];
  for (const ms of (gapsOnly ? [] : shotAt)) {
    const now = await page.evaluate(() => performance.now());
    const wait = t0 + ms - now; if (wait > 0) await page.waitForTimeout(wait);
    const ts = await page.evaluate(() => performance.now());
    lums.push({ at: Math.round(ts - t0), lum: Math.round(await lum(await page.screenshot({ type: 'jpeg', quality: 60 }))) });
  }
  await settle();
  await page.waitForTimeout(700);
  const t1 = await page.evaluate(() => performance.now());
  const after = await page.evaluate(() => window.__deck.n);
  const postLum = gapsOnly ? 0 : await lum(await page.screenshot({ type: 'jpeg', quality: 60 }));
  const gaps = await page.evaluate(([a, b]) => window.__gaps.filter((g) => g[0] >= a && g[0] <= b).map((g) => g[1]), [t0 - 50, t1]);
  const rec = { label, from: before, to: after, preLum: Math.round(preLum), postLum: Math.round(postLum), lums, minLum: lums.length ? Math.min(...lums.map((x) => x.lum)) : null, maxGapMs: Math.round(Math.max(...gaps)), meanGapMs: Math.round(gaps.reduce((s, x) => s + x, 0) / gaps.length), totalMs: Math.round(t1 - t0 - 700) };
  return rec;
}
const press = (k) => page.keyboard.press(k);
async function toLastStep() { for (let i = 0; i < 3; i++) { await press('ArrowRight'); await page.waitForTimeout(350); } }

report.memory.push({ at: 'start', ...(await mem()) });
for (let n = FROM; n <= TO; n++) {
  await settle();
  const cur = await page.evaluate(() => window.__deck.n);
  if (cur !== n) throw new Error('ожидался слайд ' + n + ', сейчас ' + cur);
  // дать прогреть следующий слайд в простое (как у живого докладчика после чтения условия)
  const presses = await page.evaluate(() => { const d = window.__deck; return d.S.def.kind === 'problem' ? 3 : d.maxStep(d.S.def); });
  for (let i = 0; i < presses; i++) { await press('ArrowRight'); await page.waitForTimeout(300); }
  await page.waitForTimeout(1800);
  report.transitions.push(await doTransition(`${n}→${n + 1}`, () => press('ArrowRight')));
  if (n % 3 === 0) report.memory.push({ at: 'after ' + (n + 1), ...(await mem()) });
}
// прыжки через окно перехода
for (const target of [14, 3, 20]) {
  const trig = async () => { await press('g'); await page.keyboard.type(String(target)); await press('Enter'); };
  report.jumps.push(await doTransition(`jump→${target}`, trig));
  report.memory.push({ at: 'jump ' + target, ...(await mem()) });
}
// отложенная навигация: два → подряд во время перехода
{
  await settle(); const n0 = await page.evaluate(() => window.__deck.n);
  await page.evaluate(() => window.__deck.go(window.__deck.n === 1 ? 2 : 1, 0));
  await press('ArrowRight'); await press('ArrowRight');
  await page.waitForFunction(() => !window.__deck.tr && !window.__deck.pend, null, { timeout: 60000 });
  report.queue = { from: n0, final: await page.evaluate(() => window.__deck.n) };
}
const gcErr = await page.evaluate(() => window.__deck.errors.slice());
for (const e of gcErr) errs.push('deck: ' + e.slice(0, 300));
await page.close();

// ── 2. постоянство панели условия при письме (capture-режим) ──
const cap = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
cap.on('pageerror', (e) => errs.push('cap pageerror ' + e.message));
await cap.goto(url + '?capture=1');
await cap.waitForFunction(() => window.PERIM, null, { timeout: 90000 });
for (const n of [7, 9, 12, 14]) {
  const rec = { slide: n, heights: [] };
  await cap.evaluate((n) => { PERIM.go(n, 0); }, n);
  rec.start = await cap.evaluate(() => PERIM.state().panelRect.h);
  for (const [i, p] of [0.05, 0.3, 0.6, 1].entries()) {
    const h = await cap.evaluate((p) => { PERIM.seek(p); return PERIM.state().panelRect.h; }, p);
    rec.heights.push(Math.round(h * 10) / 10);
    if (n === 12 && i < 3) await cap.screenshot({ path: path.join(out, `panel_${n}_${i}.png`) });
  }
  rec.constant = new Set(rec.heights).size === 1;
  report.panel.push(rec);
}
await browser.close();

const bad = [];
for (const t of [...report.transitions, ...report.jumps]) if (t.minLum !== null && t.minLum < 0.45 * Math.min(t.preLum, t.postLum)) bad.push('тёмный кадр: ' + t.label + ' ' + JSON.stringify(t.lums));
for (const p of report.panel) if (!p.constant) bad.push('панель меняет размер: слайд ' + p.slide + ' ' + p.heights);
if (errs.length) bad.push('ошибки консоли: ' + errs.length);
if (!report.queue || report.queue.final === report.queue.from) bad.push('отложенная навигация не сработала');
report.violations = bad;
console.log(JSON.stringify(report, null, 1));
process.exit(bad.length ? 1 : 0);
