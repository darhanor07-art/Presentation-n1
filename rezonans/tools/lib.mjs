// Shared by the tools: find the modules that exist, bundle them (a broken one is left out with its error), open the page.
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
export const SEGS = TL.segments.filter(s => s.set !== 'logo').map(s => s.id);   // the logo film has no 3D scene: it comes from tools/intro.py
export const SETS = ['bridge', 'yard', 'tower', 'earth', 'city'];
const LOADERS = { '.woff2': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl', '.svg': 'dataurl' };
const rel = p => './' + path.relative(ROOT, p).replace(/\\/g, '/').replace(/\.ts$/, '');

async function build(contents, write = false) {
  return esbuild.build({ stdin: { contents, resolveDir: ROOT, loader: 'ts', sourcefile: 'entry.ts' }, bundle: true, write, format: 'iife', target: 'es2022', loader: LOADERS, logLevel: 'silent' });
}
/** null when the module bundles, else esbuild's message */
async function check(file) {
  try { await build(`import * as m from '${rel(file)}'; console.log(m);`); return null; }
  catch (e) { return (await esbuild.formatMessages(e.errors ?? [{ text: String(e) }], { kind: 'error', color: false })).slice(0, 4).join('\n'); }
}
export function setFile(name) { const f = path.join(ROOT, 'src/sets', name + '.ts'); return existsSync(f) ? f : null; }
const itemDir = path.join(ROOT, 'src/items');
export const allItemFiles = () => (existsSync(itemDir) ? readdirSync(itemDir).filter(f => f.endsWith('.ts')).map(f => path.join(itemDir, f)) : []);
export function itemFiles(names) {
  const files = new Set();
  for (const n of names) {
    const hit = allItemFiles().find(x => new RegExp(`(^|[\\s{,])['"]?${n}['"]?\\s*[:(,}]`, 'm').test(readFileSync(x, 'utf8')));
    if (hit) files.add(hit); else console.error(`no file in src/items defines "${n}"`);
  }
  return [...files];
}

/** want = {sets: [names], itemFiles: [paths], segs: [ids], hero: bool, overlay: bool}. Returns the page script. */
export async function bundle(want) {
  const imports = [], sets = [], items = [], segs = [], missing = {};
  let hero = 'null', overlay = 'null', crowd = 'null', n = 0;
  const add = async (label, file, stmt, quiet) => {
    if (!file || !existsSync(file)) { missing[label] = `${label} is missing`; if (!quiet) console.error(`missing: ${label}`); return null; }
    const err = await check(file);
    if (err) { missing[label] = err; console.error(`BROKEN ${path.relative(ROOT, file)} (left out):\n${err}`); return null; }
    const id = 'm' + n++; imports.push(stmt(id, rel(file))); return id;
  };
  const star = (id, p) => `import * as ${id} from '${p}';`;
  for (const s of want.sets ?? []) { const id = await add('set/' + s, setFile(s), (i, p) => `import ${i} from '${p}';`); if (id) sets.push(`${JSON.stringify(s)}: ${id}`); }
  for (const f of want.itemFiles ?? []) { const id = await add('items/' + path.basename(f, '.ts'), f, star); if (id) items.push(`...(${id}.items ?? {})`); }
  for (const s of want.segs ?? []) { const id = await add('seg/' + s, path.join(ROOT, 'src/seg', s + '.ts'), (i, p) => `import ${i} from '${p}';`); if (id) segs.push(`${s}: ${id}`); }
  if (want.hero) {
    const id = await add('people', path.join(ROOT, 'src/people/index.ts'), star);
    const poses = id ? await add('people/pose', path.join(ROOT, 'src/people/pose.ts'), star, true) : null;
    const more = []; for (const n of ['poses_military', 'poses_family']) { const f = path.join(ROOT, `src/people/${n}.ts`); if (id && existsSync(f)) { const q = await add('people/' + n, f, star, true); if (q) more.push(q); } }
    // named poses for the command line: POSES of pose.ts, MIL and FAM of the painters, and their functions (walk:0.5, march:0.5)
    if (id) hero = `{ draw: ${id}.drawHero, key: ${id}.heroKey, poses: Object.assign({}, ${[poses, ...more].filter(Boolean).map(q => `${q}, ${q}.POSES, ${q}.MIL, ${q}.FAM`).join(', ')}) }`;
    const c = id ? await add('people/crowd', path.join(ROOT, 'src/people/crowd.ts'), star, true) : null;
    if (c) crowd = c;
  }
  if (want.overlay) { const id = await add('overlay', path.join(ROOT, 'src/overlay/index.ts'), star); if (id) overlay = id; }
  const code = `import { boot } from './src/main';\n${imports.join('\n')}\nboot({ sets: {${sets.join(',')}}, items: {${items.join(',')}}, segs: {${segs.join(',')}}, hero: ${hero}, crowd: ${crowd}, overlay: ${overlay}, missing: ${JSON.stringify(missing)} });`;
  const r = await build(code);
  return r.outputFiles[0].text;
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
