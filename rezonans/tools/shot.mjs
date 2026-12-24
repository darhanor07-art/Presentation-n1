// Stills for looking at your work.  node tools/shot.mjs set|item|hero|crowd|seg|caps|clouds ...   (see PLAN.md)
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { SETS, TL, args, bundle, launch, openPage, outDir, itemFiles, allItemFiles } from './lib.mjs';

const a = args(process.argv.slice(2), ['nopost', 'nocaps', 'time', 'nodof', 'quick']);
const [kind, ...rest] = a._;
const usage = `usage:
  shot.mjs set <name> [--cam px,py,pz:lx,ly,lz:fov[:ap[:fd[:roll]]]] [--state '{"ph":0.2,"T":4}'] [--hero '{"pos":[x,y,z],"s":1,"spec":{"who":"girl","pose":"stand"}}' | '[..,..]'] [--crowd '[{"cell":"s0","pos":[x,y,z]}]'] [--fx '[..]'] [--look '{"blur":20}'] [--ph 0..1] [--pal '{..}']
  shot.mjs hero '{"who":"girl","face":"angry","pose":"stand"}' ...        people alone (2D) in a contact sheet
  shot.mjs crowd [cell ...]                                                 the crowd's atlas
  shot.mjs seg <id> <frame | a-b | a-b/step | A+n> ...                      finished frames of a slide (A = the end of its action, A+n = n frames into the loop)
  shot.mjs caps <id> <frame ...>                                            captions alone over a plain ground
  shot.mjs clouds <u> <dir> <toneA> <toneB>                                 the cloud passage alone
  common: --size 960x540 --out name --nopost --nodof --nocaps --scale 1 --samples 4 --time --quick (small, no depth of field) --cols n (all frames of one call in ONE sheet)`;
if (!['set', 'item', 'hero', 'crowd', 'seg', 'caps', 'clouds'].includes(kind) || (!rest.length && kind !== 'crowd')) { console.log(usage); process.exit(2); }

const [w, h] = (a.size ?? (a.quick ? '480x270' : '960x540')).split('x').map(Number);
const opts = { w, h, scale: Number(a.scale ?? 1), samples: Number(a.samples ?? (a.quick ? 2 : 4)), nopost: !!a.nopost, nocaps: !!a.nocaps, dof: !(a.nodof || a.quick), time: !!a.time };
const json = (s, what) => { if (s === undefined) return undefined; try { return JSON.parse(s); } catch (e) { console.error(`--${what} is not valid JSON: ${e.message}`); process.exit(2); } };
const cam = a.cam ? (() => { const p = a.cam.split(':'), v = s => s.split(',').map(Number); return { p: v(p[0]), l: v(p[1]), f: Number(p[2] ?? 40), ...(p[3] ? { ap: Number(p[3]) } : {}), ...(p[4] ? { fd: Number(p[4]) } : {}), ...(p[5] ? { roll: Number(p[5]) } : {}) }; })() : undefined;
const state = json(a.state, 'state') ?? {};
const seg = TL.segments.find(s => s.id === rest[0]);
const frames = list => list.flatMap(x => {
  const n = s => (s[0] === 'A' ? seg.A + Number(s.slice(1) || 0) : Number(s));
  const m = /^(A?\+?\d*)-(A?\+?\d+)(?:\/(\d+))?$/.exec(x);
  if (!m) return [n(x)];
  const out = []; for (let f = n(m[1]); f <= n(m[2]); f += Number(m[3] ?? 1)) out.push(f); return out;
});

let browser;
const stop = async code => { try { await browser?.close(); } catch {} process.exit(code); };
const timer = setTimeout(() => { console.error('timed out after 400 s'); stop(1); }, 400000);
let code = 0;
try {
  let want, jobs = [];
  const name = a.out;
  if (kind === 'set') {
    const set = rest[0], props = (json(a.props, 'props') ?? []).map((p, i) => ({ id: p.id ?? p.item + i, ...p })), hero = json(a.hero, 'hero'), crowd = json(a.crowd, 'crowd');
    want = { sets: [set], hero: !!(hero || crowd), itemFiles: itemFiles(props.map(p => p.item)) };
    const actors = hero ? (Array.isArray(hero) ? hero : [hero]).map((q, i) => ({ id: q.id ?? 'hero' + (i || ''), pos: [0, 0, 0], ...q, spec: q.spec ?? {} })) : [];
    const phs = a.ph !== undefined ? a.ph.split(',').map(Number) : [state.ph ?? 0];
    for (const ph of phs) jobs.push({ file: (name ?? `set_${set}`) + (phs.length > 1 ? `_${ph}` : ''), run: ['still', set], spec: { set, state: { t: 0, T: set === 'yard' ? 188 / 30 : 4, ...state, ph }, cam: cam ?? { p: [0, 1.3, 3.6], l: [0, 1, -0.6], f: 42 }, actors, props, crowd, fx: json(a.fx, 'fx'), look: json(a.look, 'look'), pal: json(a.pal, 'pal') } });
  } else if (kind === 'item') {
    want = { itemFiles: itemFiles(rest) }; jobs.push({ file: name ?? `item_${rest.join('_').slice(0, 60)}`, run: ['table', rest] });
  } else if (kind === 'hero') {
    want = { hero: true }; jobs.push({ file: name ?? 'hero', run: ['hero', rest.map(s => json(s, 'hero spec'))] });
  } else if (kind === 'crowd') {
    want = { hero: true }; jobs.push({ file: name ?? 'crowd', run: ['crowd', rest] });
  } else if (kind === 'caps') {
    want = { overlay: true }; for (const f of frames(rest.slice(1))) jobs.push({ file: `${name ?? 'caps_' + rest[0]}_${String(f).padStart(4, '0')}`, run: ['caps', rest[0], f] });
  } else if (kind === 'clouds') {
    want = { overlay: true }; const [u, dir, ta, tb] = rest;
    for (const x of u.split(',')) jobs.push({ file: `${name ?? 'clouds'}_${x}`, run: ['caps', 's01', 0], clouds: { u: Number(x), dir: Number(dir ?? 1), a: ta ?? 'evening', b: tb ?? 'storm' } });
  } else {
    const id = rest[0], i = TL.segments.indexOf(seg);
    if (!seg) throw new Error(`no segment ${id}`);
    want = { segs: [id], sets: [...new Set([seg.set, ...(TL.segments[i - 1] && TL.segments[i - 1].set !== 'logo' ? [TL.segments[i - 1].set] : []), ...SETS])], itemFiles: allItemFiles(), hero: true, overlay: true };
    for (const f of frames(rest.slice(1).length ? rest.slice(1) : ['0'])) jobs.push({ file: `${name ?? id}_${String(f).padStart(4, '0')}`, run: ['seg', id, f] });
  }
  const script = await bundle(want);
  browser = await launch();
  const page = await openPage(browser, script), done = [];
  for (const j of jobs) {
    const t0 = Date.now();
    const b64 = await page.evaluate(async ({ run, spec, opts, state, cam, clouds }) => {
      const k = window.kamp;
      if (run[0] === 'still') return k.still(spec, opts, 0);
      if (run[0] === 'table') return k.table(run[1], state, opts, cam);
      if (run[0] === 'hero') return k.heroSheet(run[1], opts.w, opts.h);
      if (run[0] === 'crowd') return k.crowdSheet(opts.w, opts.h, run[1]);
      if (run[0] === 'caps') return k.caps(run[1], run[2], opts, clouds);
      return k.frame(run[1], run[2], opts);
    }, { run: j.run, spec: j.spec, opts, state, cam, clouds: j.clouds });
    done.push({ b64, label: j.file.split('_').pop() });
    if (a.cols) continue;
    const out = path.join(outDir('shots'), j.file + '.jpg');
    writeFileSync(out, Buffer.from(b64, 'base64'));
    console.log(`${out}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
  if (a.cols) {
    const cols = Number(a.cols), b64 = await page.evaluate(async ({ done, cols }) => {
      const im = await Promise.all(done.map(d => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/jpeg;base64,' + d.b64; })));
      const n = Math.min(cols, im.length), w = Math.min(im[0].width, Math.floor(1920 / n)), h = Math.round(w * im[0].height / im[0].width), c = document.createElement('canvas');
      c.width = w * n; c.height = h * Math.ceil(im.length / n); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      im.forEach((m, i) => { const x = (i % n) * w, y = Math.floor(i / n) * h; g.drawImage(m, x, y, w, h); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, y, 46, 17); g.fillStyle = '#fff'; g.font = '13px monospace'; g.fillText(done[i].label, x + 4, y + 13); });
      return c.toDataURL('image/jpeg', 0.93).split(',')[1];
    }, { done, cols });
    const out = path.join(outDir('shots'), (name ?? `${kind}_${rest[0]}`) + '.jpg');
    writeFileSync(out, Buffer.from(b64, 'base64')); console.log(out);
  }
  if (a.time) console.log(await page.evaluate(() => window.kamp.times));
} catch (e) { console.error(String(e.message ?? e).split('\n').slice(0, 14).join('\n')); code = 1; }
clearTimeout(timer);
await stop(code);
