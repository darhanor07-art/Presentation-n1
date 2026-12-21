// Playwright: серверді бөлек іске қос: python3 -m http.server 8765 -d marathon
// Іске қосу: node marathon/tests/shots.mjs
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mockSource } from './mock-claude.mjs';
import { routeThree } from './cdn-route.mjs';

let chromium;
try { ({ chromium } = await import('playwright')); } catch (e) {
  // playwright глобал орнатылған: ESM ол жерден өзі таппайды
  const root = execSync('npm root -g').toString().trim();
  ({ chromium } = createRequire(root + '/')('playwright'));
}

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, 'out');
fs.mkdirSync(out, { recursive: true });
const URL_ = process.env.URL || 'http://localhost:8765/index.html';
const TODAY = '2026-12-20';
const CATS = ['read', 'dhikr', 'memo'];
const problems = [];
const warnings = [];
const check = (c, msg) => { if (!c) { problems.push(msg); console.error('FAIL:', msg); } else console.log('ok  :', msg); };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

function attach(page, tag) {
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const loc = m.location().url || '';
    // шрифт (желі жабық) және әлі жасалмаған ассеттер/сахна модулі — қате емес
    if (/fonts\.(googleapis|gstatic)\.com/.test(loc) || /\/assets\/|\/js\/scene\/|\/vendor\//.test(loc) || /ERR_(NAME|INTERNET|CONNECTION|TUNNEL|FAILED)/.test(m.text())) { warnings.push(`${tag}: ${m.text()} ${loc}`); return; }
    problems.push(`${tag} console: ${m.text()} @ ${loc}`); console.error('console error', m.text(), loc);
  });
  page.on('pageerror', (e) => { problems.push(`${tag} pageerror: ${e.message}`); console.error('pageerror', e.message); });
}

async function newPage(ctx, w, h, mock, tag) {
  const page = await ctx.newPage();
  await routeThree(page);
  await page.setViewportSize({ width: w, height: h });
  await page.addInitScript(`globalThis.__MARATHON_TODAY = '${TODAY}';`);
  if (mock) await page.addInitScript(mockSource);
  attach(page, tag);
  return page;
}

async function noOverflow(page, tag) {
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bw: document.body.scrollWidth }));
  check(o.sw <= o.cw && o.bw <= o.cw, `${tag}: no horizontal overflow of the document (${o.sw}/${o.bw} <= ${o.cw})`);
}

/** Бет те, экрандар да, санат денесі де тігінен айналмайды. */
async function noVScroll(page, tag) {
  const r = await page.evaluate(() => {
    const sc = (el) => el.scrollHeight - el.clientHeight;
    return {
      html: sc(document.documentElement), body: sc(document.body), pager: sc(document.getElementById('pager')),
      day: sc(document.getElementById('day')), month: sc(document.getElementById('month')), catBody: sc(document.getElementById('cat-body')),
    };
  });
  const bad = Object.entries(r).filter(([, v]) => v > 1);
  check(bad.length === 0, `${tag}: no vertical scroll ${JSON.stringify(r)}`);
}

/** Экран ішіндегі ешбір элемент көрініс аумағынан (экран шекарасынан) шықпайды және көрініс енінен кең емес. */
async function noWide(page, tag) {
  const bad = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = [];
    for (const scr of document.querySelectorAll('.screen')) {
      const sr = scr.getBoundingClientRect();
      for (const el of scr.querySelectorAll('*')) {
        if (el.closest('[hidden]') || el.closest('.sheet:not(.open)')) continue;
        if (el.closest('svg') && el.tagName !== 'svg') continue;
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        if (r.width > vw + 1 || r.left - sr.left < -1.5 || r.right - sr.left > vw + 1.5) out.push(`${el.tagName.toLowerCase()}#${el.id || ''}.${String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).slice(0, 30)} ${Math.round(r.left - sr.left)}..${Math.round(r.right - sr.left)}`);
      }
    }
    return out.slice(0, 6);
  });
  check(bad.length === 0, `${tag}: no element outside the viewport ${bad.join(' | ')}`);
}

const txt = async (page, sel) => {
  if (sel.startsWith('#num-')) await page.waitForTimeout(520); // сан санау анимациясы (450 мс) аяқталсын
  return page.evaluate((s) => document.querySelector(s).textContent.trim(), sel);
};
const pressEnd = async (page, sel) => { await page.focus(sel); await page.keyboard.press('End'); };
async function typeNum(page, id, v) {
  await page.click('#num-' + id);
  await page.fill('#in-' + id, String(v));
  await page.press('#in-' + id, 'Enter');
}

async function interact(page) {
  await page.click('#cat-read');
  await typeNum(page, 'quran', 10);
  await page.focus('#sl-quran');
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await typeNum(page, 'kitap', 12);
  await page.click('#cat-dhikr');
  await page.focus('#sl-jawshan');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await typeNum(page, 'salawat', 500);
  await page.click('#sw-names99');
  await page.click('#sw-tahajjud');
  await page.waitForTimeout(300);
}

async function readValues(page) {
  await page.waitForTimeout(520);
  return page.evaluate(() => ({
    quran: document.querySelector('#num-quran').textContent.trim(),
    slQuran: document.querySelector('#sl-quran').value,
    jawshan: document.querySelector('#num-jawshan').textContent.trim(),
    salawat: document.querySelector('#num-salawat').textContent.trim(),
    kitap: document.querySelector('#num-kitap').textContent.trim(),
    tahajjud: document.querySelector('#sw-tahajjud').getAttribute('aria-checked'),
    names99: document.querySelector('#sw-names99').getAttribute('aria-checked'),
    juz: document.querySelector('#juz-head').textContent.trim(),
    yk: document.querySelector('#yk-yasin').getAttribute('aria-checked'),
  }));
}

async function twoDevices(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await newPage(ctx, 390, 844, true, 'two-devices');
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForSelector('html[data-ready="1"]');
  await page.waitForTimeout(500);
  // екінші құрылғы: бұлтқа quran=10 жазады (біздің кэште жоқ)
  const t = Date.now() + 5000;
  await page.evaluate((t) => window.__mockClaude.put('day_2026-12-20', { d: '2026-12-20', v: { quran: 10 }, ft: { quran: t }, t }), t);
  await page.waitForTimeout(300);
  check((await txt(page, '#num-quran')) === '10', 'two-devices: remote quran=10 appears');
  await page.click('#cat-dhikr');
  await typeNum(page, 'salawat', 100);
  await page.waitForTimeout(1800);
  const doc = await page.evaluate(() => window.__mockClaude.data['data/users/mockuser1']['day_2026-12-20']);
  check(doc.v.quran === 10 && doc.v.salawat === 100, 'two-devices: cloud doc keeps both fields ' + JSON.stringify(doc.v));
  // екінші құрылғы quran-ды 0-ге түсірсе (жаңа ft) — біз де көреміз, salawat қалады
  const t2 = Date.now() + 9000;
  await page.evaluate(([t2, v]) => window.__mockClaude.put('day_2026-12-20', { d: '2026-12-20', v, ft: { quran: t2, salawat: 1 }, t: t2 }), [t2, { quran: 0, salawat: 100 }]);
  await page.waitForTimeout(300);
  check((await txt(page, '#num-quran')) === '0' && (await txt(page, '#num-salawat')) === '100', 'two-devices: remote clear propagates');
  // v1 бұлт жады (juz30 күй картасы) -> белгілер
  const t3 = Date.now() + 20000;
  await page.evaluate((t3) => window.__mockClaude.put('memo', { juz30: { 78: 2, 79: 2, 80: 1 }, yasin: 3, fath: 0, kahf: 0, t: t3 }), t3);
  await page.waitForTimeout(300);
  check((await txt(page, '#juz-head')) === '30-пара · 2 / 37' && (await page.getAttribute('#jz-81', 'aria-checked')) === 'false' && (await page.getAttribute('#jz-78', 'aria-checked')) === 'true', 'two-devices: v1 remote memo migrates to 2 ticks');
  await ctx.close();
}

async function legacyLocal(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await newPage(ctx, 390, 844, false, 'legacy-local');
  await page.addInitScript(() => {
    if (!localStorage.getItem('goldMarathon.v1')) {
      localStorage.setItem('goldMarathon.v1', JSON.stringify({ v: 1, days: { '2026-12-20': { quran: 25 } }, settings: { months: null }, memo: { juz30: { 78: 2, 79: 2, 80: 2, 81: 2, 82: 1 }, yasin: 7, fath: 0, kahf: 0 }, meta: { days: { '2026-12-20': 5 }, ft: {}, memoFt: { 'juz30.78': 5 }, settings: 0, memo: 5 } }));
    }
  });
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForSelector('html[data-ready="1"]');
  await page.waitForTimeout(400);
  check((await txt(page, '#num-quran')) === '25', 'legacy: v1 day value loads');
  check((await txt(page, '#juz-head')) === '30-пара · 4 / 37', 'legacy: v1 juz30 map -> 4 ticks');
  await ctx.close();
}

async function run(mock) {
  const label = mock ? 'mock-db' : 'local';
  for (const [w, h, name] of [[1280, 800, 'desktop'], [390, 844, 'phone']]) {
    const tag = `${label}/${name}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await newPage(ctx, w, h, mock, tag);
    await page.goto(URL_, { waitUntil: 'load' });
    await page.waitForSelector('html[data-ready="1"]');
    await page.waitForTimeout(1400);
    const prefix = path.join(out, `${label}-${name}`);

    // ----- құрылым -----
    const geo = await page.evaluate(() => { const p = document.getElementById('pager'); return { sw: p.scrollWidth, cw: p.clientWidth, n: document.querySelectorAll('.screen').length, canvas: document.querySelectorAll('canvas#scene').length, inMonth: !!document.querySelector('#month canvas#scene') }; });
    check(geo.n === 2 && geo.sw === geo.cw * 2, `${tag}: two full-width screens (${geo.sw} = 2 x ${geo.cw})`);
    check(geo.canvas === 1 && geo.inMonth, `${tag}: canvas lives inside #month`);
    check((await page.locator('#cats .pill').count()) === 3, `${tag}: 3 category pills`);
    check((await txt(page, '#cat-read')) === 'Оқу' && (await txt(page, '#cat-dhikr')) === 'Зікір · Намаз' && (await txt(page, '#cat-memo')) === 'Жаттау', `${tag}: category names`);

    // ----- әр санат: скролл жоқ, шеттен шықпайды -----
    for (const c of CATS) {
      await page.click('#cat-' + c);
      await page.waitForTimeout(450);
      await page.screenshot({ path: `${prefix}-day-${c}.png` });
      await noVScroll(page, `${tag}/${c}`);
      await noWide(page, `${tag}/${c}`);
    }
    await noOverflow(page, tag);
    await page.click('#cat-read');
    check((await page.locator('#panel-read .srow').count()) === 4 && (await page.locator('#panel-read:not([hidden])').count()) === 1, `${tag}: Оқу has 4 sliders`);
    await page.click('#cat-dhikr');
    check((await page.locator('#panel-dhikr .srow').count()) === 4 && (await page.locator('#panel-dhikr .tile').count()) === 5, `${tag}: merged Зікір · Намаз: 4 sliders + 5 tiles in Rajab (no tarawih)`);
    const pillFit = async () => page.evaluate(() => [...document.querySelectorAll('#cats .pill')].every((b) => { const sp = b.querySelector('span'); return sp.scrollWidth <= sp.clientWidth + 1 && b.scrollWidth <= b.clientWidth + 1; }));
    check(await pillFit(), `${tag}: pill labels fit`);
    // ұшына жеткенде максимум екі есе: End -> max x2, мән сақталады
    const m0 = await page.evaluate(() => Number(document.getElementById('sl-qaza').max));
    await pressEnd(page, '#sl-qaza');
    await page.waitForTimeout(600);
    const m1 = await page.evaluate(() => ({ max: Number(document.getElementById('sl-qaza').max), v: Number(document.getElementById('sl-qaza').value) }));
    check(m1.v === m0 && m1.max === m0 * 2, `${tag}: End expands max ${m0} -> ${m1.max}, value kept ${m1.v}`);
    await typeNum(page, 'qaza', 0);
    await page.click('#date-prev'); // күн ауысқанда кеңею тасталады
    check((await page.evaluate(() => Number(document.getElementById('sl-qaza').max))) === m0, `${tag}: expanded max resets on date change`);
    await page.click('#date-next');
    await page.click('#cat-read');

    // ----- енгізу -----
    await interact(page);
    const after = await readValues(page);
    check(after.quran === '15' && after.slQuran === '15', `${tag}: quran 15 via typing + keyboard slider (got ${after.quran}/${after.slQuran})`);
    check(after.jawshan === '½', `${tag}: jawshan ½ (got ${after.jawshan})`);
    check(after.salawat === '500', `${tag}: salawat 500 (got ${after.salawat})`);
    check(after.kitap === '12', `${tag}: kitap 12 (got ${after.kitap})`);
    check(after.tahajjud === 'true' && after.names99 === 'true', `${tag}: toggles on`);
    check((await page.locator('.toast').count()) === 1, `${tag}: toast shown`);
    check((await page.locator('#toasts .undo').count()) === 1, `${tag}: toast has undo`);
    await page.screenshot({ path: `${prefix}-after-log.png` });
    // slider max/tick: Құран Ережепте 10 / күн, max 20
    const sl = await page.evaluate(() => { const el = document.getElementById('sl-quran'); return { max: el.max, step: el.step, r: el.style.getPropertyValue('--r'), tick: document.getElementById('sld-quran').style.getPropertyValue('--t') }; });
    check(Number(sl.max) >= 20 && Number(sl.r) > 0 && Number(sl.tick) > 0, `${tag}: slider max/fill/tick set ${JSON.stringify(sl)}`);
    // қайтару
    await page.click('#cat-read');
    await page.focus('#sl-quran');
    await page.keyboard.press('ArrowRight');
    check((await txt(page, '#num-quran')) === '16', `${tag}: quran 16 after ArrowRight`);
    await page.click('.toast .undo');
    check((await txt(page, '#num-quran')) === '15', `${tag}: undo works`);
    // Escape енгізуді болдырмайды
    await page.click('#num-quran');
    await page.fill('#in-quran', '99');
    await page.press('#in-quran', 'Escape');
    check((await txt(page, '#num-quran')) === '15', `${tag}: Escape cancels typed value`);
    // 37-ден артық жаттау мәні шектеледі; норма max-тан асуы мүмкін
    await typeNum(page, 'rnk', 55);
    check((await page.evaluate(() => Number(document.getElementById('sl-rnk').max))) >= 55, `${tag}: slider max grows for exact value above it`);
    await typeNum(page, 'rnk', 0);
    // басқа күн
    await page.click('#date-prev');
    check((await page.inputValue('#date-input')) === '2026-12-19', `${tag}: date prev`);
    check((await txt(page, '#num-quran')) === '0', `${tag}: other day starts empty`);
    await page.click('#date-next');
    check((await txt(page, '#num-quran')) === '15', `${tag}: date next restores values`);
    await noOverflow(page, `${tag} after`);

    // ----- жаттау -----
    await page.click('#cat-memo');
    check((await txt(page, '#juz-head')) === '30-пара · 0 / 37' && (await page.locator('#juz-grid .jchip').count()) === 37 && (await page.locator('#yfk-row .ychip, .yfk-row .ychip').count()) === 3, `${tag}: Жаттау 37 chips + 3 yfk, 0 ticked`);
    await page.click('#jz-78'); await page.click('#jz-79'); await page.click('#jz-114');
    check((await txt(page, '#juz-head')) === '30-пара · 3 / 37' && (await page.getAttribute('#jz-78', 'aria-checked')) === 'true', `${tag}: ticks counted`);
    await page.click('#jz-79');
    check((await txt(page, '#juz-head')) === '30-пара · 2 / 37' && (await page.getAttribute('#jz-79', 'aria-checked')) === 'false', `${tag}: untick`);
    check((await page.locator('#toasts .undo').count()) === 1, `${tag}: memo toast has undo`);
    await page.click('#toasts .undo');
    check((await txt(page, '#juz-head')) === '30-пара · 3 / 37', `${tag}: memo undo`);
    check((await page.locator('#badge-watch.on').count()) === 0, `${tag}: Smart Watch badge off without 3x Gold`);
    await page.click('#yk-yasin');
    check((await page.getAttribute('#yk-yasin', 'aria-checked')) === 'true' && (await page.evaluate(() => JSON.parse(localStorage.getItem('goldMarathon.v1')).memo.yasin)) === 83, `${tag}: yasin tick stores 83`);
    await page.click('#yk-fath');
    await page.click('#yk-fath');
    check((await page.getAttribute('#yk-fath', 'aria-checked')) === 'false', `${tag}: fath tick toggles off`);
    await page.click('#yk-kahf');
    check((await page.evaluate(() => JSON.parse(localStorage.getItem('goldMarathon.v1')).memo.kahf)) === 110, `${tag}: kahf tick stores 110`);
    const chipFit = await page.evaluate(() => [...document.querySelectorAll('.jchip, .ychip')].every((b) => { const sp = b.querySelector('span'); return sp.scrollWidth <= b.clientWidth && b.scrollWidth <= b.clientWidth + 1; }));
    if (!chipFit) console.log('CLIP', await page.evaluate(() => [...document.querySelectorAll('.jchip, .ychip')].filter((b) => { const sp = b.querySelector('span'); return !(sp.scrollWidth <= b.clientWidth && b.scrollWidth <= b.clientWidth + 1); }).map((b) => b.textContent + ' ' + b.querySelector('span').scrollWidth + '/' + b.clientWidth)));
    check(chipFit, `${tag}: surah names not clipped`);
    await page.screenshot({ path: `${prefix}-day-memo-set.png` });
    await noVScroll(page, `${tag}/memo-set`);
    await page.click('#cat-read');

    // ----- #month -----
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(900);
    check((await page.evaluate(() => Math.round(document.getElementById('pager').scrollLeft))) === w, `${tag}: ArrowRight -> #month`);
    check((await page.locator('#dot-month[aria-current="true"]').count()) === 1, `${tag}: dot follows screen`);
    await page.waitForTimeout(1800); // 3D жүктеліп, кадр салынсын
    await page.screenshot({ path: `${prefix}-month.png` });
    await noVScroll(page, `${tag}/month`);
    await noWide(page, `${tag}/month`);
    check((await txt(page, '#m-label')) === 'Ережеп', `${tag}: month label Ережеп`);
    check((await page.locator('#part-chips .chip').count()) === 8, `${tag}: 8 part chips`);
    const pct = Number(await txt(page, '#m-pct'));
    check(pct > 0 && pct < 100, `${tag}: month percent ${pct}`);
    await page.click('#chip-taproot');
    check(/Құран/.test(await txt(page, '#part-cap')) && /\/ 300 бет/.test(await txt(page, '#part-cap')), `${tag}: chip caption "${await txt(page, '#part-cap')}"`);
    check((await page.locator('.chip.on').count()) === 1, `${tag}: chip pressed`);
    await page.click('#chip-laterals');
    check(/Бүйір тамырлар/.test(await txt(page, '#part-cap')), `${tag}: multi-norm part caption`);
    await page.click('#chip-laterals');
    check((await txt(page, '#part-cap')) === '' && (await page.locator('.chip.on').count()) === 0, `${tag}: chip tap again clears focus`);
    await page.click('#m-next');
    check((await txt(page, '#m-label')) === 'Шағбан', `${tag}: month next`);
    await page.click('#m-next');
    check((await txt(page, '#m-label')) === 'Рамазан' && (await page.locator('#m-next:disabled').count()) === 1, `${tag}: Рамазан, next disabled`);
    await page.click('#more-btn');
    await page.waitForTimeout(450);
    check((await page.locator('#mr-tarawih').count()) === 1 && (await page.locator('#sheet-rows .mr').count()) === 14, `${tag}: sheet lists 14 norms in Рамазан`);
    await page.screenshot({ path: `${prefix}-sheet.png` });
    await noWide(page, `${tag}/sheet`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    check((await page.locator('#sheet:not([hidden])').count()) === 0, `${tag}: Escape closes sheet`);
    await page.click('#m-prev'); await page.click('#m-prev');
    check((await txt(page, '#m-label')) === 'Ережеп', `${tag}: back to Ережеп`);
    await page.click('#more-btn');
    await page.waitForTimeout(450);
    check((await page.locator('#sheet-rows .mr').count()) === 13 && (await page.locator('#mr-tarawih').count()) === 0, `${tag}: sheet lists 13 norms in Ережеп`);
    check((await txt(page, '#mr-quran .mr-val')).replace(/\s/g, '') === '15/300', `${tag}: sheet quran 15 / 300 (${await txt(page, '#mr-quran .mr-val')})`);
    await page.click('#sheet-close');
    await page.waitForTimeout(500);
    // жолақтағы күнді басу -> #day сол күнге
    await page.click('#more-btn');
    await page.waitForTimeout(450);
    await page.locator('#sheet-strip rect[data-key="2026-12-11"]').click();
    await page.waitForTimeout(900);
    check((await page.inputValue('#date-input')) === '2026-12-11' && (await page.evaluate(() => Math.round(document.getElementById('pager').scrollLeft))) === 0, `${tag}: strip cell opens that day`);
    await page.fill('#date-input', '2026-12-20');
    check((await page.inputValue('#date-input')) === '2026-12-20', `${tag}: date input back to today`);
    // сырғыту (wheel) және нүктелер
    await page.mouse.move(w / 2, 300);
    await page.mouse.wheel(Math.round(w * 0.6), 0);
    await page.waitForTimeout(900);
    check((await page.evaluate(() => Math.round(document.getElementById('pager').scrollLeft))) === w, `${tag}: horizontal swipe snaps to #month`);
    await page.click('#dot-day');
    await page.waitForTimeout(900);
    check((await page.evaluate(() => Math.round(document.getElementById('pager').scrollLeft))) === 0, `${tag}: dot returns to #day`);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('ArrowLeft'); // 1-экранда қала береді
    check((await page.evaluate(() => Math.round(document.getElementById('pager').scrollLeft))) === 0, `${tag}: ArrowLeft on #day stays`);
    await noOverflow(page, `${tag} month`);

    // ----- баптаулар -----
    await page.click('#gear');
    check((await page.locator('#settings[open]').count()) === 1, `${tag}: settings dialog opens`);
    check((await page.inputValue('#set-start')) === '2026-12-10' && (await page.inputValue('#set-window-end')) === '2027-03-10', `${tag}: settings dates`);
    await page.screenshot({ path: `${prefix}-settings.png` });
    await page.click('#export-btn');
    const exported = await page.inputValue('#data-box');
    const ex = JSON.parse(exported);
    check(Object.keys(ex.memo.juz30).sort().join() === '114,78,79' && ex.memo.yasin === 83 && !('juz30Count' in ex.memo), `${tag}: export has ticks ${JSON.stringify(ex.memo)}`);
    await page.click('#settings-close');
    check((await page.locator('#settings[open]').count()) === 0, `${tag}: settings closes`);
    if (mock) {
      await page.waitForTimeout(1600); // debounce + жазу
      const w1 = await page.evaluate(() => window.__mockClaude.stats.writes);
      check(w1 > 0, `${tag}: mock db received writes (${w1})`);
      const keys = await page.evaluate(() => Object.keys(window.__mockClaude.data['data/users/mockuser1'] || {}));
      check(keys.includes('day_2026-12-20') && keys.includes('memo'), `${tag}: docs ${keys.join(',')}`);
      const memoDoc = await page.evaluate(() => window.__mockClaude.data['data/users/mockuser1'].memo);
      check(Object.keys(memoDoc.juz30).length === 3 && memoDoc.yasin === 83 && memoDoc.kahf === 110 && !('juz30Count' in memoDoc), `${tag}: cloud memo doc ${JSON.stringify(memoDoc)}`);
      check((await page.getAttribute('#gear', 'data-kind')) === 'saved' && /Бұлтта сақталды/.test(await txt(page, '#save-status-long')), `${tag}: status "${await txt(page, '#save-status-long')}"`);
    } else {
      check((await page.getAttribute('#gear', 'data-kind')) === 'local' && /Жергілікті/.test(await txt(page, '#save-status-long')), `${tag}: local status`);
    }

    // ----- қайта жүктеу -----
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.waitForTimeout(600);
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('html[data-ready="1"]');
    await page.waitForTimeout(700);
    const re = await readValues(page);
    check(re.quran === '15' && re.jawshan === '½' && re.salawat === '500' && re.kitap === '12' && re.tahajjud === 'true' && re.names99 === 'true' && re.juz === '30-пара · 3 / 37' && re.yk === 'true',
      `${tag}: values persisted after reload ${JSON.stringify(re)}`);
    await noOverflow(page, `${tag} reload`);

    // ----- v1 JSON импорты (juz30 картасы) -----
    await page.click('#gear');
    await page.fill('#data-box', JSON.stringify({ app: 'gold-marathon', v: 1, days: { '2026-12-20': { quran: 40 } }, settings: { months: null }, memo: { juz30: { 78: 2, 79: 2, 80: 2, 81: 1 }, yasin: 0, fath: 0, kahf: 0 } }));
    await page.click('#import-btn');
    await page.click('#import-yes');
    await page.click('#settings-close');
    check((await txt(page, '#num-quran')) === '40' && (await txt(page, '#juz-head')) === '30-пара · 3 / 37', `${tag}: v1 JSON import -> 3 ticks`);

    // ----- 360/700 өлшемдері -----
    if (name === 'phone') {
      for (const [ww, hh] of [[360, 800], [700, 800]]) {
        await page.setViewportSize({ width: ww, height: hh });
        await page.waitForTimeout(350);
        for (const c of CATS) { await page.click('#cat-' + c); await noVScroll(page, `${tag}/${ww}/${c}`); await noWide(page, `${tag}/${ww}/${c}`); }
        await noOverflow(page, `${tag}/${ww}px`);
        await page.click('#cat-memo');
        check(await page.evaluate(() => [...document.querySelectorAll('.jchip, .ychip')].every((b) => { const sp = b.querySelector('span'); return sp.scrollWidth <= b.clientWidth && b.scrollWidth <= b.clientWidth + 1; })), `${tag}/${ww}: surah names not clipped`);
        check(await page.evaluate(() => [...document.querySelectorAll('#cats .pill')].every((b) => { const sp = b.querySelector('span'); return sp.scrollWidth <= sp.clientWidth + 1; })), `${tag}/${ww}: pill labels fit`);
      }
    }
    await ctx.close();
  }
}

await run(false);
await run(true);
await twoDevices(browser);
await legacyLocal(browser);
await browser.close();
console.log('\nwarnings (ignored):', [...new Set(warnings)].slice(0, 6).join('\n  '));
if (problems.length) { console.error('\nPROBLEMS:\n' + problems.join('\n')); process.exit(1); }
console.log('\nALL OK. Screenshots in', out);
