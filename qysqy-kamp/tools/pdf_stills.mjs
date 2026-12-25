// The pictures of the PDF's pages.  node tools/pdf_stills.mjs [p02 p10 ...] [--size 2560x1440] [--quality 0.92] [--out pdf]
// Renders the pages of src/pdf_pages.json (all, or those named) into out/<out>/p01.jpg ... A page is a still of a slide,
// its last frame unless `frame` says otherwise; `caps` replaces the slide's captions, `add` adds to them, `cam` moves the lens.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, SETS, args, bundle, launch, openPage, outDir, allItemFiles } from './lib.mjs';

const a = args(process.argv.slice(2), []);
const read = f => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const { pages } = read('src/pdf_pages.json');
const timeline = read('src/timeline.json');
const unknown = a._.filter(id => !pages.some(p => p.id === id));
if (unknown.length) { console.error(`no such page in src/pdf_pages.json: ${unknown.join(' ')}`); process.exit(2); }
const todo = pages.filter(p => !a._.length || a._.includes(p.id));
const [w, h] = (a.size ?? '2560x1440').split('x').map(Number);
const quality = Number(a.quality ?? 0.92);

// The captions of a page go into a copy of the timeline: only `caps` change, the sets still read the same drops, frames and shots.
for (const p of todo) {
  const seg = timeline.segments.find(s => s.id === p.seg);
  if (!seg) { console.error(`${p.id}: no segment ${p.seg} in src/timeline.json`); process.exit(2); }
  if (todo.some(q => q !== p && q.seg === p.seg)) { console.error(`${p.id}: two pages use ${p.seg}; render them one at a time`); process.exit(2); }
  if (p.caps) seg.caps = p.caps;
  if (p.add) seg.caps = [...seg.caps, ...p.add];
}

let browser, code = 0, now = 'start';
try {
  // bundle() leaves a broken module out and only says so: here that must stop the run
  const problems = [], say = console.error;
  console.error = (...m) => { problems.push(m.join(' ')); say(...m); };
  const script = await bundle({ segs: todo.map(p => p.seg), sets: SETS, itemFiles: allItemFiles(), hero: true, overlay: true, timeline });
  console.error = say;
  if (problems.length) throw new Error('the page script is incomplete (see above)');
  browser = await launch();
  const page = await openPage(browser, script);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const dir = outDir(a.out ?? 'pdf');
  for (const p of todo) {
    now = p.id;
    const t0 = Date.now();
    const frame = p.frame ?? timeline.segments.find(s => s.id === p.seg).frames - 1;
    const b64 = await page.evaluate(({ seg, frame, opts }) => window.kamp.frame(seg, frame, opts),
      { seg: p.seg, frame, opts: { w, h, scale: 1, samples: 4, dof: true, quality, cam: p.cam } });
    if (errors.length) throw new Error(errors.join('\n'));
    const out = path.join(dir, p.id + '.jpg'), data = Buffer.from(b64, 'base64');
    writeFileSync(out, data);
    console.log(`${out}  (${((Date.now() - t0) / 1000).toFixed(1)} s, ${Math.round(data.length / 1024)} KB)`);
  }
} catch (e) { console.error(`FAILED at ${now}: ${String(e.message ?? e).split('\n').slice(0, 14).join('\n')}`); code = 1; }
try { await browser?.close(); } catch {}
process.exit(code);
