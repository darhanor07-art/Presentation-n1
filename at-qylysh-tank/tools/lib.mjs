// Shared by the tools: find the modules that exist, bundle what the wanted frames use (a broken module is left out with its error), open the page.
import * as esbuild from 'esbuild';
import { existsSync, readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const EXE = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
export const TL = JSON.parse(readFileSync(path.join(ROOT, 'src/timeline.json'), 'utf8'));
export const SEGS = TL.segs.map(s => s.id);
const EXT = ['.bin', '.woff2', '.png', '.jpg', '.webp', '.svg'];
const LOADERS = Object.fromEntries(EXT.map(e => [e, e === '.bin' ? 'binary' : 'dataurl']));
const EMPTY = Object.fromEntries(EXT.map(e => [e, 'empty']));
const rel = p => './' + path.relative(ROOT, p).replace(/\\/g, '/').replace(/\.ts$/, '');
const list = d => { const p = path.join(ROOT, d); return existsSync(p) ? readdirSync(p).filter(f => f.endsWith('.ts') && !f.endsWith('.d.ts')).sort().map(f => path.join(p, f)) : []; };
export const setNames = () => list('src/sets').map(f => path.basename(f, '.ts'));

const build = (contents, o = {}) => esbuild.build({ stdin: { contents, resolveDir: ROOT, loader: 'ts', sourcefile: 'entry.ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', loader: LOADERS, logLevel: 'silent', ...o });
const messages = async e => (await esbuild.formatMessages(e.errors ?? [{ text: String(e) }], { kind: 'error', color: false })).slice(0, 4).join('\n');
/** null when the module bundles, else esbuild's message */
async function broken(file) {
  try { await build(`import * as m from '${rel(file)}'; console.log(m);`, { loader: EMPTY }); return null; }
  catch (e) { return messages(e); }
}

/** the segments whose range holds any of these film frames (by timeline.json) */
export const segsFor = frames => TL.segs.filter(s => frames.some(F => F >= s.from && F < s.to)).map(s => s.id);
/** which sets and items the frames name, worked out here in node. null = could not be worked out: take everything */
export async function uses(segIds, frames, segForced) {
  try {
    const have = segIds.filter(id => existsSync(path.join(ROOT, 'src/seg', id + '.ts')));
    const r = await build(have.map((id, i) => `import s${i} from './src/seg/${id}';`).join('\n') + `\nexport default [${have.map((_, i) => 's' + i)}];`, { format: 'esm', platform: 'node', loader: EMPTY });
    const segs = (await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'))).default;
    const sets = new Set(), items = new Set();
    const see = s => { if (!s) return; sets.add(s.set); for (const p of s.props ?? []) items.add(p.item); see(s.under?.spec); };
    for (const F of frames) { const m = segForced ? segs.find(q => q.id === segForced) : segs.filter(q => F >= q.from && F < q.to).sort((a, b) => b.from - a.from)[0]; if (m) { see(m.frame(F)); see(m.frame(Math.max(0, F - 0.5))); } }
    return { sets: [...sets], items: [...items] };
  } catch { return null; }
}
/** the files of src/items that define these names; a name that cannot be found brings in all of them */
export function itemFiles(names) {
  const all = list('src/items'), files = new Set();
  for (const n of names) {
    const hit = all.find(x => new RegExp(`(^|[\\s{,])['"]?${n}['"]?\\s*[:(,}]`, 'm').test(readFileSync(x, 'utf8')));
    if (!hit) return all;
    files.add(hit);
  }
  return [...files];
}

/** want = {sets: [names] | 'all', items: [names] | 'all', segs: [ids], people: bool, overlay: bool}. Returns the page script */
export async function bundle(want) {
  const mods = [], missing = {};
  const add = (kind, label, file, quiet) => {
    if (existsSync(file)) mods.push({ kind, label, file });
    else { missing[label] = `${label} is missing`; if (!quiet) console.error(`missing: ${label}`); }
  };
  for (const s of want.sets === 'all' ? setNames() : want.sets ?? []) if (s !== 'table') add('set', 'set/' + s, path.join(ROOT, 'src/sets', s + '.ts'));
  for (const f of want.items === 'all' ? list('src/items') : itemFiles(want.items ?? [])) add('items', 'items/' + path.basename(f, '.ts'), f);
  for (const s of want.segs ?? []) add('seg', 'seg/' + s, path.join(ROOT, 'src/seg', s + '.ts'));
  if (want.people) { add('people', 'people', path.join(ROOT, 'src/people/index.ts')); add('pose', 'people/pose', path.join(ROOT, 'src/people/pose.ts'), true); add('crowd', 'people/crowd', path.join(ROOT, 'src/people/crowd.ts'), true); }
  if (want.overlay) add('overlay', 'overlay', path.join(ROOT, 'src/overlay/index.ts'), true);
  const entry = ok => {
    const mine = ok.map((m, i) => ({ ...m, id: 'm' + i }));
    const of = k => mine.filter(m => m.kind === k);
    const imports = mine.map(m => `import * as ${m.id} from '${rel(m.file)}';`).join('\n');
    const [people] = of('people'), [pose] = of('pose'), [crowd] = of('crowd'), [overlay] = of('overlay');
    const byName = k => of(k).map(m => `[${JSON.stringify(path.basename(m.file, '.ts'))}, ${m.id}['default']]`);
    const hero = people ? `{ draw: ${people.id}.drawHero, key: ${people.id}.heroKey, poses: ${pose ? `Object.assign({}, ${pose.id}, ${pose.id}['POSES'])` : '{}'} }` : 'null';
    return `import { boot } from './src/main';\n${imports}\nboot({
      sets: Object.fromEntries([${byName('set')}].filter(e => typeof e[1] === 'function')),
      items: Object.assign({}, ${of('items').map(m => `${m.id}['items']`).concat('{}')}),
      segs: Object.fromEntries([${byName('seg')}].filter(e => e[1])),
      hero: ${hero}, crowd: ${people && crowd ? crowd.id : 'null'}, overlay: ${overlay ? overlay.id : 'null'}, missing: ${JSON.stringify(missing)} });`;
  };
  try { return (await build(entry(mods))).outputFiles[0].text; }
  catch {
    const ok = [];
    for (const m of mods) { const err = await broken(m.file); if (err) { missing[m.label] = err; console.error(`BROKEN ${path.relative(ROOT, m.file)} (left out):\n${err}`); } else ok.push(m); }
    try { return (await build(entry(ok))).outputFiles[0].text; }
    catch (e) { throw new Error('the engine does not bundle:\n' + await messages(e)); }
  }
}
/** the bundle for drawing these film frames */
export async function bundleFrames(frames, segForced) {
  const segs = segForced ? [segForced] : segsFor(frames), u = await uses(segs, frames, segForced);
  return bundle({ segs, sets: u?.sets ?? 'all', items: u?.items ?? 'all', people: true, overlay: true });
}

export async function launch() {
  return chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
}
export async function openPage(browser, script) {
  const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  page.on('console', m => { const t = m.text(); if (!/GPU stall due to ReadPixels|GroupMarkerNotSet|PCFSoftShadowMap has been/.test(t)) console.log(`[page ${m.type()}] ${t.slice(0, 1500)}`); });
  page.on('pageerror', e => console.log(`[page error] ${e.stack ?? e.message}`));
  await page.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000">');
  await page.addScriptTag({ content: script });
  if (!(await page.evaluate(() => !!window.kamp))) throw new Error('the page did not start (see the page errors above)');
  return page;
}
export const outDir = d => { const p = path.join(ROOT, 'out', d); mkdirSync(p, { recursive: true }); return p; };
/** argv -> {_: [positional], flag: value | true} */
export function args(argv, booleans) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); if (booleans.includes(k)) o[k] = true; else o[k] = argv[++i]; } else o._.push(a);
  }
  return o;
}
/** "100,140.5,200" and "0-60/10" -> film frames */
export const frameList = words => words.flatMap(w => w.split(',')).filter(Boolean).flatMap(x => {
  const m = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/.exec(x);
  if (!m) { if (!Number.isFinite(Number(x))) throw new Error(`not a frame: ${x}`); return [Number(x)]; }
  const out = []; for (let f = Number(m[1]); f <= Number(m[2]); f += Number(m[3] ?? 1)) out.push(f); return out;
});
