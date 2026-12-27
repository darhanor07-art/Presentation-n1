// A small fast film at true speed into out/preview/<name>.mp4:
//   node tools/preview.mjs [--from 0 --to 2172] [--step 2] [--size 270x480] [--audio file] [--out preview] [--seg id]
import { writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { TL, args, bundleFrames, launch, openPage, outDir } from './lib.mjs';

const a = args(process.argv.slice(2), []);
const from = Number(a.from ?? 0), to = Number(a.to ?? TL.frames), step = Number(a.step ?? 2), name = a.out ?? 'preview';
const [w, h] = (a.size ?? '270x480').split('x').map(Number);
const opts = { w, h, scale: 1, samples: 2, quality: 0.85 };
const dir = outDir(path.join('preview', name + '_frames')); rmSync(dir, { recursive: true, force: true }); outDir(path.join('preview', name + '_frames'));
const frames = []; for (let F = from; F < to; F += step) frames.push(F);
const script = await bundleFrames(frames, a.seg);
let browser = null, page = null, used = 0, n = 0, failed = 0;
const t0 = Date.now();
for (const F of frames) {
  try {
    if (!page || used >= 300) { await browser?.close(); browser = await launch(); page = await openPage(browser, script); used = 0; }
    const b64 = await page.evaluate(([F, o, s]) => window.kamp.frame(F, o, s), [F, opts, a.seg]);
    writeFileSync(path.join(dir, String(n++).padStart(6, '0') + '.jpg'), Buffer.from(b64, 'base64')); used++;
    if (n % 50 === 0) console.log(`${F}  ${((Date.now() - t0) / 1000 / n).toFixed(2)} s/frame`);
  } catch (e) { console.error(`frame ${F}: ${String(e.message).split('\n')[0]}`); page = null; if (++failed > 5) break; }
}
await browser?.close();
if (!n) { console.error('nothing rendered'); process.exit(1); }
const out = path.join(outDir('preview'), name + '.mp4');
const audio = a.audio ? ['-ss', String(from / TL.fps), '-i', a.audio] : [];
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(TL.fps / step), '-i', path.join(dir, '%06d.jpg'), ...audio,
  '-r', String(TL.fps), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', ...(a.audio ? ['-c:a', 'aac', '-shortest'] : []), out], { stdio: 'inherit' });
if (r.status !== 0) process.exit(1);
console.log(`${out}  (${n} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(failed ? 1 : 0);
