// Final frames into out/frames/%05d.jpg (frame number = film frame). Existing files are skipped, so a restart loses nothing.
//   node tools/render.mjs [--from 0 --to 2172] [--part 1/3] [--scale .85] [--samples 4] [--size 1080x1920] [--force] [--time] [--seg id]
import { writeFileSync, renameSync, existsSync } from 'node:fs';
import path from 'node:path';
import { TL, args, bundleFrames, launch, openPage, outDir } from './lib.mjs';

const a = args(process.argv.slice(2), ['force', 'time']);
const [w, h] = (a.size ?? '1080x1920').split('x').map(Number);
const opts = { w, h, scale: Number(a.scale ?? 0.85), samples: Number(a.samples ?? 4), time: !!a.time };
let from = Number(a.from ?? 0), to = Number(a.to ?? TL.frames);
if (a.part) {          // contiguous blocks, so that each process keeps its caches warm
  const [i, n] = a.part.split('/').map(Number), len = to - from;
  [from, to] = [from + Math.floor(len * (i - 1) / n), from + Math.floor(len * i / n)];
}
const dir = outDir('frames'), file = F => path.join(dir, String(F).padStart(5, '0') + '.jpg');
const todo = []; for (let F = from; F < to; F++) if (a.force || !existsSync(file(F))) todo.push(F);
console.log(`frames ${from}-${to - 1}: ${todo.length} to render`);
if (!todo.length) process.exit(0);
const script = await bundleFrames(todo, a.seg);
let browser = null, page = null, used = 0, failed = 0, n = 0;
const t0 = Date.now();
for (const F of todo) {
  for (let tries = 0; tries < 2; tries++) {
    try {
      if (!page || used >= 150) { await browser?.close(); browser = await launch(); page = await openPage(browser, script); used = 0; }
      const b64 = await page.evaluate(([F, o, s]) => window.kamp.frame(F, o, s), [F, opts, a.seg]);
      writeFileSync(file(F) + '.part', Buffer.from(b64, 'base64')); renameSync(file(F) + '.part', file(F));
      used++; break;
    } catch (e) { console.error(`frame ${F}: ${String(e.message).split('\n').slice(0, 6).join('\n')}`); page = null; if (tries) failed++; }
  }
  if (++n % 20 === 0 || n === todo.length) console.log(`${F}  (${n}/${todo.length})  ${((Date.now() - t0) / 1000 / n).toFixed(2)} s/frame`);
}
if (a.time && page) console.log(await page.evaluate(() => window.kamp.times));
await browser?.close();
if (failed) console.error(`${failed} frame(s) failed`);
process.exit(failed ? 1 : 0);
