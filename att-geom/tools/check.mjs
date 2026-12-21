// Проверки колод (Playwright): ошибки, вёрстка колонки текста, кегль, покрытие шрифтами, чертёж в своей зоне, переход «№».
// node tools/check.mjs [att1|att2]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cover = JSON.parse(fs.readFileSync(path.join(root, 'assets/fonts/coverage.json'), 'utf8'));
const have = new Set(Object.values(cover).join(''));
const decks = process.argv[2] ? [process.argv[2]] : ['att1', 'att2'];
const browser = await chromium.launch(); let total = 0; const report = {};
for (const id of decks) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }); const bad = [];
  const err = (n, k, what) => bad.push(`слайд ${n}, шаг ${k}: ${what}`);
  const net = []; page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) net.push(r.url()); });
  page.on('pageerror', (e) => bad.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') bad.push('console: ' + m.text()); });
  await page.goto(pathToFileURL(path.join(root, 'dist', id + '.html')).href + '?capture=1'); await page.waitForFunction(() => window.DECK, null, { timeout: 60000 });
  const N = await page.evaluate(() => DECK.count); let states = 0;
  for (let n = 1; n <= N; n++) {
    const info = await page.evaluate((n) => DECK.info(n), n);
    for (let k = 0; k < info.steps; k++) {
      const L = await page.evaluate(([n, k]) => { DECK.go(n, k); DECK.advance(4); return DECK.layout(); }, [n, k]); states++;
      for (const c of L.text) if (!/\s/.test(c) && !have.has(c)) err(n, k, `символ без шрифта «${c}»`);
      const boxes = Object.entries(L).filter(([q, b]) => q.startsWith('.') || q.startsWith('h1')).filter(([, b]) => b);
      for (const [q, b] of boxes) { if (b.y + b.h > 978) err(n, k, `${q} уходит вниз (${Math.round(b.y + b.h)} px)`); if (b.x + b.w > 980 && q !== '.exh') err(n, k, `${q} заходит в зону чертежа (${Math.round(b.x + b.w)} px)`); }
      if (L['.sol'] && L['.opts'] && L['.sol'].y + L['.sol'].h > L['.opts'].y - 6) err(n, k, 'решение наезжает на варианты ответа');
      if (L['.dano'] && L['.sol'] && L['.dano'].y + L['.dano'].h > L['.sol'].y + 2) err(n, k, '«Дано» наезжает на решение');
      if (L['.exh'] && L['.rail'] && L['.exh'].y + L['.exh'].h > L['.rail'].y) err(n, k, 'заголовок наезжает на шкалу этапов');
      if (L['h1.ttl'] && L['.lines'] && L['h1.ttl'].y + L['h1.ttl'].h > L['.lines'].y) err(n, k, 'заголовок наезжает на строки');
      if (L['h1.ttl'] && L['.rows'] && L['h1.ttl'].y + L['h1.ttl'].h > L['.rows'].y) err(n, k, 'заголовок наезжает на строки');
      if (L.solOver) err(n, k, 'решение не помещается даже при 30 px');
      if (L.solFs && L.solFs < 30) err(n, k, `кегль решения ${L.solFs} px`);
      if (L['.lines'] && L['.lines'].fs < 38) err(n, k, `кегль строк теории ${L['.lines'].fs}`);
      if (L.fig && k === 0 && (L.fig.x < 975 || L.fig.x + L.fig.w > 1900 || L.fig.y < 88 || L.fig.y + L.fig.h > 1000)) err(n, k, `чертёж вне зоны (${Math.round(L.fig.x)},${Math.round(L.fig.y)},${Math.round(L.fig.w)}×${Math.round(L.fig.h)})`);
    }
  }
  // переход «№» (обычный режим, настоящие клавиши): слайд 5; задача-пример → её слайд; Esc закрывает окно
  const live = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  live.on('pageerror', (e) => bad.push('pageerror (live): ' + e.message));
  await live.goto(pathToFileURL(path.join(root, 'dist', id + '.html')).href); await live.waitForFunction(() => window.DECK, null, { timeout: 60000 });
  const go = async (keys) => { await live.evaluate(() => DECK.go(1, 0)); await live.waitForTimeout(200); for (const k of keys) { await live.keyboard.press(k); await live.waitForTimeout(80); } await live.waitForTimeout(2500); return live.evaluate(() => DECK.state()); };
  let st = await go(['5', 'Enter']); if (st.slide !== 5) bad.push('«5» + Enter не открыл слайд 5');
  const exNum = await live.evaluate(() => { for (let n = 1; n <= DECK.count; n++) { const i = DECK.info(n); if (i.kind === 'example') return [n, i.num]; } });
  st = await go([...String(exNum[1])].concat(['Shift+Enter'])); if (st.slide !== exNum[0]) bad.push(`Shift+Enter №${exNum[1]} не открыл слайд ${exNum[0]}`);
  st = await go(['G', 'Escape']); if (st.slide !== 1) bad.push('Esc в окне перехода сменил слайд');
  await live.close();
  if (net.length) bad.push('сетевые запросы: ' + net.slice(0, 3).join(', '));
  report[id] = { slides: N, states, violations: bad.length, details: bad.slice(0, 40) }; total += bad.length;
  await page.close();
}
await browser.close();
console.log(JSON.stringify(report, null, 1)); process.exit(total ? 1 : 0);
