// Stills for looking at your work.  node tools/shot.mjs set|item|hero|seg ...   (see PLAN.md)
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, SETS, args, bundle, launch, openPage, outDir, itemFiles, allItemFiles } from './lib.mjs';

const a = args(process.argv.slice(2), ['nopost', 'nocaps', 'time', 'nodof']);
const [kind, ...rest] = a._;
const usage = `usage:
  shot.mjs set <name> [--cam px,py,pz:lx,ly,lz:fov[:ap[:fd]]] [--state '{..}'] [--hero '{"pos":[x,y,z],"spec":{..}}' | '[..,..]'] [--props '[{"item":"towel","pos":[x,y,z]}]'] [--fx '[..]'] [--t seconds]
  shot.mjs item <name...> [--state '{..}'] [--cam ..]
  shot.mjs hero '{..}' ...
  shot.mjs seg <id> <frame...>
  common: --size 960x540 --out name --nopost --nodof --nocaps --scale 1 --samples 4 --time`;
if (!['set', 'item', 'hero', 'seg'].includes(kind) || !rest.length) { console.log(usage); process.exit(2); }

const [w, h] = (a.size ?? '960x540').split('x').map(Number);
const opts = { w, h, scale: Number(a.scale ?? 1), samples: Number(a.samples ?? 4), nopost: !!a.nopost, nocaps: !!a.nocaps, dof: !a.nodof, time: !!a.time };
const json = (s, what) => { if (s === undefined) return undefined; try { return JSON.parse(s); } catch (e) { console.error(`--${what} is not valid JSON: ${e.message}`); process.exit(2); } };
const cam = a.cam ? (() => { const p = a.cam.split(':'), v = s => s.split(',').map(Number); return { p: v(p[0]), l: v(p[1]), f: Number(p[2] ?? 40), ...(p[3] ? { ap: Number(p[3]) } : {}), ...(p[4] ? { fd: Number(p[4]) } : {}) }; })() : undefined;
const state = json(a.state, 'state') ?? {};

let browser;
const stop = async code => { try { await browser?.close(); } catch {} process.exit(code); };
const timer = setTimeout(() => { console.error('timed out after 120 s'); stop(1); }, 120000);
let code = 0;
try {
  let want, jobs = [];
  const name = a.out;
  if (kind === 'set') {
    const set = rest[0];
    const props = (json(a.props, 'props') ?? []).map((p, i) => ({ id: p.id ?? p.item + i, ...p }));
    const hero = json(a.hero, 'hero');
    want = { sets: [set], hero: !!hero, itemFiles: itemFiles(props.map(p => p.item)) };
    jobs.push({ file: name ?? `set_${set}`, run: ['still', set] });
    const actors = hero ? (Array.isArray(hero) ? hero : [hero]).map((q, i) => ({ id: q.id ?? 'hero' + (i || ''), pos: [0, 0, 0], ...q, spec: q.spec ?? {} })) : [];
    jobs[0].spec = { set, state: { ...state, ...(a.t !== undefined ? { t: Number(a.t) } : {}) }, cam: cam ?? { p: [0, 1.3, 3.6], l: [0, 1, -0.6], f: 42 }, actors, props, fx: json(a.fx, 'fx') };
  } else if (kind === 'item') {
    want = { itemFiles: itemFiles(rest) };
    jobs.push({ file: name ?? `item_${rest.join('_').slice(0, 60)}`, run: ['table', rest] });
  } else if (kind === 'hero') {
    want = { hero: true };
    jobs.push({ file: name ?? 'hero', run: ['hero', rest.map(s => json(s, 'hero spec'))] });
  } else {
    const [id, ...frames] = rest;
    want = { segs: [id], sets: id === 'demo' ? ['demo'] : SETS, itemFiles: id === 'demo' ? itemFiles(['demoBlock']) : allItemFiles(), hero: true, overlay: true };
    for (const f of frames.length ? frames : ['0']) jobs.push({ file: `${name ?? id}_${String(f).padStart(4, '0')}`, run: ['seg', id, Number(f)] });
  }
  const script = await bundle(want);
  browser = await launch();
  const page = await openPage(browser, script);
  for (const j of jobs) {
    const t0 = Date.now();
    const b64 = await page.evaluate(async ({ run, spec, opts, state, cam }) => {
      const k = window.kamp;
      if (run[0] === 'still') { const actors = (spec.actors ?? []).map(x => ({ ...x, spec: { outfit: 'hoodie', feetL: 'slippers', feetR: 'slippers', face: { name: 'smile' }, ...x.spec } })); return k.still({ ...spec, actors }, opts, Math.round((spec.state.t ?? 0) * 30)); }
      if (run[0] === 'table') return k.table(run[1], state, opts, cam);
      if (run[0] === 'hero') return k.heroSheet(run[1], opts.w, opts.h);
      return k.frame(run[1], run[2], opts);
    }, { run: j.run, spec: j.spec, opts, state, cam });
    const out = path.join(outDir('shots'), j.file + '.jpg');
    writeFileSync(out, Buffer.from(b64, 'base64'));
    console.log(`${out}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
  if (a.time) console.log(await page.evaluate(() => window.kamp.times));
} catch (e) { console.error(String(e.message ?? e).split('\n').slice(0, 14).join('\n')); code = 1; }
clearTimeout(timer);
await stop(code);
