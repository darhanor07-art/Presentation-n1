// node build/lab.js  -> stills/lab_faces.jpg, lab_cast.jpg, lab_hands.jpg   (env PW_PATH, LAB=faces,cast,hands)
const { chromium } = require(process.env.PW_PATH || '/opt/node-tools/node_modules/playwright'); const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..'), URL = 'file://' + path.join(ROOT, 'index.html') + '?capture=1&lab=1';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const page = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 }), errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(URL); await page.waitForFunction(() => document.body.dataset.ready || document.body.dataset.err, null, { timeout: 180000 });
  const e = await page.evaluate(() => document.body.dataset.err || ''); if (e) throw new Error(e);
  for (const n of (process.env.LAB || 'faces,cast,hands').split(',')) {
    const d = await page.evaluate(n => window.__lab(n), n); fs.writeFileSync(path.join(ROOT, 'stills', 'lab_' + n + '.jpg'), Buffer.from(d.split(',')[1], 'base64')); console.log('lab', n);
  }
  if (errs.length) console.error('ERRORS:\n' + errs.slice(0, 8).join('\n')); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
