// node build/record.js --stills            -> stills/*.jpg + stills/sheet.jpg
// node build/record.js --video [--shards N] -> out/video_noaudio.mp4 (1080x1920, 30 fps)
// Env: PW_PATH (default /opt/node-tools/node_modules/playwright), FRAMES_DIR (scratch for shard frames), STILL_T=comma list of times
const { chromium } = require(process.env.PW_PATH || '/opt/node-tools/node_modules/playwright'); const { spawn, spawnSync } = require('child_process');
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..'), URL = 'file://' + path.join(ROOT, 'index.html') + '?capture=1' + (process.env.TOPDBG ? '&top=1' : ''), TL = require('../src/timeline.js');
const has = k => process.argv.includes('--' + k), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];
async function open(b) {
  const page = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 }), errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(URL); await page.waitForFunction(() => document.body.dataset.ready || document.body.dataset.err, null, { timeout: 180000 });
  const e = await page.evaluate(() => document.body.dataset.err || ''); if (e) throw new Error(e);
  return { page, errs };
}
const grab = (page, t, q) => page.evaluate(([t, q]) => { window.__render(t); return document.getElementById('stage').toDataURL('image/jpeg', q); }, [t, q]);
async function stills() {
  const dir = path.join(ROOT, 'stills'); fs.mkdirSync(dir, { recursive: true });
  const ts = (process.env.STILL_T ? process.env.STILL_T.split(',').map(Number) : [1.5, 5.5, 8.2, 10.4, 11.55, 11.62, 14, 17.5, 20.5, 23.5, 25.5, 28.5, 31, 35, 37.5, 41.2, 44, 46.8, 49.5, 54, 57.8, 59.6, 61.5, 63]);
  const b = await chromium.launch({ args: ARGS }), { page, errs } = await open(b), files = [];
  for (const t of ts) { const t0 = Date.now(); const d = await grab(page, t, 0.88); const f = path.join(dir, 't' + t.toFixed(1).padStart(4, '0') + '.jpg'); fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); files.push([t, f]); console.log('t=' + t, (Date.now() - t0) + ' ms'); }
  if (errs.length) console.error('ERRORS:\n' + errs.slice(0, 8).join('\n'));
  const cols = 8, tw = 270, th = 480;
  const html = '<body style="margin:0;background:#111;font:16px monospace;color:#eee"><div style="display:grid;grid-template-columns:repeat(' + cols + ',' + tw + 'px);gap:6px;padding:6px">' + files.map(([t, f]) => `<figure style="margin:0"><img src="file://${f}" width="${tw}" height="${th}" style="display:block"><figcaption>t=${t}s</figcaption></figure>`).join('') + '</div></body>';
  const tmp = path.join(dir, '_sheet.html'); fs.writeFileSync(tmp, html);
  const cp = await b.newPage({ viewport: { width: cols * (tw + 6) + 6, height: 600 } }); await cp.goto('file://' + tmp); await cp.waitForLoadState('load');
  await cp.screenshot({ path: path.join(dir, 'sheet.jpg'), type: 'jpeg', quality: 86, fullPage: true }); fs.unlinkSync(tmp); await b.close();
}
async function shard(from, to, dir) {
  const b = await chromium.launch({ args: ARGS }), { page, errs } = await open(b); const t0 = Date.now();
  for (let n = from; n < to; n++) { const d = await grab(page, n / TL.FPS, 0.9); fs.writeFileSync(path.join(dir, 'f' + String(n).padStart(5, '0') + '.jpg'), Buffer.from(d.split(',')[1], 'base64')); if ((n - from) % 60 === 0) console.log('shard', from, n - from, 'frames', ((Date.now() - t0) / (n - from + 1)).toFixed(0), 'ms/frame'); }
  if (errs.length) console.error('ERRORS:', errs.slice(0, 5)); await b.close();
}
async function video() {
  const total = Math.round(TL.DUR * TL.FPS), N = +arg('shards', 4), dir = process.env.FRAMES_DIR || path.join(ROOT, 'frames'); fs.mkdirSync(dir, { recursive: true });
  const per = Math.ceil(total / N), procs = [];
  for (let i = 0; i < N; i++) procs.push(new Promise(r => { const c = spawn(process.execPath, [__filename, '--shard', i * per, Math.min(total, (i + 1) * per), dir], { stdio: 'inherit' }); c.on('close', r); }));
  const t0 = Date.now(); await Promise.all(procs); console.log('frames done', ((Date.now() - t0) / 1000).toFixed(0), 's');
  const out = path.join(ROOT, 'out', 'video_noaudio.mp4'); fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = spawnSync('/usr/bin/ffmpeg', ['-v', 'error', '-y', '-framerate', String(TL.FPS), '-i', path.join(dir, 'f%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart', out], { stdio: 'inherit' });
  process.exit(r.status);
}
(async () => {
  if (has('shard')) { const i = process.argv.indexOf('--shard'); await shard(+process.argv[i + 1], +process.argv[i + 2], process.argv[i + 3]); }
  else if (has('stills')) await stills(); else if (has('video')) await video(); else console.log('usage: --stills | --video [--shards N]');
})().catch(e => { console.error(e); process.exit(1); });
