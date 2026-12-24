// A small fast film of everything (or some segments): 640x360, every third frame, no depth of field -> out/preview.mp4 at true speed.
//   node tools/preview.mjs [s01 s02 ...] [--step 3] [--size 640x360] [--out preview] [--loop 2]
import { writeFileSync, existsSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT, SEGS, SETS, TL, args, bundle, launch, openPage, outDir, allItemFiles } from './lib.mjs';

const a = args(process.argv.slice(2), []);
const want = a._.length ? a._ : SEGS;
const segs = want.filter(s => existsSync(path.join(ROOT, 'src/seg', s + '.ts')));
if (segs.length < want.length) console.error('left out (no file): ' + want.filter(s => !segs.includes(s)).join(' '));
const step = Number(a.step ?? 3), [w, h] = (a.size ?? '640x360').split('x').map(Number);
const opts = { w, h, scale: 1, samples: 2, dof: false, quality: 0.85 };
const tag = 'preview_' + (a.out ?? 'all'); const dir = outDir(tag); rmSync(dir, { recursive: true, force: true }); outDir(tag);

const script = await bundle({ segs, sets: SETS, itemFiles: allItemFiles(), hero: true, overlay: true });
let browser = null, page = null, n = 0, used = 0;
const t0 = Date.now();
try {
  for (const id of segs) {
    const seg = TL.segments.find(s => s.id === id);
    try {
      for (let f = 0; f < seg.A + (a.loop ? seg.L * Number(a.loop) : seg.L); f += step) {
        if (!page || used >= 200) { await browser?.close(); browser = await launch(); page = await openPage(browser, script); used = 0; }
        const b64 = await page.evaluate(([id, f, o]) => window.kamp.frame(id, f, o), [id, f < seg.A ? f : seg.A + (f - seg.A) % seg.L, opts]);
        writeFileSync(path.join(dir, String(n++).padStart(6, '0') + '.jpg'), Buffer.from(b64, 'base64')); used++;
      }
      console.log(`${id} done (${n} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    } catch (e) { console.error(`${id} stopped: ${String(e.message).split('\n').slice(0, 8).join('\n')}`); page = null; }
  }
} finally { await browser?.close(); }
if (!n) { console.error('nothing rendered'); process.exit(1); }
const out = path.join(outDir(''), (a.out ?? 'preview') + '.mp4');
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(30 / step), '-i', path.join(dir, '%06d.jpg'), '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', out], { stdio: 'inherit' });
if (r.status !== 0) process.exit(1);
console.log(out);
