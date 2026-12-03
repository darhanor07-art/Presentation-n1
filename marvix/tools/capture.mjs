// marvix/tools/capture.mjs — deterministic frame capture of an MX page (seek-based, no real time involved).
//   NODE_PATH=/opt/node-tools/node_modules node marvix/tools/capture.mjs <page.html> <outDir> --fps 60 --dur 6350 [--w 1080 --h 1920] [--frames-width 540]
// Opens file://<page>?capture=1 at w x h (DSF 1), awaits MX.ready, then for each frame: MX.seek(i*1000/fps), 2 rAFs, PNG screenshot
// -> <outDir>/frames/0001.png... + frames.json {fps,count,start,width,height}; encodes <outDir>/clone.mp4 (libx264 yuv420p crf 14, always full-res).
// --frames-width N: the PNGs in frames/ are downscaled (lanczos) to N px wide (e.g. 540 for compare.ts) while the mp4 keeps w x h.
// outDir/frames, outDir/clone.mp4 and the temp full-res dir are removed first (clean overwrite; other files in outDir are kept).
import { createRequire } from 'module';
import { spawnSync } from 'child_process';
import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(process.env.NODE_PATH || '/opt/node-tools/node_modules', 'playwright'))); }

const argv = process.argv.slice(2), pos = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const [page, outDir] = pos;
if (!page || !outDir) { console.error('usage: capture.mjs <page.html> <outDir> --fps 60 --dur <ms> [--w 1080 --h 1920]'); process.exit(1); }
const fps = +arg('fps', 60), dur = +arg('dur', 0), W = +arg('w', 1080), H = +arg('h', 1920);
const FW = +arg('frames-width', 0), frames = path.join(outDir, 'frames'), full = FW && FW !== W ? path.join(outDir, '.full') : frames;
for (const d of [frames, path.join(outDir, '.full')]) fs.rmSync(d, { recursive: true, force: true });
fs.rmSync(path.join(outDir, 'clone.mp4'), { force: true }); fs.mkdirSync(full, { recursive: true });

const browser = await chromium.launch({ args: ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb'] });
const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file://' + path.resolve(page) + '?capture=1');
await p.evaluate(() => window.MX.ready);
const D = dur || await p.evaluate(() => window.MX.duration);
const N = Math.round(D * fps / 1000);
for (let i = 0; i < N; i++) {
  await p.evaluate(ms => { window.MX.seek(ms); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, i * 1000 / fps);
  await p.screenshot({ path: path.join(full, String(i + 1).padStart(4, '0') + '.png'), type: 'png' });
  if (i % 60 === 0) process.stdout.write('.');
}
await browser.close();
const mp4 = path.join(outDir, 'clone.mp4'), fwH = FW ? Math.round(H * FW / W) : H;
if (full !== frames) {
  fs.mkdirSync(frames, { recursive: true });
  const s = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', path.join(full, '%04d.png'), '-vf', `scale=${FW}:${fwH}:flags=lanczos`, path.join(frames, '%04d.png')], { stdio: 'inherit' });
  if (s.status) process.exit(s.status);
}
fs.writeFileSync(path.join(frames, 'frames.json'), JSON.stringify({ fps, count: N, start: 0, width: FW || W, height: fwH }));
const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', path.join(full, '%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '14', '-preset', 'medium', '-r', String(fps), '-movflags', '+faststart', mp4], { stdio: 'inherit' });
if (full !== frames) fs.rmSync(full, { recursive: true, force: true });
console.log(`\n${mp4}: ${N} frames @${fps} fps; page errors: ${errs.slice(0, 5).join(' | ') || 'none'}`);
process.exit(r.status || 0);
