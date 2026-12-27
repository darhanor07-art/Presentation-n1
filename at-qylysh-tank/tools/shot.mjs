// Stills for looking at your work, into out/shots/.
import { writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { args, bundle, bundleFrames, launch, openPage, outDir, frameList } from './lib.mjs';

const usage = `usage:
  shot.mjs 100,140.5,200 | 0-120/20     film frames (F is global)          --seg s01 forces one segment
  shot.mjs --specs file.json            [{name, spec, F?, prev?}] or one FrameSpec each; prev = the spec half a frame before (motion blur)
  shot.mjs --people file.json           a sheet of PersonSpecs
  shot.mjs --crowd [cell,cell]          the crowd's cells
  shot.mjs --item tank,car [--cam px,py,pz:lx,ly,lz:fov[:ap]]   items on the table
  common: --size 540x960 --out name --nocaps --safe --nopost --nodof --scale 1 --samples 4 --time`;
const a = args(process.argv.slice(2), ['nopost', 'nocaps', 'time', 'nodof', 'safe', 'crowd']);
if (!a._.length && !a.specs && !a.people && !a.crowd && !a.item) { console.log(usage); process.exit(2); }
const [w, h] = (a.size ?? '540x960').split('x').map(Number);
const opts = { w, h, scale: Number(a.scale ?? 1), samples: Number(a.samples ?? 4), nopost: !!a.nopost, nocaps: !!a.nocaps, dof: !a.nodof, time: !!a.time, safe: !!a.safe };
const read = f => JSON.parse(readFileSync(f, 'utf8'));

let browser;
const timer = setTimeout(async () => { console.error('timed out after 500 s'); try { await browser?.close(); } catch {} process.exit(1); }, 500000);
let code = 0;
try {
  let script, jobs = [];
  if (a.specs) {
    const specs = [read(a.specs)].flat().map((j, i) => (j.spec ? j : { name: `spec${i}`, spec: j }));
    const items = [], sets = [];
    const see = s => { if (!s) return; sets.push(s.set); for (const p of s.props ?? []) items.push(p.item); see(s.under?.spec); };
    specs.forEach(j => see(j.spec));
    script = await bundle({ sets: [...new Set(sets)], items: [...new Set(items)], people: true });
    jobs = specs.map((j, i) => ({ file: j.name ?? `spec${i}`, run: 'still', spec: j.spec, F: j.F ?? 0, prev: j.prev ?? null }));
  } else if (a.people) {
    script = await bundle({ people: true }); jobs = [{ file: a.out ?? path.basename(a.people, '.json'), run: 'people', specs: read(a.people) }];
  } else if (a.crowd) {
    script = await bundle({ people: true }); jobs = [{ file: a.out ?? 'crowd', run: 'crowd', only: a._.flatMap(x => x.split(',')) }];
  } else if (a.item) {
    const names = a.item.split(',');
    const cam = a.cam ? (() => { const p = a.cam.split(':'), v = s => s.split(',').map(Number); return { p: v(p[0]), l: v(p[1]), f: Number(p[2] ?? 40), ...(p[3] ? { ap: Number(p[3]) } : {}) }; })() : null;
    script = await bundle({ items: names }); jobs = [{ file: a.out ?? `item_${names.join('_').slice(0, 60)}`, run: 'item', names, cam }];
  } else {
    const frames = frameList(a._);
    script = await bundleFrames(frames, a.seg);
    jobs = frames.map(F => ({ file: `${a.out ?? a.seg ?? 'f'}_${String(F).padStart(4, '0')}`, run: 'frame', F, seg: a.seg }));
  }
  browser = await launch();
  const page = await openPage(browser, script);
  for (const j of jobs) {
    const t0 = Date.now();
    try {
      const b64 = await page.evaluate(([j, o]) => {
        const k = window.kamp;
        if (j.run === 'still') return k.still(j.spec, o, j.F, j.prev);
        if (j.run === 'people') return k.peopleSheet(j.specs, o.w, o.h);
        if (j.run === 'crowd') return k.crowdSheet(o.w, o.h, j.only);
        if (j.run === 'item') return k.table(j.names, {}, o, j.cam);
        return k.frame(j.F, o, j.seg);
      }, [j, opts]);
      const out = path.join(outDir('shots'), j.file + '.jpg');
      writeFileSync(out, Buffer.from(b64, 'base64'));
      console.log(`${out}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    } catch (e) { console.error(`${j.file}: ${String(e.message ?? e).split('\n').slice(0, 10).join('\n')}`); code = 1; }
  }
  if (a.time) console.log(await page.evaluate(() => window.kamp.times));
} catch (e) { console.error(String(e.message ?? e).split('\n').slice(0, 14).join('\n')); code = 1; }
clearTimeout(timer);
try { await browser?.close(); } catch {}
process.exit(code);
