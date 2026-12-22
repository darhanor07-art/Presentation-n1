// Проверки урока (Playwright, chromium.launch() без флагов — WebGL через SwiftShader).
// node tools/check.mjs [--file dist/molfiz.html] [--slides 1-40]   (40 слайд: теория мен 24 мысал кезектеседі; Shift+Enter: мысал → слайд кестесі)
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
const file = path.resolve(arg('--file', path.join(root, 'dist/molfiz.html')));
function parseSlides(spec, total = 40) {
  if (!spec) return Array.from({ length: total }, (_, i) => i + 1);
  const out = new Set();
  for (const part of spec.split(',')) { const m = part.match(/^(\d+)(?:-(\d+))?$/); if (!m) continue; for (let i = +m[1]; i <= +(m[2] || m[1]); i++) if (i >= 1 && i <= total) out.add(i); }
  return [...out].sort((a, b) => a - b);
}
const slides = parseSlides(arg('--slides'));

const { EXAMPLES } = await import(pathToFileURL(path.join(root, 'src/data/problems.js')).href);
const { mh, plainMath } = await import(pathToFileURL(path.join(root, 'src/mathml.js')).href);
const SRC = JSON.parse(fs.readFileSync(path.join(root, 'tools/problems_src.json'), 'utf8'));
const EXS = { 1: 8, 2: 9, 3: 10, 4: 12, 5: 13, 6: 16, 7: 17, 8: 18, 9: 19, 10: 20, 11: 22, 12: 23, 13: 25, 14: 26, 15: 27, 16: 28, 17: 30, 18: 31, 19: 32, 20: 34, 21: 35, 22: 36, 23: 38, 24: 39 };   // мысал k → слайд (PLAN.md)
const exOf = (n) => { const k = Object.keys(EXS).find((x) => EXS[x] === n); return k ? EXAMPLES[k - 1] : null; };
const html2text = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<');
const squash = (t) => t.replace(/[\s\u00a0]+/g, '');
const RU_UI = ['ЗАДАЧА', 'ЧЕРТЁЖ', 'Дано', 'Найти', 'Решение', 'ПОДСКАЗКА', 'Нет такого', 'Нет такой', 'Введите', 'ЗАГРУЗКА', 'К слайду', 'К задаче', 'Подсказка'];
const COVER = JSON.parse(fs.readFileSync(path.join(root, 'assets/fonts/coverage.json'), 'utf8'));
const V = [];                       // нарушения
const bad = (slide, kind, msg) => V.push({ slide, kind, msg });
const plain = (m) => plainMath(m.replace(/\{[a-z0-9]+(?:#[a-z0-9_]+)?:([^}]*)\}/g, '$1'));
const ids = (m) => [...m.matchAll(/\{([a-z0-9]+)(?:#([a-z0-9_]+))?:/g)].map((x) => x[1]);
const norm = (s) => s.replace(/\s+/g, ' ').trim();

// 1. мысал шарттары = PLAN.md эталоны; markup id-лері sides ішінде
if (EXAMPLES.length !== 24) bad(0, 'data', 'мысал саны ' + EXAMPLES.length + ' ≠ 24');
for (const p of EXAMPLES) {
  const slide = EXS[p.n]; if (!slides.includes(slide)) continue;
  if (norm(plain(p.text)) !== norm(SRC[String(p.n)] || '')) bad(slide, 'text', 'мысал шарты ≠ эталон problems_src.json: ' + norm(plain(p.text)).slice(0, 60));
  for (const id of ids(p.text)) if (!['k', 'n'].includes(id) && !p.sides[id]) bad(slide, 'markup', `id «${id}» нет в sides`);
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
  const fz = await page.evaluate(() => { const o = []; for (const e of document.querySelectorAll('#cond .txt, #th .ln .txt, #th .fqb, #th .ffb, #th .fbl, .bp-d, .bp-n, .hint.sol .hi, .hint.sol .hf')) { if (e.offsetParent === null && !e.closest('.hint')) continue; const r = e.getBoundingClientRect(); if (r.width < 2) continue; o.push([e.className || e.tagName, Math.round(parseFloat(getComputedStyle(e).fontSize))]); } return o; });
  for (const [cl, f] of fz) { const dense = /fqb|ffb|fbl|hint|bp-/.test(String(cl)) || tag.startsWith('hint') || tag.startsWith('step'); if (f < 36) bad(slide, 'font', `[${tag}] ${cl}: ${f}px < 36`); else if (f < 48) fsBelow48.add(slide + ':' + f); }
  if (s.calls > 150) bad(slide, 'budget', `[${tag}] draw calls ${s.calls} > 150`);
  if (s.tris > 300000) bad(slide, 'budget', `[${tag}] triangles ${s.tris} > 300k`);
  return { s, fam, r };
}

const stats = {}; const fsBelow48 = new Set();
for (const n of slides) {
  const info = await page.evaluate((n) => PERIM.slideInfo(n), n);
  if (info.kind === 'problem') {
    const p = exOf(n);
    if (!p) { bad(n, 'map', 'слайд мысалдар кестесінде жоқ'); continue; }
    const vis = () => page.evaluate(() => document.getElementById('ui').innerText);
    await checkState(n, 'cond-mid', ([n]) => { PERIM.go(n, 0); PERIM.seek(0.5); return 0; }, [n]);
    const a = await checkState(n, 'cond-end', () => { PERIM.seek(1); PERIM.advance(0.8); return 0; }, [n]);
    const tCond = squash(await vis());
    const reg = await page.evaluate(() => PERIM.sideIds());
    for (const id of Object.keys(p.sides)) if (!reg.includes(id)) bad(n, 'sides', `сцена не зарегистрировала сторону «${id}»`);
    for (const id of reg) if (!p.sides[id]) bad(n, 'sides', `сцена зарегистрировала неизвестный id «${id}»`);
    const labelsAll = new Set(a.s.labels.map((l) => l.text));
    const b = await checkState(n, 'blueprint', ([n]) => { PERIM.go(n, 1); PERIM.advance(0.6); return 0; }, [n]);
    const tBp = squash(await vis());
    const c = await checkState(n, 'hint', ([n]) => { PERIM.go(n, 2); PERIM.advance(1.0); return 0; }, [n]);
    const tHint = squash(await vis());
    b.s.labels.forEach((l) => labelsAll.add(l.text)); c.s.labels.forEach((l) => labelsAll.add(l.text));
    if (!c.s.hint || !c.s.hint.visible) bad(n, 'hint', 'ШЕШУІ карточкасы 2-қадамда көрсетілмеген');
    const hintTxt = squash(c.s.hint ? c.s.hint.text : '');
    for (const ln of p.solution) {
      const want = squash(html2text(mh(ln)));
      if (!hintTxt.includes(want)) bad(n, 'solution', `шешу жолы карточкада жоқ: «${ln}» → «${want}»`);
      // шешім тек ШЕШУІ қадамында көрінуі керек: соңғы жол шарт/сызба қадамдарында көрінбейді
    }
    const last = squash(html2text(mh(p.solution[p.solution.length - 1])));
    if (last.length > 4) { if (tCond.includes(last) || tBp.includes(last)) bad(n, 'leak', 'шешім ШЕШУІ қадамына дейін көрінеді: «' + last + '»'); if (!tHint.includes(last)) bad(n, 'solution', 'ШЕШУІ қадамында соңғы жол көрінбейді'); }
    for (const [fl, t] of c.fam) for (const w of RU_UI) if (t.includes(w)) bad(n, 'i18n', `орысша жол: «${t.slice(0, 60)}»`);
    stats[n] = { calls: Math.max(a.s.calls, b.s.calls), tris: a.s.tris };
  } else {
    for (let st = 0; st <= info.steps; st++) { const r = await checkState(n, 'step' + st, ([n, st]) => { PERIM.go(n, st); PERIM.advance(2.5); return 0; }, [n, st]); for (const [fl, t] of r.fam) for (const w of RU_UI) if (t.includes(w)) bad(n, 'i18n', `орысша жол: «${t.slice(0, 60)}»`); }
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
  const card = () => page.evaluate(() => { const c = document.querySelector('#gt .card'); return { open: c.classList.contains('open'), txt: c.querySelector('.pv').textContent, labels: [...c.querySelectorAll('.cl')].map((x) => x.textContent), btns: [...c.querySelectorAll('button')].map((b) => b.textContent) }; });
  const shiftTo = async (digits, want, msg) => {
    await page.evaluate(() => PERIM.go(1, 0));
    for (const d of String(digits)) await page.keyboard.press(d);
    await page.keyboard.press('Shift+Enter');
    if ((await cur()) !== want) bad(0, 'goto', `«${digits}» + Shift+Enter ${msg}: күтілген слайд ${want}, қазір ${await cur()}`);
  };
  await page.evaluate(() => PERIM.go(1, 0));
  await page.keyboard.press('g'); await page.keyboard.type('14');
  const c0 = await card();
  if (c0.labels.join('|') !== 'Слайд нөмірі (1–40)|Мысал нөмірі (1–24)' || c0.btns.join('|') !== 'Слайдқа|Мысал №') bad(0, 'goto', 'терезе жолдары: ' + JSON.stringify(c0));
  await page.keyboard.press('Enter');
  if ((await cur()) !== 14) bad(0, 'goto', '«14» + Enter не привёл к слайду 14');
  await page.evaluate(() => PERIM.go(1, 0));
  await page.keyboard.press('4'); await page.keyboard.press('0'); await page.keyboard.press('Enter');
  if ((await cur()) !== 40) bad(0, 'goto', 'цифра 4,0 + Enter не привёл к слайду 40');
  for (const [k, sl] of Object.entries(EXS)) await shiftTo(k, sl, 'мысал ' + k + ' → слайд кестесі');
  await page.evaluate(() => PERIM.go(3, 0));
  await page.keyboard.press('g'); await page.keyboard.type('99'); await page.keyboard.press('Enter');
  const err = await card();
  if (!err.open || err.txt !== 'Мұндай слайд жоқ (1–40)') bad(0, 'goto', '«99» не показывает ошибку: ' + JSON.stringify(err));
  if ((await cur()) !== 3) bad(0, 'goto', 'после «99» слайд изменился');
  await page.keyboard.press('Escape');
  await page.keyboard.press('g'); await page.keyboard.type('25'); await page.keyboard.press('Shift+Enter');
  const err2 = await card();
  if (!err2.open || err2.txt !== 'Мұндай мысал жоқ (1–24)') bad(0, 'goto', '«25» Мысал № не показывает ошибку: ' + JSON.stringify(err2));
  await page.keyboard.press('Escape');
  await page.keyboard.press('g'); await page.keyboard.press('Enter');
  const err3 = await card();
  if (!err3.open || err3.txt !== 'Нөмірді енгізіңіз') bad(0, 'goto', 'бос нөмір: ' + JSON.stringify(err3));
  await page.keyboard.press('ArrowRight');
  if ((await cur()) !== 3) bad(0, 'goto', 'клавиши презентации работают при открытом окне');
  await page.keyboard.press('Escape');
  const closed = await page.evaluate(() => !document.querySelector('#gt .card').classList.contains('open'));
  if (!closed) bad(0, 'goto', 'Esc не закрывает окно');
  await page.click('#gt .btn');
  if (!(await page.evaluate(() => document.querySelector('#gt .card').classList.contains('open')))) bad(0, 'goto', 'кнопка № не открывает окно');
  await page.keyboard.press('Escape');
}
await gotoTests();
await browser.close();

const byKind = {}; V.forEach((v) => { byKind[v.kind] = (byKind[v.kind] || 0) + 1; });
const summary = { fontBelow48: [...fsBelow48].length, file: path.relative(root, file), slidesChecked: slides.length, violations: V.length, byKind, details: V.slice(0, 200), maxCalls: Math.max(0, ...Object.values(stats).map((x) => x.calls)) };
console.log('\n' + JSON.stringify(summary, null, 1));
process.exit(V.length ? 1 : 0);
