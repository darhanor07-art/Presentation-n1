// Playwright check for the 3D scene sandbox: screenshots at 1280x800 and 390x844, growth 0 / 1, several scroll values.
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
const outDir = path.join(here, 'out');
fs.mkdirSync(outDir, { recursive: true });
const arg = (n, d) => (process.argv.find((a) => a.startsWith('--' + n + '=')) || '').split('=')[1] || d;
const quality = arg('quality', 'high');
const only = arg('only', '');
const PORT = +arg('port', 8766);
const LEFT = +arg('left', 0); // desktop: CSS px covered by the UI column (setFrame)
const S_LIST = (arg('s', '0,0.17,0.38,0.58,0.8,1')).split(',').map(Number);
const GROWTHS = (arg('g', '0,1')).split(',').map(Number);
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

const server = spawn('python3', ['-m', 'http.server', String(PORT), '-d', root], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
let failed = false;
try {
  const browser = await chromium.launch({ args: ARGS });
  const sizes = [['desktop', 1280, 800], ['phone', 390, 844]].filter((s) => !only || s[0] === only);
  for (const [name, w, h] of sizes) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
    await page.goto(`http://localhost:${PORT}/tests/scene-sandbox.html?nopanel&quality=${quality}` + (name === 'desktop' && LEFT ? `&left=${LEFT}` : ''));
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
    const info = await page.evaluate(() => ({ status: window.__scene.status, stats: window.__scene.stats() }));
    console.log(name, 'status', JSON.stringify(info.status), 'tier', info.stats.tier);
    for (const g of GROWTHS) {
      for (const s of S_LIST) {
        await page.evaluate(([g, s]) => { window.__setAll(g); window.__setS(s); window.__scene.settle(3); }, [g, s]);
        await page.waitForTimeout(150);
        const file = path.join(outDir, `scene-${name}-g${g}-s${String(s).replace('.', '')}.png`);
        await page.screenshot({ path: file });
        const st = await page.evaluate(() => window.__scene.stats());
        console.log('  shot', path.basename(file), 'calls', st.calls, 'tris', st.triangles);
      }
    }
    if (name === 'desktop') {
      // behaviours: health, labels, pulses, focus, tier switch, dispose
      await page.evaluate(() => { window.__setAll(0.7); window.__scene.setHealth(Object.fromEntries(['quran','kitap','kitap2','rnk','jawshan','tawhid','oraza','tahajjud','duha','sunnah','qaza','tarawih','salawat','names99'].map((k) => [k, 0.1]))); window.__setS(0.17); window.__scene.settle(3); });
      await page.screenshot({ path: path.join(outDir, 'scene-desktop-health.png') });
      await page.evaluate(() => { window.__scene.setHealth(Object.fromEntries(['quran','kitap','kitap2','rnk','jawshan','tawhid','oraza','tahajjud','duha','sunnah','qaza','tarawih','salawat','names99'].map((k) => [k, 1]))); window.__setS(0.58); document.getElementById('labels').click(); window.__scene.settle(3); });
      await page.screenshot({ path: path.join(outDir, 'scene-desktop-labels.png') });
      const labelCount = await page.evaluate(() => document.querySelectorAll('.lbl').length);
      console.log('  labels rendered:', labelCount);
      await page.evaluate(() => document.getElementById('labels').click());
      for (const part of ['taproot', 'laterals', 'fronds', 'dry', 'armor', 'flowers', 'dates', 'sky']) {
        await page.evaluate((p) => { window.__scene.focus(p); window.__scene.settle(3.5); }, part);
        await page.screenshot({ path: path.join(outDir, `scene-focus-${part}.png`) });
      }
      await page.evaluate(() => { window.__scene.focus(null); window.__setS(0.8); window.__scene.settle(3); window.__scene.pulse('quran'); window.__scene.pulse('kitap'); window.__scene.settle(0.5); });
      await page.screenshot({ path: path.join(outDir, 'scene-desktop-pulse.png') });
      await page.evaluate(() => { for (const k of ['quran','kitap','kitap2','rnk','jawshan','tawhid','oraza','tahajjud','duha','sunnah','qaza','tarawih','salawat','names99']) window.__scene.pulse(k); window.__scene.setMoonDay(15); window.__scene.setTier('low'); window.__scene.setTier('min'); window.__scene.setTier('high'); window.__scene.settle(2); });
      await page.screenshot({ path: path.join(outDir, 'scene-desktop-fullmoon.png') });
      // dry frond fall animation: qaza 0 -> 0.5 and capture mid-fall
      await page.evaluate(() => { window.__scene.setGrowth({ qaza: 0 }); window.__scene.settle(1); window.__setS(0.2); window.__scene.setGrowth({ qaza: 0.4 }); window.__scene.settle(1.4); });
      await page.screenshot({ path: path.join(outDir, 'scene-desktop-dryfall.png') });
    }
    // frame time: animate for ~3 s at the full-view keyframe
    await page.evaluate(() => { window.__setAll(1); window.__setS(0.58); window.__scene.settle(3); });
    const ft = await page.evaluate(() => new Promise((res) => {
      let n = 0, t0 = performance.now(); const times = [];
      let last = t0;
      (function f(now) { times.push(now - last); last = now; if (++n < 60) requestAnimationFrame(f); else res(times.slice(5)); })(t0);
    }));
    const avg = ft.reduce((a, b) => a + b, 0) / ft.length;
    console.log(`  ${name}: average frame time ${avg.toFixed(1)} ms (${(1000 / avg).toFixed(1)} fps, software GL)`);
    const real = errs.filter((e) => !/GPU stall|swiftshader|Automatic fallback to software WebGL/i.test(e));
    if (real.length) { failed = true; console.error(`  ${name}: ${real.length} console problems:\n   ` + real.slice(0, 10).join('\n   ')); }
    else console.log(`  ${name}: zero console errors`);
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
    const st = await page.evaluate(() => window.__scene.status);
    console.log('placeholder run status', JSON.stringify(st));
    for (const [g, s] of [[1, 0.17], [1, 0.58], [1, 0.8]]) {
      await page.evaluate(([g, s]) => { window.__setAll(g); window.__setS(s); window.__scene.settle(3); }, [g, s]);
      await page.screenshot({ path: path.join(outDir, `scene-placeholder-g${g}-s${String(s).replace('.', '')}.png`) });
    }
    await page.evaluate(() => window.__scene.dispose());
    console.log(errs.length ? 'placeholder run problems: ' + errs.join(' | ') : '  placeholder run: zero console errors, dispose ok');
    if (errs.length) failed = true;
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
process.exitCode = failed ? 1 : 0;
