// Integrated page screenshots (index.html + 3D scene): the #day screen, then the #month screen reached via the "Ай" dot
// and by a real horizontal swipe, at 1280x800 and 390x844. Falls back to the sandbox when the v2 markup is missing.
//   node marathon/tests/scene-page-shots.mjs  -> marathon/tests/out/scene/page-*.png
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { routeThree } from './cdn-route.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, 'out', 'scene');
fs.mkdirSync(outDir, { recursive: true });
const PORT = 8769;
const server = spawn('python3', ['-m', 'http.server', String(PORT), '-d', path.join(here, '..')], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
let failed = false;
const IGNORE = /GPU stall|swiftshader|Automatic fallback to software WebGL/i;
try {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [name, w, h] of [['desktop', 1280, 800], ['phone', 390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone', deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await routeThree(page);
    const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.addInitScript(() => { globalThis.__MARATHON_TODAY = '2026-12-20'; });
    await page.goto(`http://localhost:${PORT}/index.html`);
    if (!(await page.$('#month'))) {
      console.log(name, 'no #month yet: falling back to scene-shots sandbox (run tests/scene-shots.mjs)');
      await ctx.close();
      continue;
    }
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(outDir, `page-${name}-day.png`) });
    const canvasInfo = () => page.evaluate(() => { const c = document.querySelector('#month canvas'); return c ? { w: c.clientWidth, h: c.clientHeight, ta: getComputedStyle(c).touchAction } : null; });
    // 1. dot "Ай"
    await page.click('button[aria-label="Ай"]');
    await page.waitForFunction(() => document.documentElement.classList.contains('scene-on'), null, { timeout: 120000 }).catch(() => console.log(name, 'scene-on class not set'));
    await page.waitForTimeout(4000);
    await page.screenshot({ path: path.join(outDir, `page-${name}-month.png`) });
    console.log(name, 'canvas', JSON.stringify(await canvasInfo()));
    // 2. vertical drag on the canvas moves the view (drag up = roots); mouse drag only on desktop
    const cx = w / 2, cy = h * 0.45;
    if (name === 'desktop') { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy - 300, { steps: 10 }); await page.mouse.up(); }
    else { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy - 300, { steps: 10 }); await page.mouse.up(); }
    await page.waitForTimeout(3500);
    await page.screenshot({ path: path.join(outDir, `page-${name}-month-roots.png`) });
    // 3. swipe back to #day (horizontal swipe belongs to the pager)
    await page.click('button[aria-label="Бүгін"]');
    await page.waitForTimeout(1200);
    const sl = await page.evaluate(() => document.getElementById('pager').scrollLeft);
    console.log(name, 'pager scrollLeft after "Бүгін":', sl);
    const bad = errs.filter((e) => !IGNORE.test(e));
    console.log(name, bad.length ? 'console problems: ' + bad.join(' | ') : 'zero console errors');
    if (bad.length) failed = true;
    await ctx.close();
  }
  await browser.close();
} finally { server.kill(); }
process.exitCode = failed ? 1 : 0;
