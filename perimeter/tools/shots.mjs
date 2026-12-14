// Скриншоты 1920×1080: для задач 3 состояния (старт сверху, конец условия, чертёж+подсказка), для теории — финал. + контактные листы.
// node tools/shots.mjs [--file dist/perimeter.html] [--slides 8-17,48] [--dir <outdir>]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright')); }
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const file = path.resolve(arg('--file', path.join(root, 'dist/perimeter.html')));
const dir = path.resolve(arg('--dir', '/tmp/claude-0/-home-user-Presentation-n1/d859c24b-4c97-534a-9cf7-1786b873c5e5/scratchpad/perim/shots'));
export function parseSlides(spec, total = 48) {
  if (!spec) return Array.from({ length: total }, (_, i) => i + 1);
  const out = new Set();
  for (const part of spec.split(',')) { const m = part.match(/^(\d+)(?:-(\d+))?$/); if (!m) continue; const a = +m[1], b = +(m[2] || m[1]); for (let i = a; i <= b; i++) if (i >= 1 && i <= total) out.add(i); }
  return [...out].sort((a, b) => a - b);
}
const slides = parseSlides(arg('--slides'));
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.log('PAGEERR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)); });
await page.goto(pathToFileURL(file).href + '?capture=1');
await page.waitForFunction(() => window.PERIM, null, { timeout: 90000 });
const made = [];
for (const n of slides) {
  const info = await page.evaluate((n) => PERIM.slideInfo(n), n);
  const pad = String(n).padStart(2, '0');
  const shots = [];
  if (info.kind === 'problem') {
    await page.evaluate((n) => { PERIM.go(n, 0); PERIM.advance(0.4); }, n); shots.push(['a_start', null]);
    await page.screenshot({ path: `${dir}/s${pad}_a_start.png` });
    await page.evaluate((n) => { PERIM.go(n, 0); PERIM.seek(1); PERIM.advance(0.5); }, n);
    await page.screenshot({ path: `${dir}/s${pad}_b_cond.png` });
    await page.evaluate((n) => { PERIM.go(n, 2); PERIM.advance(0.5); }, n);
    await page.screenshot({ path: `${dir}/s${pad}_c_bp.png` });
    made.push([`s${pad}_a_start.png`, `s${pad}_b_cond.png`, `s${pad}_c_bp.png`]);
  } else {
    await page.evaluate(([n, st]) => { PERIM.go(n, st); PERIM.advance(4); }, [n, info.steps]);
    await page.screenshot({ path: `${dir}/s${pad}_final.png` });
    made.push([`s${pad}_final.png`]);
  }
  console.log('slide', n, 'ok');
}
await browser.close();
// контактные листы (PIL)
const py = `
import sys, json
from PIL import Image
d = sys.argv[1]; rows = json.loads(sys.argv[2]); out = sys.argv[3]
tw, th = 640, 360
for idx in range(0, len(rows), 4):
    chunk = rows[idx:idx+4]
    cols = max(len(r) for r in chunk)
    sheet = Image.new('RGB', (cols*tw, len(chunk)*th), (5,7,13))
    for y, r in enumerate(chunk):
        for x, f in enumerate(r):
            im = Image.open(d + '/' + f).convert('RGB').resize((tw, th), Image.LANCZOS)
            sheet.paste(im, (x*tw, y*th))
    sheet.save(f"{out}_{idx//4+1:02d}.jpg", quality=88)
`;
fs.writeFileSync(path.join(dir, '_sheet.py'), py);
if (made.length) {
  const r = spawnSync('python3', ['-I', path.join(dir, '_sheet.py'), dir, JSON.stringify(made), path.join(dir, 'sheet_' + slides[0] + '-' + slides[slides.length - 1])], { encoding: 'utf8' });
  if (r.status !== 0) console.log('sheet failed', r.stderr);
}
console.log('done', dir);
