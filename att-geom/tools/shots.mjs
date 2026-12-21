// Скриншоты состояний (1920×1080, ?capture=1) + контактные листы.
// node tools/shots.mjs --deck att1 [--slides 1-24] [--dir DIR] [--mode final|steps]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2); const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const deck = arg('--deck', 'att1'); const dir = path.resolve(arg('--dir', '/tmp/claude-0/s/384581101929/scratchpad/shots/' + deck)); const mode = arg('--mode', 'final');
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(pathToFileURL(path.join(root, 'dist', deck + '.html')).href + '?capture=1');
await page.waitForFunction(() => window.DECK, null, { timeout: 60000 });
const N = await page.evaluate(() => DECK.count);
const spec = arg('--slides', '1-' + N); const list = []; for (const part of spec.split(',')) { const [a, b] = part.split('-').map(Number); for (let i = a; i <= (b || a); i++) list.push(i); }
const files = [];
for (const n of list) {
  const info = await page.evaluate((n) => DECK.info(n), n);
  const steps = mode === 'steps' ? [...Array(info.steps).keys()] : [info.steps - 1];
  for (const k of steps) {
    await page.evaluate(([n, k]) => { DECK.go(n, k); DECK.advance(3.5); }, [n, k]);
    const f = path.join(dir, `s${String(n).padStart(2, '0')}_${k}.png`); await page.screenshot({ path: f }); files.push(f);
  }
}
await browser.close();
// контактные листы по 6 (3×2), 640×360
const py = `import sys,json\nfrom PIL import Image\nfs=json.loads(sys.argv[1]);out=sys.argv[2]\nfor i in range(0,len(fs),6):\n  ch=fs[i:i+6];s=Image.new('RGB',(1920+20,720+10),'#333')\n  for j,f in enumerate(ch):\n    im=Image.open(f).resize((640,360));s.paste(im,((j%3)*650,(j//3)*370))\n  s.save(f'{out}/sheet_{i//6+1:02d}.png')`;
execFileSync('python3', ['-c', py, JSON.stringify(files), dir]);
console.log('shots', files.length, 'dir', dir, 'errors', JSON.stringify(errs.slice(0, 5)));
