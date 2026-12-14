// Проверки урока (Playwright, chromium.launch() без флагов — WebGL через SwiftShader).
// node tools/check.mjs [--file dist/perimeter.html] [--slides 8-17,48] [--quick]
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
const file = path.resolve(arg('--file', path.join(root, 'dist/perimeter.html')));
function parseSlides(spec, total = 48) {
  if (!spec) return Array.from({ length: total }, (_, i) => i + 1);
  const out = new Set();
  for (const part of spec.split(',')) { const m = part.match(/^(\d+)(?:-(\d+))?$/); if (!m) continue; for (let i = +m[1]; i <= +(m[2] || m[1]); i++) if (i >= 1 && i <= total) out.add(i); }
  return [...out].sort((a, b) => a - b);
}
const slides = parseSlides(arg('--slides'));

const { PROBLEMS, SECTIONS } = await import(pathToFileURL(path.join(root, 'src/data/problems.js')).href);
const SRC = JSON.parse(fs.readFileSync(path.join(root, 'tools/problems_src.json'), 'utf8'));
const ANS = JSON.parse(fs.readFileSync(path.join(root, 'answers/answers.json'), 'utf8'));
const COVER = JSON.parse(fs.readFileSync(path.join(root, 'assets/fonts/coverage.json'), 'utf8'));
const V = [];                       // нарушения
const bad = (slide, kind, msg) => V.push({ slide, kind, msg });
const plain = (m) => m.replace(/\{[a-z0-9]+(?:#[a-z0-9_]+)?:([^}]*)\}/g, '$1');
const ids = (m) => [...m.matchAll(/\{([a-z0-9]+)(?:#([a-z0-9_]+))?:/g)].map((x) => x[1]);
const norm = (s) => s.replace(/\s+/g, ' ').trim();

// 1. тексты задач = эталону; id разметки есть в sides; события on
for (const p of PROBLEMS) {
  const slide = p.n + 7; if (!slides.includes(slide)) continue;
  if (norm(plain(p.text)) !== norm(SRC[String(p.n)] || '')) bad(slide, 'text', 'текст задачи ≠ эталон problems_src.json');
  for (const id of ids(p.text)) if (!['k', 'n'].includes(id) && !p.sides[id]) bad(slide, 'markup', `id «${id}» нет в sides`);
  for (const [ev, list] of Object.entries(p.on || {})) for (const id of list) if (!p.sides[id]) bad(slide, 'on', `on.${ev}: «${id}» нет в sides`);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
let consoleErrs = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(m.text()); });
page.on('pageerror', (e) => consoleErrs.push('pageerror: ' + e.message));
await page.goto(pathToFileURL(file).href + '?capture=1');
await page.waitForFunction(() => window.PERIM, null, { timeout: 90000 });

const grab = () => page.evaluate(() => {
  const s = PERIM.state();
  const fam = []; const root = document.getElementById('ui');
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n; while ((n = w.nextNode())) {
    const t = n.nodeValue; if (!t || !t.trim()) continue;
    const el = n.parentElement; if (!el) continue;
    fam.push([getComputedStyle(el).fontFamily.split(',').map((x) => x.replace(/["']/g, '').trim()), t]);
  }
  return { s, fam };
});
const overlap = (a, b, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
const fontsSeen = new Map();
const leakTokenRe = (tok) => new RegExp((/^\d/.test(tok) ? '(?<![0-9])(?<![0-9][,.])' : '') + tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (/\d$/.test(tok) ? '(?![0-9])' : ''));

async function checkState(slide, tag, fn, args) {
  const r = await page.evaluate(fn, args);
  const { s, fam } = await grab();
  for (const e of s.errors) bad(slide, 'console', `[${tag}] ${e.slice(0, 200)}`);
  if (consoleErrs.length) { consoleErrs.forEach((e) => bad(slide, 'console', `[${tag}] ${e.slice(0, 200)}`)); consoleErrs = []; }
  // шрифты
  for (const [fl, t] of fam) { const f = fl.join('|'); const set = fontsSeen.get(f) || new Set(); for (const ch of t) set.add(ch); fontsSeen.set(f, set); }
  // панель
  if (s.panelRect) {
    const pr = s.panelRect;
    if (s.panelScroll && s.phase !== 'cond' && s.phase !== 'hold' && s.panelScroll.sh > s.panelScroll.ch + 2) bad(slide, 'panel', `[${tag}] переполнение панели: ${s.panelScroll.sh} > ${s.panelScroll.ch}`);
    if (pr.y + pr.h > 1080 - 20 || pr.y < 0) bad(slide, 'panel', `[${tag}] панель вне кадра (${Math.round(pr.y)}..${Math.round(pr.y + pr.h)})`);
  }
  // подписи
  const L = s.labels;
  for (const l of L) {
    const r = l.rect;
    if (r.x < 0 || r.y < 0 || r.x + r.w > 1920 || r.y + r.h > 1080) bad(slide, 'label', `[${tag}] «${l.text}» вне кадра`);
    if (s.panelRect && s.phase !== 'theory' && overlap(r, s.panelRect, -2)) bad(slide, 'label', `[${tag}] «${l.text}» пересекает панель`);
    if (overlap(r, s.gotoRect, 0) || overlap(r, s.cntRect, 0)) bad(slide, 'label', `[${tag}] «${l.text}» перекрывает кнопку №`);
  }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (overlap(L[i].rect, L[j].rect, -1)) bad(slide, 'label', `[${tag}] «${L[i].text}» и «${L[j].text}» пересекаются`);
  // кнопка и счётчик
  for (const k of ['gotoRect', 'cntRect']) { const r = s[k]; if (r.w < 20 || r.x < 0 || r.y + r.h > 1080) bad(slide, 'ui', `[${tag}] ${k} не виден`); }
  if (s.calls > 150) bad(slide, 'budget', `[${tag}] draw calls ${s.calls} > 150`);
  if (s.tris > 300000) bad(slide, 'budget', `[${tag}] triangles ${s.tris} > 300k`);
  return { s, fam, r };
}

const stats = {};
for (const n of slides) {
  const info = await page.evaluate((n) => PERIM.slideInfo(n), n);
  if (info.kind === 'problem') {
    const k = n - 7, p = PROBLEMS[k - 1];
    await checkState(n, 'cond-mid', ([n]) => { PERIM.go(n, 0); PERIM.seek(0.5); return 0; }, [n]);
    const a = await checkState(n, 'cond-end', () => { PERIM.seek(1); PERIM.advance(0.8); return 0; }, [n]);
    const reg = await page.evaluate(() => PERIM.sideIds());
    for (const id of Object.keys(p.sides)) if (!reg.includes(id)) bad(n, 'sides', `сцена не зарегистрировала сторону «${id}»`);
    for (const id of reg) if (!p.sides[id]) bad(n, 'sides', `сцена зарегистрировала неизвестный id «${id}»`);
    const labelsAll = new Set(a.s.labels.map((l) => l.text));
    const b = await checkState(n, 'blueprint', ([n]) => { PERIM.go(n, 1); PERIM.advance(0.6); return 0; }, [n]);
    const c = await checkState(n, 'hint', ([n]) => { PERIM.go(n, 2); PERIM.advance(1.0); return 0; }, [n]);
    b.s.labels.forEach((l) => labelsAll.add(l.text)); c.s.labels.forEach((l) => labelsAll.add(l.text));
    if (!c.s.hint || !c.s.hint.visible) bad(n, 'hint', 'подсказка не показана на шаге 2');
    const text = plain(p.text);
    const strings = [...labelsAll, ...p.dano, p.naiti, ...p.hint, p.title, `ЗАДАЧА ${k}`, SECTIONS[p.fig].name, ...c.fam.map((x) => x[1])];
    const ans = ANS.find((x) => x.n === p.n);
    for (const tok of (ans && ans.leak) || []) {
      const re = leakTokenRe(tok);
      if (re.test(text)) continue;
      for (const str of strings) if (re.test(str)) { bad(n, 'leak', `токен ответа «${tok}» встречается в «${str.slice(0, 80)}»`); break; }
    }
    stats[n] = { calls: Math.max(a.s.calls, b.s.calls), tris: a.s.tris };
  } else {
    for (let st = 0; st <= info.steps; st++) await checkState(n, 'step' + st, ([n, st]) => { PERIM.go(n, st); PERIM.advance(2.5); return 0; }, [n, st]);
  }
  process.stdout.write(`slide ${n} checked\r`);
}

// 4. покрытие шрифтов
for (const [f, set] of fontsSeen) {
  const chain = f.split('|').filter((x) => COVER[x]);
  if (!chain.length) { bad(0, 'font', `ни одно семейство из «${f}» не встроено`); continue; }
  const miss = [...set].filter((ch) => ch.trim() && !chain.some((x) => COVER[x].includes(ch)));
  if (miss.length) bad(0, 'font', `${f}: нет символов ${miss.map((c) => c + ' U+' + c.codePointAt(0).toString(16)).join(', ')}`);
}

// 6. окно перехода
async function gotoTests() {
  const cur = () => page.evaluate(() => PERIM.state().slide);
  await page.evaluate(() => PERIM.go(1, 0));
  await page.keyboard.press('g'); await page.keyboard.type('14'); await page.keyboard.press('Enter');
  if ((await cur()) !== 14) bad(0, 'goto', '«14» + Enter не привёл к слайду 14');
  await page.evaluate(() => PERIM.go(1, 0));
  await page.keyboard.press('7'); await page.keyboard.press('Shift+Enter');
  if ((await cur()) !== 14) bad(0, 'goto', '«7» + Shift+Enter не привёл к слайду 14');
  await page.evaluate(() => PERIM.go(3, 0));
  await page.keyboard.press('g'); await page.keyboard.type('99'); await page.keyboard.press('Enter');
  const err = await page.evaluate(() => { const c = document.querySelector('#gt .card'); return { open: c.classList.contains('open'), txt: c.querySelector('.pv').textContent }; });
  if (!err.open || !/Нет такого слайда/.test(err.txt)) bad(0, 'goto', '«99» не показывает ошибку: ' + JSON.stringify(err));
  if ((await cur()) !== 3) bad(0, 'goto', 'после «99» слайд изменился');
  await page.keyboard.press('ArrowRight');
  if ((await cur()) !== 3) bad(0, 'goto', 'клавиши презентации работают при открытом окне');
  await page.keyboard.press('Escape');
  const closed = await page.evaluate(() => !document.querySelector('#gt .card').classList.contains('open'));
  if (!closed) bad(0, 'goto', 'Esc не закрывает окно');
  // кнопка «№» открывает окно
  await page.click('#gt .btn');
  if (!(await page.evaluate(() => document.querySelector('#gt .card').classList.contains('open')))) bad(0, 'goto', 'кнопка № не открывает окно');
  await page.keyboard.press('Escape');
}
await gotoTests();
await browser.close();

const byKind = {}; V.forEach((v) => { byKind[v.kind] = (byKind[v.kind] || 0) + 1; });
const summary = { file: path.relative(root, file), slidesChecked: slides.length, violations: V.length, byKind, details: V.slice(0, 200), maxCalls: Math.max(0, ...Object.values(stats).map((x) => x.calls)) };
console.log('\n' + JSON.stringify(summary, null, 1));
process.exit(V.length ? 1 : 0);
