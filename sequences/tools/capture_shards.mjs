// Parallel deterministic capture (same contract as marvix/tools/capture.mjs, sharded over N browsers; JPEG frames).
//   NODE_PATH=/opt/node-tools/node_modules node sequences/tools/capture_shards.mjs <outDir> [--fps 30] [--shards 4] [--page <html, default ../grade10/index.html>]
// then: ffmpeg -framerate 30 -i <outDir>/%05d.jpg -c:v libx264 -crf 26 -pix_fmt yuv420p -movflags +faststart sequences/preview.mp4
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(process.env.NODE_PATH || '/opt/node-tools/node_modules', 'playwright'))); }
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
const out = path.resolve(a[0]), fps = +arg('fps', 30), SH = +arg('shards', 4);
fs.mkdirSync(out, { recursive: true });
const page = 'file://' + path.resolve(arg('page', path.resolve(path.dirname(new URL(import.meta.url).pathname), '../grade10/index.html'))) + '?capture=1';
const b0 = await chromium.launch(); const p0 = await b0.newPage(); await p0.goto(page); await p0.evaluate(() => MX.ready);
const D = await p0.evaluate(() => MX.duration); await b0.close();
const N = Math.round(D * fps / 1000); console.log('frames', N);
await Promise.all([...Array(SH).keys()].map(async s => {
  const b = await chromium.launch({ args: ['--font-render-hinting=none', '--force-color-profile=srgb'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await p.goto(page); await p.evaluate(() => MX.ready);
  for (let i = s; i < N; i += SH) {
    await p.evaluate(ms => { MX.seek(ms); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, i * 1000 / fps);
    await p.screenshot({ path: path.join(out, String(i + 1).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
  }
  await b.close();
}));
console.log('done');
