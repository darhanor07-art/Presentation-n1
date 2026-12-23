// Final frames.  node tools/render.mjs s05 [s06 ...] [--from 0 --to 100] [--force] [--scale 0.8] [--samples 4]
// 1920x1080 into out/frames/<seg>/%05d.jpg; frames that exist are skipped, so a restart loses nothing.
import { writeFileSync, renameSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, SEGS, SETS, args, bundle, launch, openPage, outDir, allItemFiles, itemFiles } from './lib.mjs';

const a = args(process.argv.slice(2), ['force', 'time']);
const timeline = JSON.parse(readFileSync(path.join(ROOT, 'src/timeline.json'), 'utf8'));
const segs = a._.length ? a._ : SEGS;
const opts = { w: 1920, h: 1080, scale: Number(a.scale ?? 0.8), samples: Number(a.samples ?? 4), time: !!a.time };

const demo = segs.includes('demo');      // the harness's own test segment (give --to)
const script = await bundle({ segs, sets: demo ? ['demo', ...SETS] : SETS, itemFiles: [...allItemFiles(), ...(demo ? itemFiles(['demoBlock']) : [])], hero: true, overlay: true });
let browser = null, page = null, used = 0, failed = 0;
const fresh = async () => { await browser?.close(); browser = await launch(); page = await openPage(browser, script); used = 0; };
try {
  for (const id of segs) {
    const seg = timeline.segments.find(s => s.id === id) ?? (id === 'demo' ? { id, frames: Number(a.to ?? 30) } : null);
    if (!seg) { console.error(`no segment ${id} in timeline.json`); failed++; continue; }
    const dir = outDir(path.join('frames', id)), from = Number(a.from ?? 0), to = Math.min(seg.frames, Number(a.to ?? seg.frames));
    const todo = []; for (let f = from; f < to; f++) if (a.force || !existsSync(path.join(dir, String(f).padStart(5, '0') + '.jpg'))) todo.push(f);
    console.log(`${id}: ${todo.length} of ${to - from} frames to render`);
    const t0 = Date.now(); let n = 0;
    try {
      for (const f of todo) {
        if (!page || used >= 150) await fresh();
        const b64 = await page.evaluate(([id, f, o]) => window.kamp.frame(id, f, o), [id, f, opts]);
        const file = path.join(dir, String(f).padStart(5, '0') + '.jpg');
        writeFileSync(file + '.part', Buffer.from(b64, 'base64')); renameSync(file + '.part', file);
        used++; n++;
        if (n % 10 === 0 || n === todo.length) console.log(`${id} ${f + 1}/${seg.frames}  ${((Date.now() - t0) / 1000 / n).toFixed(2)} s/frame`);
      }
    } catch (e) { console.error(`${id} stopped: ${String(e.message).split('\n').slice(0, 8).join('\n')}`); failed++; page = null; }
    if (a.time && page) console.log(await page.evaluate(() => window.kamp.times));
  }
} finally { await browser?.close(); }
process.exit(failed ? 1 : 0);
