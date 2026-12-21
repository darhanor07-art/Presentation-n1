// Playwright check for the 3D scene sandbox: screenshots at 1280x800 and 390x844, growth 0 / 1, view 0 / .5 / 1,
// a focus shot per part, setActive(false) => no frames, gestures, zero console errors.
//   node marathon/tests/scene-shots.mjs [--quality=high|low] [--only=desktop|phone]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const outDir = path.join(here, 'out', 'scene');
fs.mkdirSync(outDir, { recursive: true });
const arg = (n, d) => (process.argv.find((a) => a.startsWith('--' + n + '=')) || '').split('=')[1] || d;
const quality = arg('quality', 'high');
const only = arg('only', '');
const PORT = +arg('port', 8766);
const V_LIST = arg('v', '0,0.5,1').split(',').map(Number);
const GROWTHS = arg('g', '0,1').split(',').map(Number);
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const PARTS = ['taproot', 'laterals', 'fronds', 'dry', 'armor', 'flowers', 'dates', 'sky'];

const server = spawn('python3', ['-m', 'http.server', String(PORT), '-d', root], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
let failed = false;
const check = (ok, msg) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed = true; };
try {
  const browser = await chromium.launch({ args: ARGS });
  const sizes = [['desktop', 1280, 800], ['phone', 390, 844]].filter((s) => !only || s[0] === only);
  for (const [name, w, h] of sizes) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
    await page.goto(`http://localhost:${PORT}/tests/scene-sandbox.html?nopanel&inactive&quality=${quality}`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
    const info = await page.evaluate(() => ({ status: window.__scene.status, stats: window.__scene.stats() }));
    console.log(name, 'status', JSON.stringify(info.status), 'tier', info.stats.tier);

    // 1. inactive => nothing renders
    const f0 = (await page.evaluate(() => window.__scene.stats())).frames;
    await page.evaluate(() => { window.__scene.setGrowth({ quran: 0.5 }); window.__scene.setView(0.2); window.__scene.focus('dates'); window.__scene.focus(null); });
    await page.waitForTimeout(1500);
    const f1 = (await page.evaluate(() => window.__scene.stats())).frames;
    check(f1 === f0, `inactive: frames ${f0} -> ${f1} after 1.5 s (state changes included)`);
    await page.evaluate(() => { window.__scene.setView(0.5); window.__scene.setActive(true); });
    const f2 = (await page.evaluate(() => window.__scene.stats())).frames;
    check(f2 >= f1 + 1, `setActive(true) renders immediately: ${f1} -> ${f2}`);
    await page.waitForTimeout(1000);
    const f3 = (await page.evaluate(() => window.__scene.stats())).frames;
    check(f3 > f2, `active loop renders: ${f2} -> ${f3} in 1 s`);
    await page.evaluate(() => window.__scene.setActive(false));
    const f4 = (await page.evaluate(() => window.__scene.stats())).frames;
    await page.waitForTimeout(1200);
    const f5 = (await page.evaluate(() => window.__scene.stats())).frames;
    check(f5 === f4, `setActive(false): frames ${f4} -> ${f5} after 1.2 s`);
    await page.evaluate(() => window.__scene.setActive(true));

    // 2. shots
    for (const g of GROWTHS) {
      for (const v of V_LIST) {
        await page.evaluate(([g, v]) => { window.__setAll(g); window.__setView(v); window.__scene.settle(4); }, [g, v]);
        await page.waitForTimeout(150);
        const file = path.join(outDir, `scene-${name}-g${g}-v${String(v).replace('.', '')}.png`);
        await page.screenshot({ path: file });
        const st = await page.evaluate(() => window.__scene.stats());
        console.log('  shot', path.basename(file), 'calls', st.calls, 'tris', st.triangles);
      }
    }
    // 3. gestures (mouse on desktop; touch-style pointer events on phone)
    await page.evaluate(() => { window.__setAll(1); window.__setView(0.5); window.__scene.settle(3); });
    const cx = w / 2, cy = h / 2;
    const read = () => page.evaluate(() => { const s = window.__scene.stats(); return { view: s.view, yaw: s.yaw }; });
    if (name === 'desktop') {
      await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy - 200, { steps: 8 }); await page.mouse.up();
      const a = await read();
      check(a.view > 0.7, `mouse drag up moves toward roots: view ${a.view.toFixed(2)}`);
      await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 300, cy, { steps: 8 }); await page.mouse.up();
      const b = await read();
      check(Math.abs(b.yaw) > 0.2 && Math.abs(b.yaw) <= 0.7, `mouse drag sideways changes yaw: ${(b.yaw * 57.3).toFixed(0)} deg`);
      await page.evaluate(() => window.__scene.settle(1));
      await page.screenshot({ path: path.join(outDir, 'scene-desktop-yaw.png') });
      await page.mouse.move(cx, cy); await page.mouse.wheel(0, -2000);
      await page.waitForTimeout(100);
      const c = await read();
      check(c.view < 0.2, `wheel up moves toward crown: view ${c.view.toFixed(2)}`);
      await page.mouse.dblclick(cx, cy);
      await page.evaluate(() => window.__scene.settle(3));
      const d = await read();
      check(Math.abs(d.view - 0.5) < 0.02 && Math.abs(d.yaw) < 0.05, `double click resets: view ${d.view.toFixed(2)} yaw ${d.yaw.toFixed(3)}`);
    }
    // turntable: after 3 s idle the yaw sways (only when motion is not reduced)
    await page.evaluate(() => window.__scene.setView(0.5));
    await page.waitForTimeout(3500);
    const y1 = (await read()).yaw;
    await page.waitForTimeout(3000);
    const y2 = (await read()).yaw;
    check(Math.abs(y2 - y1) > 0.01 || Math.abs(y2) > 0.01, `turntable sways when idle: ${(y1 * 57.3).toFixed(1)} -> ${(y2 * 57.3).toFixed(1)} deg`);
    check(Math.abs(y2) < 0.95, 'turntable stays within the front arc');

    // 4. one focus shot per part + health + pulses
    await page.evaluate(() => { window.__setAll(0.8); window.__setView(0.5); });
    for (const part of PARTS) {
      await page.evaluate((p) => { window.__scene.focus(p); window.__scene.settle(3.5); }, part);
      await page.screenshot({ path: path.join(outDir, `scene-${name}-focus-${part}.png`) });
    }
    await page.evaluate(() => { window.__scene.focus(null); window.__scene.settle(3); });
    if (name === 'desktop') {
      const KEYS = ['quran','kitap','kitap2','rnk','jawshan','tawhid','oraza','tahajjud','duha','sunnah','qaza','tarawih','salawat','names99'];
      await page.evaluate((K) => { window.__scene.setHealth(Object.fromEntries(K.map((k) => [k, 0.1]))); window.__setView(0.3); window.__scene.settle(3); }, KEYS);
      await page.screenshot({ path: path.join(outDir, 'scene-desktop-health.png') });
      await page.evaluate((K) => { window.__scene.setHealth(Object.fromEntries(K.map((k) => [k, 1]))); window.__setView(0.5); for (const k of K) window.__scene.pulse(k); window.__scene.setMoonDay(15); window.__scene.setTier('low'); window.__scene.setTier('min'); window.__scene.setTier('high'); window.__scene.settle(2); }, KEYS);
      await page.screenshot({ path: path.join(outDir, 'scene-desktop-fullmoon.png') });
    }
    // frame time at the full view
    await page.evaluate(() => { window.__setAll(1); window.__setView(0.5); window.__scene.settle(3); });
    const ft = await page.evaluate(() => new Promise((res) => {
      let n = 0, t0 = performance.now(); const times = [];
      let last = t0;
      (function f(now) { times.push(now - last); last = now; if (++n < 60) requestAnimationFrame(f); else res(times.slice(5)); })(t0);
    }));
    const avg = ft.reduce((a, b) => a + b, 0) / ft.length;
    console.log(`  ${name}: average frame time ${avg.toFixed(1)} ms (${(1000 / avg).toFixed(1)} fps, software GL)`);
    const real = errs.filter((e) => !/GPU stall|swiftshader|Automatic fallback to software WebGL/i.test(e));
    check(real.length === 0, `${name}: console errors ${real.length}` + (real.length ? '\n   ' + real.slice(0, 10).join('\n   ') : ''));
    await page.close();
  }
  // placeholder path: block the asset requests, the scene must still run (procedural palm)
  if (!only || only === 'desktop') {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
    await page.route('**/assets/palm.*', (r) => r.fulfill({ status: 404, body: 'nope' }));
    await page.goto(`http://localhost:${PORT}/tests/scene-sandbox.html?nopanel&quality=${quality}`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
    console.log('placeholder run status', JSON.stringify(await page.evaluate(() => window.__scene.status)));
    for (const [g, v] of [[1, 0], [1, 0.5], [1, 1]]) {
      await page.evaluate(([g, v]) => { window.__setAll(g); window.__setView(v); window.__scene.settle(3); }, [g, v]);
      await page.screenshot({ path: path.join(outDir, `scene-placeholder-g${g}-v${String(v).replace('.', '')}.png`) });
    }
    await page.evaluate(() => window.__scene.dispose());
    check(errs.length === 0, 'placeholder run: zero console errors, dispose ok' + (errs.length ? ' ' + errs.join(' | ') : ''));
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
process.exitCode = failed ? 1 : 0;
