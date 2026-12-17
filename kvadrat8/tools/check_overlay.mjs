// Деck ішіндегі бағалау тақтасы оверлейінің тесті (dist/kvadrat.html). node tools/check_overlay.mjs [--file ...] [--shots <dir>]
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
const shots = path.resolve(arg('--shots', '/tmp/claude-0/-home-user-Presentation-n1/d859c24b-4c97-534a-9cf7-1786b873c5e5/scratchpad/kv/shots2'));
fs.mkdirSync(shots, { recursive: true });
const V = []; const bad = (m) => V.push(m);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await ctx.newPage();
const errs = [], net = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', (e) => errs.push('pageerror ' + e.message));
page.on('request', (r) => { const u = r.url(); if (!u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:')) net.push(u); });
await page.goto(pathToFileURL(file).href + '#18');
await page.waitForFunction(() => window.__deck && window.__deck.S && window.__deck.n === 18 && !window.__deck.tr, null, { timeout: 90000 });
await page.waitForTimeout(1500);
const slide = () => page.evaluate(() => window.__deck.n);
const open = () => page.evaluate(() => !!document.querySelector('#bg-overlay .bg-app'));
const tex = await page.evaluate(() => ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn'].filter((k) => !(window.__TEX && window.__TEX[k])));
if (tex.length) bad('window.__TEX без текстур: ' + tex.join(','));
if (await open()) bad('оверлей ашық болмауы керек (бастапқы)');
await page.click('.bgbtn');
await page.waitForSelector('#bg-overlay .bg-app', { timeout: 10000 });
await page.waitForTimeout(800);
if (!(await open())) bad('батырма оверлейді ашпады');
await page.screenshot({ path: path.join(shots, 'overlay_open.png') });
// топ таңдау, деңгей басу
const g = page.locator('#bg-overlay [data-act=group]').first(); await g.click({ timeout: 5000 });
await page.waitForTimeout(300);
await page.locator('#bg-overlay [data-act=level]').first().click({ timeout: 5000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(shots, 'overlay_after_tap.png') });
const stored = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('kvadrat8.bagalau.v1') || '{}').taps || []; } catch (e) { return null; } });
if (!stored || stored.length < 1) bad('түрту сақталмады: ' + JSON.stringify(stored));
const n0 = await slide();
for (const k of ['ArrowRight', ' ', '5', 'Enter', 'ArrowLeft', 'End']) { await page.keyboard.press(k); await page.waitForTimeout(200); }
if ((await slide()) !== n0) bad('оверлей ашық кезде слайд ауысты: ' + n0 + ' → ' + (await slide()));
if (!(await open())) bad('пернелер оверлейді жапты');
await page.keyboard.press('Escape'); await page.waitForTimeout(600);
if (await open()) bad('Esc оверлейді жаппады');
const paused = await page.evaluate(() => window.__bgOpen);
if (paused) bad('__bgOpen жабылғаннан кейін true');
// deck қайта жұмыс істейді
const t0 = await page.evaluate(() => window.__deck.S.t); await page.waitForTimeout(700);
const t1 = await page.evaluate(() => window.__deck.S.t);
if (!(t1 > t0)) bad('deck рендері жабылғаннан кейін қайта басталмады');
const st0 = await page.evaluate(() => window.__deck.step); let adv = 0;
// бір басу — бір қадам: келесі басудан бұрын қадам ауысқанын немесе слайд ауысуы басталғанын күтеміз
// (ауысу кезінде басылған → кезекке тұрады да, келесі слайдты да өткізіп жібереді — бұл дектің әдейі мінезі)
for (let i = 0; i < 8 && (await slide()) === 18; i++) {
  const s0 = await page.evaluate(() => window.__deck.step);
  await page.keyboard.press('ArrowRight'); adv++;
  await page.waitForFunction((s) => window.__deck.tr || window.__deck.n !== 18 || window.__deck.step !== s, s0, { timeout: 15000 });
  if (await page.evaluate(() => !!window.__deck.tr || window.__deck.n !== 18)) break;
  await page.waitForTimeout(150);
}
await page.waitForFunction(() => !window.__deck.tr, null, { timeout: 30000 });
if ((await slide()) !== 19) bad('→ 19-слайдқа алып бармады: ' + (await slide()));
// 19-слайдтағы батырма да ашады
await page.waitForTimeout(1500);
let opened19 = false;
for (let i = 0; i < 4 && !opened19; i++) {
  await page.click('.bgbtn', { timeout: 5000 }).catch(() => {});
  opened19 = await page.waitForSelector('#bg-overlay .bg-app', { timeout: 3000 }).then(() => true).catch(() => false);
}
if (!opened19) bad('19-слайдтағы батырма оверлейді ашпады (слайд=' + (await slide()) + ')');
else { await page.locator('#bg-overlay [data-act=close]').click({ timeout: 5000 }); await page.waitForTimeout(500); }
if (await open()) bad('× оверлейді жаппады');
if (errs.length) bad('консоль қателері: ' + errs.slice(0, 3).join(' | '));
if (net.length) bad('желі сұраныстары: ' + net.slice(0, 3).join(' | '));
await browser.close();
console.log(JSON.stringify({ file: path.relative(root, file), violations: V.length, details: V }, null, 1));
process.exit(V.length ? 1 : 0);
