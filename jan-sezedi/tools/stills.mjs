// node tools/stills.mjs <prefix> <frame> [frame...]  -> out/stills/<prefix>_<frame>.jpg (bundles once)
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { selectComposition, renderStill } from '@remotion/renderer';
import { browserExecutable, chromiumOptions } from './browser.mjs';

const [prefix, ...frames] = process.argv.slice(2);
const root = path.resolve(import.meta.dirname, '..');
const serveUrl = await bundle({ entryPoint: path.join(root, 'src/index.ts') });
const inputProps = { noAudio: true, noCaptions: process.env.CAPTIONS !== '1', ...(process.env.PROPS ? JSON.parse(process.env.PROPS) : {}) };
const composition = await selectComposition({ serveUrl, id: process.env.COMP || 'Film', inputProps, browserExecutable, chromiumOptions });
for (const f of frames) {
  const output = path.join(root, 'out/stills', `${prefix}_${f}.jpg`);
  await renderStill({ serveUrl, composition, frame: Number(f), output, inputProps, imageFormat: 'jpeg', jpegQuality: 88, browserExecutable, chromiumOptions, timeoutInMilliseconds: 300000 });
  console.log('wrote', output);
}
