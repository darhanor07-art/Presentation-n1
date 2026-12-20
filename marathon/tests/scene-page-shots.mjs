// Integrated page screenshots (index.html + 3D scene): top / today / tree / stats at 1280x800 and 390x844.
//   node marathon/tests/scene-page-shots.mjs  -> marathon/tests/out/page-*.png
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { routeThree } from './cdn-route.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, 'out');
fs.mkdirSync(outDir, { recursive: true });
const PORT = 8769;
const server = spawn('python3', ['-m', 'http.server', String(PORT), '-d', path.join(here, '..')], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
let failed = false;
try {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [name, w, h] of [['desktop', 1280, 800], ['phone', 390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await routeThree(page);
    const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.addInitScript(() => { globalThis.__MARATHON_TODAY = '2026-12-20'; });
    await page.goto(`http://localhost:${PORT}/index.html`);
    await page.waitForFunction(() => document.documentElement.classList.contains('scene-on'), null, { timeout: 120000 }).catch(() => console.log(name, 'scene-on class not set'));
    for (const id of ['top', 'today', 'tree', 'stats']) {
      await page.evaluate((id) => document.getElementById(id).scrollIntoView({ block: id === 'top' ? 'start' : 'center' }), id);
      await page.waitForTimeout(3500);
      const file = path.join(outDir, `page-${name}-${id}.png`);
      await page.screenshot({ path: file });
      console.log('shot', path.basename(file));
    }
    const bad = errs.filter((e) => !/GPU stall|swiftshader/i.test(e));
    console.log(name, bad.length ? 'console problems: ' + bad.join(' | ') : 'zero console errors');
    if (bad.length) failed = true;
    await ctx.close();
  }
  await browser.close();
} finally { server.kill(); }
process.exitCode = failed ? 1 : 0;
