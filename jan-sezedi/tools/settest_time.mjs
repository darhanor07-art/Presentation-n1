// node tools/settest_time.mjs [view] [frames] -> per-frame render cost of a set view (frames t, t+1/30, ...): the first frame carries the texture build
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { bundle } from '@remotion/bundler';
import { selectComposition, renderFrames } from '@remotion/renderer';
import { browserExecutable, chromiumOptions } from './browser.mjs';

const root = path.resolve(import.meta.dirname, '..');
const VIEWS = {
  wide: { cam: [-2.0, 1.3, -3.0], look: [-6.8, 1.0, -13.5], fov: 66, t: 9.5, set: 'street', pal: 'night' },
  high: { cam: [3, 9, 6], look: [-3, 0, -14], fov: 60, t: 20, set: 'street', pal: 'strobe' },
  down: { cam: [0.5, 1.4, 10], look: [0, 2, -60], fov: 60, t: 9.5, set: 'street', pal: 'night' },
  corridor: { cam: [400, 1.5, 2.5], look: [400, 1.35, -20], fov: 62, t: 51, set: 'corridor', pal: 'corridor' },
};
const [name = 'wide', n = '12'] = process.argv.slice(2);
const inputProps = { ...VIEWS[name], ...(process.env.PROPS ? JSON.parse(process.env.PROPS) : {}) };
const serveUrl = await bundle({ entryPoint: path.join(root, 'src/settest-index.ts') });
const composition = await selectComposition({ serveUrl, id: 'SetTest', inputProps, browserExecutable, chromiumOptions });
const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'settest-'));
const stamps = []; const t0 = Date.now();
await renderFrames({ serveUrl, composition, inputProps, outputDir, imageFormat: 'jpeg', jpegQuality: 80, frameRange: [0, Number(n) - 1], concurrency: 1, browserExecutable, chromiumOptions, timeoutInMilliseconds: 600000, onStart: () => {}, onFrameUpdate: () => stamps.push(Date.now() - t0) });
const d = stamps.map((s, i) => (i ? s - stamps[i - 1] : s));
console.log(name, 'frames', n, 'first', d[0], 'ms; later frames (ms):', d.slice(1).join(' '), '; mean of later', Math.round(d.slice(1).reduce((a, b) => a + b, 0) / Math.max(1, d.length - 1)), 'ms');
fs.rmSync(outputDir, { recursive: true, force: true });
