// Stills of the captions over a stand-in picture:
//   node tools/caps.mjs <seg> <frame...> [--size 960x540] [--sheet name] [--cols 3] [--bright]
// A frame may be a range a-b (every frame). --sheet also makes one contact sheet of all the frames.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const esbuild = require(join(root, 'node_modules/esbuild'));
const { chromium } = require('/opt/node22/lib/node_modules/playwright');

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(`--${n}`); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const size = flag('size', '1920x1080'), sheet = flag('sheet', null), cols = +flag('cols', 3);
const [seg, ...rest] = args;
const frames = rest.flatMap((s) => { const [a, b] = s.split('-').map(Number); return b === undefined ? [a] : Array.from({ length: b - a + 1 }, (_, i) => a + i); });
if (!seg || !frames.length) { console.error('usage: node tools/caps.mjs <seg> <frame|a-b...> [--size WxH] [--sheet name] [--cols n]'); process.exit(1); }
const [W, H] = size.split('x').map(Number);

const entry = `
import { loadFonts, drawOverlay } from './src/overlay';
import timeline from './src/timeline.json';

// item sizes of a plausible flat-lay, px at 1920x1080
const SIZE = { toothbrush: [50, 230], toothpaste: [70, 200], towel: [250, 190], shampoo: [100, 230], gel: [90, 210], razor: [80, 180], clipper: [70, 120], comb: [60, 220], dryer: [230, 210],
  turfShoes: [320, 250], thermal: [200, 280], jerseyShorts: [270, 290], footballSocks: [170, 270], whiteShirt: [400, 440], checkShirt: [400, 440], laptop: [330, 230], tablet: [270, 200],
  phone: [100, 200], charger: [190, 160], notebook: [160, 220], pen: [40, 200], tshirt: [300, 260], trousers: [230, 300], underwear: [200, 190], socks: [200, 220] };

function scene(s) {
  const drops = s.drops || [], top = drops.length <= 2 ? drops.length : Math.ceil(drops.length / 2), cell = 1320 / Math.max(1, top);
  const boxes = {};
  drops.forEach((d, i) => {
    const row = i < top ? 0 : 1, col = row ? i - top : i;
    const [w0, h0] = SIZE[d.item] || [200, 200];
    const rows = drops.length <= 2 ? 1 : 2;
    const w = Math.min(w0, cell - 24), h = Math.min(h0, rows === 1 ? 500 : 240);
    boxes[d.item] = { x: 520 + cell * (col + 0.5) - w / 2, y: (rows === 1 ? 540 : row ? 700 : 340) - h / 2, w, h };
  });
  return boxes;
}

function picture(g, W, H, s, f) {
  const k = W / 1920, n = +s.id.slice(1);
  g.setTransform(k, 0, 0, k, 0, 0);
  const dusk = [1, 2].includes(n);
  const gr = g.createLinearGradient(0, 0, dusk ? 500 : 1920, 1080);
  (dusk ? ['#241c52', '#5a3f8c', '#d8908c', '#cfd6f4'] : ['#5a2f24', '#b9783f', '#ecc184', '#6d4a63']).forEach((c, i) => gr.addColorStop(i / 3, c));
  g.fillStyle = gr; g.fillRect(0, 0, 1920, 1080);
  const rnd = (i, q) => { const v = Math.sin(i * 91.7 + q * 47.3 + n) * 9631.7; return v - Math.floor(v); };
  if (!dusk) { g.strokeStyle = 'rgba(60,20,20,.35)'; g.lineWidth = 5; for (let y = 60; y < 1080; y += 130) { g.beginPath(); g.moveTo(0, y); g.lineTo(1920, y); g.stroke(); } }
  for (let i = 0; i < 46; i++) {
    g.filter = 'blur(' + Math.round((8 + rnd(i, 4) * 30) * k) + 'px)';
    g.fillStyle = ['#ffd58a', '#ff9e57', '#fff6e6', '#2b2a6e', '#1e8c8a', '#ffe9b8'][i % 6];
    g.globalAlpha = 0.45 + rnd(i, 5) * 0.45;
    g.beginPath(); g.ellipse(rnd(i, 1) * 1920, rnd(i, 2) * 1080, 30 + rnd(i, 3) * 130, 24 + rnd(i, 6) * 80, rnd(i, 7) * 3, 0, 7); g.fill();
  }
  g.filter = 'none'; g.globalAlpha = 1;
  const boxes = scene(s);
  const drops = (s.drops || []).filter((d) => f >= d.f && !s.shots.some((q) => q.f0 > d.f && f >= q.f0));
  if (drops.length) {
    g.fillStyle = '#1E8C8A'; g.beginPath(); g.roundRect(70, 400, 390, 320, 100); g.fill();
    g.fillStyle = '#E8A33C'; g.fillRect(150, 400, 40, 320); g.fillRect(340, 400, 40, 320);
    drops.forEach((d, i) => { const b = boxes[d.item]; g.fillStyle = ['#e8e4f4', '#3fa7c4', '#d9604c', '#f2c14e', '#6b5bb5'][i % 5]; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 28); g.fill(); });
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  return boxes;
}

window.ready = loadFonts();
window.shot = (id, f, W, H) => {
  const s = timeline.segments.find((q) => q.id === id);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const boxes = picture(g, W, H, s, f);
  const proj = { point: () => null, box: (i) => boxes[i] || null };
  g.getImageData(0, 0, 1, 1);
  const t = performance.now();
  drawOverlay(g, id, f, proj, W, H);
  g.getImageData(0, 0, 1, 1);
  const ms = performance.now() - t;
  window.last = c;
  return { ms, url: c.toDataURL('image/jpeg', 0.93) };
};
window.sheet = (urls, labels, cols) => Promise.all(urls.map((u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; }))).then((im) => {
  const w = Math.min(640, im[0].width), h = w * im[0].height / im[0].width, c = document.createElement('canvas');
  c.width = w * Math.min(cols, im.length); c.height = h * Math.ceil(im.length / cols);
  const g = c.getContext('2d');
  im.forEach((m, i) => { const x = (i % cols) * w, y = Math.floor(i / cols) * h; g.drawImage(m, x, y, w, h); g.strokeStyle = '#000'; g.lineWidth = 4; g.strokeRect(x, y, w, h); g.fillStyle = '#fff'; g.font = '20px monospace'; g.fillText(labels[i], x + w - 56, y + h - 10); });
  return c.toDataURL('image/jpeg', 0.92);
});`;

const out = await esbuild.build({ stdin: { contents: entry, resolveDir: root, loader: 'js' }, bundle: true, write: false, format: 'iife', loader: { '.woff2': 'dataurl' }, logLevel: 'warning' });
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page:', e.message));
  await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');
  await page.addScriptTag({ content: out.outputFiles[0].text });
  await page.evaluate(() => window.ready);
  mkdirSync(join(root, 'out/shots'), { recursive: true });
  const save = (name, url) => { const p = join(root, 'out/shots', name); writeFileSync(p, Buffer.from(url.split(',')[1], 'base64')); console.log(p); };
  const urls = [], times = [];
  for (const f of frames) {
    const r = await page.evaluate(([a, b, c, d]) => window.shot(a, b, c, d), [seg, f, W, H]);
    urls.push(r.url); times.push(r.ms);
    if (!sheet) save(`caps_${seg}_${f}.jpg`, r.url);
  }
  if (sheet) save(`caps_${seg}_${sheet}.jpg`, await page.evaluate(([u, l, c]) => window.sheet(u, l, c), [urls, frames.map(String), cols]));
  console.log('paint ms:', times.map((t) => t.toFixed(0)).join(' '), '| max', Math.max(...times).toFixed(0));
} finally {
  await browser.close();
}
