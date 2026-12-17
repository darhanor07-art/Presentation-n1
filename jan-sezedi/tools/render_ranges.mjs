// node tools/render_ranges.mjs <outPrefix> a-b [a-b...]  -> out/<prefix>_<a>.mp4 per range (muted, no captions)
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { selectComposition, renderMedia } from '@remotion/renderer';
import { browserExecutable, chromiumOptions } from './browser.mjs';
const [prefix, ...ranges] = process.argv.slice(2);
const root = path.resolve(import.meta.dirname, '..');
const serveUrl = await bundle({ entryPoint: path.join(root, 'src/index.ts') });
const inputProps = { noAudio: true, noCaptions: true, look: 'base' };
const composition = await selectComposition({ serveUrl, id: 'Film', inputProps, browserExecutable, chromiumOptions });
for (const r of ranges) {
  const [a, b] = r.split('-').map(Number);
  const outputLocation = path.join(root, 'out', `${prefix}_${a}.mp4`); const t0 = Date.now();
  await renderMedia({ serveUrl, composition, codec: 'h264', crf: 17, frameRange: [a, b], outputLocation, inputProps, muted: true, browserExecutable, chromiumOptions, concurrency: Number(process.env.CONC || 4), timeoutInMilliseconds: 180000 });
  const dt = (Date.now() - t0) / 1000; console.log('wrote', outputLocation, `${dt.toFixed(1)} s for ${b - a + 1} frames = ${(dt / (b - a + 1)).toFixed(2)} s/frame`);
}
