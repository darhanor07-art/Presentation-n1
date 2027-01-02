// namaz/preview.mp4: бүкіл презентацияның бейнесі, кадр-кадрымен (сахна мен мәтін бір уақыттан есептеледі, сондықтан баяу компьютерде де біркелкі шығады)
//   node namaz/build/record_preview.js [--fps 15] [--size 960x540] [--speed 1.5] [--jobs 3] [--only 0-3]   (--speed 1 – нақты жылдамдық)
// Слайдтар бірнеше бөлікке бөлініп, қатар түсіріледі де, ffmpeg арқылы қосылады. Әр слайд: камераның ұшуы + сахнаның толық ұзақтығы.
const {chromium} = require('playwright'), {spawn, spawnSync} = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const fps = +arg('fps', 15), speed = +arg('speed', 1.5), [w, h] = arg('size', '960x540').split('x').map(Number), jobs = +arg('jobs', 3), out = path.join(__dirname, '..', 'preview.mp4'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'namaz-prev-'));
const url = 'file://' + path.join(__dirname, '..', 'index.html') + '?static=1&msaa=1';
(async () => {
  const errs = [], t0 = Date.now(), all = [];   // әр бөлікке жеке браузер: бір браузердің беттері бір ғана графика процесін бөліседі
  const open = async () => { const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}); all.push(b); const p = await b.newPage({viewport: {width: w, height: h}}); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForFunction(() => document.title === 'ok' || document.body.dataset.err, null, {timeout: 90000}); await p.evaluate(([w, h]) => { DECK.res(w, h); const s = NZ.sun.shadow; s.mapSize.set(1024, 1024); if (s.map) { s.map.dispose(); s.map = null; } NZ.R.shadowMap.autoUpdate = false; }, [w, h]); return p; };
  const p0 = await open(), info = await p0.evaluate(() => NZ.SC.map((s, i) => ({lead: DECK.lead(i, i - 1), end: s.end}))); await all.pop().close();
  const [a, z] = arg('only', `0-${info.length - 1}`).split('-').map(Number), list = []; for (let i = a; i <= z; i++) list.push(i);
  const hold = i => info[i].end + (i === info.length - 1 ? 2.5 : .4), frames = i => Math.round((info[i].lead + hold(i)) * fps / speed); let k = 0, done = 0; const total = list.reduce((s, i) => s + frames(i), 0);
  await Promise.all(Array.from({length: Math.min(jobs, list.length)}, async () => { const p = await open();
    while (k < list.length) { const i = list[k++], f = path.join(tmp, String(i).padStart(2, '0') + '.mp4');
      const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-threads', '1', '-pix_fmt', 'yuv420p', '-crf', '25', '-preset', 'medium', f], {stdio: ['pipe', 'inherit', 'inherit']});
      const write = q => new Promise(r => ff.stdin.write(q) ? r() : ff.stdin.once('drain', r));
      for (let n = 0, N = frames(i); n < N; n++) { await p.evaluate(([i, tau, tf, sh]) => { NZ.R.shadowMap.needsUpdate = sh; DECK.frame(i, tau, i - 1, tf); NZ.R.getContext().finish(); }, [i, n / fps * speed, i ? hold(i - 1) : 0, n % 2 === 0]); await write(await p.screenshot({type: 'jpeg', quality: 90})); done++; }
      ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(`слайд ${i + 1} дайын · ${done}/${total} кадр · ${((Date.now() - t0) / 1000).toFixed(0)} с`); } }));
  await Promise.all(all.map(b => b.close())); const lst = path.join(tmp, 'list.txt'); fs.writeFileSync(lst, list.map(i => `file '${path.join(tmp, String(i).padStart(2, '0') + '.mp4')}'`).join('\n'));
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', '-movflags', '+faststart', out], {stdio: 'inherit'}); fs.rmSync(tmp, {recursive: true, force: true});
  console.log(out, (fs.statSync(out).size / 1e6).toFixed(1) + ' МБ', (total / fps).toFixed(0) + ' с', 'қате: ' + (errs.slice(0, 3).join(' | ') || 'жоқ'));
})();
