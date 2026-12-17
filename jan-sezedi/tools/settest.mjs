// node tools/settest.mjs [view ...]  -> out/stills/set_<view>.jpg (bundles src/settest-index.ts once)
// views: wide facade down high shops soul dawn corridor (default: all). Extras (named, not in the default set): porch police amb lada sky back predawn
//   dawn2 lamp soul2 bus tower shops2 shops3 clouds plates corr3 corr2 ninth arrive1 arrive2 arrive3. A JSON object is also a view:
//   node tools/settest.mjs '{"cam":[0,1.4,5],"look":[0,2,-30],"fov":60,"t":20,"set":"street","pal":"strobe"}' (-> set_custom.jpg), and
//   '{"sheet":["asphalt","panelA",...]}' renders a texture sheet. PROPS='{"cars":false,"mirror":false,"shadows":false,"people":false}' overrides.
// SCALE=0.5 renders at half size.
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { selectComposition, renderStill } from '@remotion/renderer';
import { browserExecutable, chromiumOptions } from './browser.mjs';

const root = path.resolve(import.meta.dirname, '..');
const VIEWS = {
  wide:     { cam: [-2.0, 1.3, -3.0], look: [-6.8, 1.0, -13.5], fov: 66, t: 9.5, set: 'street', pal: 'night', fd: 8.5, ap: 8 },
  facade:   { cam: [-2, 1.2, 4], look: [-9.5, 18, -14], fov: 70, t: 4, set: 'street', pal: 'night' },
  down:     { cam: [0.5, 1.4, 10], look: [0, 2, -60], fov: 60, t: 9.5, set: 'street', pal: 'night' },
  high:     { cam: [3, 9, 6], look: [-3, 0, -14], fov: 60, t: 20, set: 'street', pal: 'strobe' },
  shops:    { cam: [-3, 1.4, -6], look: [8.5, 2.5, -14], fov: 66, t: 9.5, set: 'street', pal: 'night' },
  soul:     { cam: [-2.0, 1.3, -3.0], look: [-6.8, 1.0, -13.5], fov: 66, t: 37, set: 'street', pal: 'soul', fd: 8.5, ap: 8, cars: false },
  dawn:     { cam: [2, 1.5, -12], look: [-2.2, 1.6, -7.3], fov: 66, t: 53, set: 'street', pal: 'dawn' },
  corridor: { cam: [400, 1.5, 2.5], look: [400, 1.35, -20], fov: 62, t: 51, set: 'corridor', pal: 'corridor' },
};
// extra named views for close inspection (not in the default set)
const EXTRA = {
  porch:   { cam: [-5.5, 1.5, -1.5], look: [-9.5, 2.2, -5.5], fov: 60, t: 9.5, set: 'street', pal: 'night' },
  police:  { cam: [0.5, 1.5, -12], look: [-2.1, 0.9, -20.5], fov: 50, t: 20, set: 'street', pal: 'strobe' },
  amb:     { cam: [1.5, 1.6, 2], look: [-2.2, 1.3, -4.5], fov: 50, t: 20, set: 'street', pal: 'strobe' },
  lada:    { cam: [0.2, 1.4, -26], look: [3, 0.8, -33], fov: 50, t: 9.5, set: 'street', pal: 'night' },
  sky:     { cam: [0, 1.5, 0], look: [0, 25, -200], fov: 70, t: 9.5, set: 'street', pal: 'night' },
  back:    { cam: [0, 1.4, 4], look: [0, 3, 60], fov: 60, t: 9.5, set: 'street', pal: 'night' },
  predawn: { cam: [-2.0, 1.3, -3.0], look: [-6.8, 1.0, -13.5], fov: 66, t: 62, set: 'street', pal: 'predawn' },
  dawn2:   { cam: [2, 1.5, -12], look: [-2.2, 9, -30], fov: 70, t: 53, set: 'street', pal: 'dawn' },
  lamp:    { cam: [-1.2, 2.0, -8], look: [-3.0, 7.5, -12], fov: 50, t: 9.5, set: 'street', pal: 'night' },
  soul2:   { cam: [0.5, 1.4, 10], look: [0, 2, -60], fov: 60, t: 37, set: 'street', pal: 'soul', cars: false },
  bus:     { cam: [-1.5, 1.5, -22], look: [-5.2, 1.3, -27], fov: 55, t: 9.5, set: 'street', pal: 'night' },
  tower:   { cam: [30, 3, -180], look: [150, 190, -560], fov: 40, t: 9.5, set: 'street', pal: 'night' },
  shops2:  { cam: [-1.5, 1.4, 3], look: [8.5, 2.3, -3], fov: 60, t: 9.5, set: 'street', pal: 'night' },
  shops3:  { cam: [-1.5, 1.4, -17], look: [8.5, 2.3, -25], fov: 60, t: 9.5, set: 'street', pal: 'night' },
  clouds:  { cam: [0, 1.5, 0], look: [0, 45, -120], fov: 70, t: 9.5, set: 'street', pal: 'night' },
  plates:  { cam: [400, 1.7, -3.2], look: [398.8, 2.3, -7], fov: 50, t: 51, set: 'corridor', pal: 'corridor' },
  corr3:   { cam: [400.6, 1.4, -2], look: [399.6, 1.2, -9], fov: 60, t: 51, set: 'corridor', pal: 'corridor' },
  ninth:   { cam: [-3, 20, -6], look: [-9.5, 24.6, -11.9], fov: 55, t: 6.0, set: 'street', pal: 'night' },
  arrive1: { cam: [3, 9, 6], look: [-3, 0, -14], fov: 60, t: 16.5, set: 'street', pal: 'strobe' },
  arrive2: { cam: [3, 9, 6], look: [-3, 0, -14], fov: 60, t: 17.1, set: 'street', pal: 'strobe' },
  arrive3: { cam: [3, 9, 6], look: [-3, 0, -14], fov: 60, t: 17.7, set: 'street', pal: 'strobe' },
  corr2:   { cam: [400, 1.4, -14], look: [400, 1.4, 4], fov: 62, t: 51, set: 'corridor', pal: 'corridor' },
};
const ALL = { ...VIEWS, ...EXTRA };
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(VIEWS);
const serveUrl = await bundle({ entryPoint: path.join(root, 'src/settest-index.ts') });
const scale = process.env.SCALE ? Number(process.env.SCALE) : 1;
for (const name of names) {
  const v = ALL[name] ? { ...ALL[name] } : JSON.parse(name);   // a name from above, or an inline JSON view
  if (process.env.PROPS) Object.assign(v, JSON.parse(process.env.PROPS));
  const inputProps = v;
  const composition = await selectComposition({ serveUrl, id: 'SetTest', inputProps, browserExecutable, chromiumOptions });
  const output = path.join(root, 'out/stills', `set_${ALL[name] ? name : 'custom'}.jpg`);
  const t0 = Date.now();
  await renderStill({ serveUrl, composition, frame: 0, output, inputProps, imageFormat: 'jpeg', jpegQuality: 90, scale, browserExecutable, chromiumOptions, timeoutInMilliseconds: 600000 });
  console.log('wrote', output, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
