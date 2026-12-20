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
const sections = ['top', 'today', 'month', 'tree', 'stats', 'memo', 'baptau'];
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
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  check(o.sw <= o.cw, `${tag}: no horizontal overflow (${o.sw} <= ${o.cw})`);
}

async function interact(page) {
  await page.click('#row-quran [data-act="add"][data-step="10"]');
  await page.click('#row-quran [data-act="add"][data-step="5"]');
  await page.click('#row-jawshan [data-act="add"][data-step="0.5"]');
  await page.click('#row-salawat [data-act="add"][data-step="500"]');
  await page.click('#sw-tahajjud');
  await page.click('#row-names99 .sw');
  await page.fill('#in-kitap', '12');
  await page.press('#in-kitap', 'Enter');
  await page.waitForTimeout(300);
}

async function readValues(page) {
  return page.evaluate(() => ({
    quran: document.querySelector('#in-quran').value,
    jawshan: document.querySelector('#in-jawshan').value,
    salawat: document.querySelector('#in-salawat').value,
    kitap: document.querySelector('#in-kitap').value,
    tahajjud: document.querySelector('#sw-tahajjud').getAttribute('aria-checked'),
    names99: document.querySelector('#sw-names99').getAttribute('aria-checked'),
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
  check((await page.inputValue('#in-quran')) === '10', 'two-devices: remote quran=10 appears');
  await page.evaluate(() => document.getElementById('today').scrollIntoView({ behavior: 'instant' }));
  await page.click('#row-salawat [data-act="add"][data-step="100"]');
  await page.waitForTimeout(1800);
  const doc = await page.evaluate(() => window.__mockClaude.data['data/users/mockuser1']['day_2026-12-20']);
  check(doc.v.quran === 10 && doc.v.salawat === 100, 'two-devices: cloud doc keeps both fields ' + JSON.stringify(doc.v));
  // екінші құрылғы quran-ды 0-ге түсірсе (жаңа ft) — біз де көреміз, salawat қалады
  const t2 = Date.now() + 9000;
  await page.evaluate(([t2, v]) => window.__mockClaude.put('day_2026-12-20', { d: '2026-12-20', v, ft: { quran: t2, salawat: 1 }, t: t2 }), [t2, { quran: 0, salawat: 100 }]);
  await page.waitForTimeout(300);
  check((await page.inputValue('#in-quran')) === '0' && (await page.inputValue('#in-salawat')) === '100', 'two-devices: remote clear propagates');
  await ctx.close();
}

async function run(mock) {
  const label = mock ? 'mock-db' : 'local';
  for (const [w, h, name] of [[1280, 800, 'desktop'], [390, 844, 'phone']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await newPage(ctx, w, h, mock, `${label}/${name}`);
    await page.goto(URL_, { waitUntil: 'load' });
    await page.waitForSelector('html[data-ready="1"]');
    await page.waitForTimeout(1400);
    const prefix = path.join(out, `${label}-${name}`);
    if (mock || name === 'desktop') {
      for (const id of sections) {
        await page.evaluate((i) => document.getElementById(i).scrollIntoView({ behavior: 'instant', block: 'start' }), id);
        await page.waitForTimeout(250);
        await page.screenshot({ path: `${prefix}-${id}.png` });
      }
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    await noOverflow(page, `${label}/${name}`);
    check(await page.locator('#hero-title').isVisible(), `${label}/${name}: hero visible`);
    check((await page.locator('.norm').count()) === 13, `${label}/${name}: 13 norm rows in Rajab`);
    const before = await readValues(page);
    await page.evaluate(() => document.getElementById('today').scrollIntoView({ behavior: 'instant' }));
    await interact(page);
    const after = await readValues(page);
    check(after.quran === '15', `${label}/${name}: quran 15 (got ${after.quran})`);
    check(after.jawshan === '½', `${label}/${name}: jawshan ½ (got ${after.jawshan})`);
    check(after.kitap === '12', `${label}/${name}: kitap 12 (got ${after.kitap})`);
    check(after.tahajjud === 'true' && after.names99 === 'true', `${label}/${name}: toggles on`);
    check((await page.locator('.toast').count()) === 1, `${label}/${name}: toast shown`);
    await page.screenshot({ path: `${prefix}-after-log.png` });
    // қайтару
    await page.click('#row-quran [data-act="add"][data-step="1"]');
    await page.click('.toast .undo');
    check((await page.inputValue('#in-quran')) === '15', `${label}/${name}: undo works`);
    // басқа күнге өту
    await page.click('#date-prev');
    check((await page.inputValue('#date-input')) === '2026-12-19', `${label}/${name}: date prev`);
    await page.click('#date-next');
    await noOverflow(page, `${label}/${name} after`);
    // ай қойындысы
    await page.click('#tab-ramadan');
    check((await page.locator('#mrow-tarawih').count()) === 1, `${label}/${name}: Ramadan has tarawih`);
    await page.click('#tab-rajab');
    // жаттау
    await page.click('#juz-78');
    await page.click('#juz-78');
    check(((await page.getAttribute('#juz-78', 'aria-label')) || '').includes('жатталды'), `${label}/${name}: juz chip cycles`);
    if (mock) {
      await page.waitForTimeout(1600); // debounce + жазу
      const w1 = await page.evaluate(() => window.__mockClaude.stats.writes);
      check(w1 > 0, `${label}/${name}: mock db received writes (${w1})`);
      const keys = await page.evaluate(() => Object.keys(window.__mockClaude.data['data/users/mockuser1'] || {}));
      check(keys.includes('day_2026-12-20') && keys.includes('memo'), `${label}/${name}: docs ${keys.join(',')}`);
      const chip = await page.textContent('#save-chip-text');
      check(/Бұлтта сақталды/.test(chip), `${label}/${name}: status "${chip}"`);
    } else {
      check(/Жергілікті/.test(await page.textContent('#save-chip-text')), `${label}/${name}: local status`);
    }
    // қайта жүктеу
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.waitForTimeout(600);
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('html[data-ready="1"]');
    await page.waitForTimeout(700);
    const re = await readValues(page);
    check(re.quran === '15' && re.jawshan === '½' && re.salawat === '500' && re.kitap === '12' && re.tahajjud === 'true' && re.names99 === 'true',
      `${label}/${name}: values persisted after reload ${JSON.stringify(re)}`);
    check(((await page.getAttribute('#juz-78', 'aria-label')) || '').includes('жатталды'), `${label}/${name}: juz status persisted`);
    await noOverflow(page, `${label}/${name} reload`);
    // 360/700 өлшемдері
    if (name === 'phone') {
      for (const ww of [360, 700]) {
        await page.setViewportSize({ width: ww, height: 800 });
        await page.waitForTimeout(250);
        await noOverflow(page, `${label}/${ww}px`);
      }
    }
    await ctx.close();
  }
}

await run(false);
await run(true);
await twoDevices(browser);
await browser.close();
console.log('\nwarnings (ignored):', [...new Set(warnings)].slice(0, 6).join('\n  '));
if (problems.length) { console.error('\nPROBLEMS:\n' + problems.join('\n')); process.exit(1); }
console.log('\nALL OK. Screenshots in', out);
