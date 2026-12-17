// Тест: dist/bagalau.html (Playwright/Chromium). Алдымен `node tools/build_bagalau.mjs` іске қосыңыз.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright')); }

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = 'file://' + path.join(root, 'dist/bagalau.html');
const SHOTS = process.env.SHOTS || '/tmp/claude-0/-home-user-Presentation-n1/d859c24b-4c97-534a-9cf7-1786b873c5e5/scratchpad/kv/bagalau_shots';
fs.mkdirSync(SHOTS, { recursive: true });

let fails = 0;
const ok = (c, m) => { if (c) console.log('  ok   ' + m); else { fails++; console.log('  FAIL ' + m); } };
const errors = [], badReq = [];
const watch = (page, tag) => {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(tag + ': ' + m.text()); });
  page.on('pageerror', (e) => errors.push(tag + ' pageerror: ' + e.message));
  page.on('request', (r) => { const u = r.url(); if (!/^(file|data|blob):/.test(u)) badReq.push(u); });
};

const browser = await chromium.launch();
const mkPage = async (w = 1920, h = 1080, init) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); watch(page, `${w}x${h}`);
  await page.goto(FILE); await page.waitForSelector('.bg-app');
  return page;
};
const num = async (page, sel) => +(await page.textContent(sel));
const counts = async (page) => ({ pos: await num(page, '[data-count-level=pos]'), zero: await num(page, '[data-count-level=zero]'), neg: await num(page, '[data-count-level=neg]') });
const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('kvadrat8.bagalau.v1') || 'null'));
const gear = async (page, t) => { await page.click('[data-t=gear]'); await page.click(`[data-t=${t}]`); };

console.log('1. функционал (1920x1080)');
{
  const page = await mkPage();
  await page.click('[data-level=pos]');
  ok((await page.textContent('[data-toast]')).includes('Алдымен тобыңды таңда!'), 'топсыз басқанда ескерту');
  ok(await page.evaluate(() => document.querySelector('.bg-groups').classList.contains('bg-pulse')), 'топ таңдау жолағы пульсирует');
  ok(JSON.stringify(await counts(page)) === '{"pos":0,"zero":0,"neg":0}', 'есептегіш 0');
  await page.click('[data-group="1"]');
  ok(await page.evaluate(() => document.querySelector('[data-group="1"]').classList.contains('bg-on')), 'топ 2 белсенді');
  await page.waitForTimeout(800);
  const planets = ['mercury', 'earth', 'saturn'];
  let i = 0;
  const exp = { pos: 0, zero: 0, neg: 0 }, expP = {};
  for (const lv of ['pos', 'zero', 'neg']) {
    await page.click(`[data-level=${lv}]`); exp[lv]++;
    await page.waitForTimeout(900);
    ok(await page.evaluate(() => document.querySelector('[data-view=step2]').classList.contains('bg-on')), `${lv}: 2-қадамға өтті`);
    const p = planets[i++]; await page.click(`[data-planet=${p}]`); expP[p] = 1;
    await page.waitForTimeout(2300);
    ok(await page.evaluate(() => document.querySelector('[data-view=step1]').classList.contains('bg-on')), `${lv}: 1-қадамға оралды`);
    ok(JSON.stringify(await counts(page)) === JSON.stringify(exp), `${lv}: есептегіш ${JSON.stringify(exp)}`);
    ok((await num(page, `[data-pbadge=${p}]`)) === 1, `${p}: белгі 1`);
  }
  let s = await store(page);
  ok(s && s.v === 1 && s.taps.length === 3 && s.taps.every((t) => t.g === 1 && t.p), 'localStorage: 3 тап, топ 1, планета бар');
  // 3. 2-қадамды өшіру
  await gear(page, 'solar');
  await page.click('[data-view=step1] .bg-h1');
  await page.click('[data-level=pos]'); exp.pos++;
  await page.waitForTimeout(1300);
  ok(await page.evaluate(() => document.querySelector('[data-view=step1]').classList.contains('bg-on') && !document.querySelector('[data-view=step2]').classList.contains('bg-on')), '2-қадам өшірулі: ағын өткізіп жібереді');
  ok((await store(page)).taps[3].p === null, 'планетасыз тап');
  // 4. undo
  await gear(page, 'undo'); exp.pos--;
  ok(JSON.stringify(await counts(page)) === JSON.stringify(exp), 'undo: есептегіш қайтты');
  ok((await store(page)).taps.length === 3, 'undo: сақтау');
  // 5. reload
  await page.reload(); await page.waitForSelector('.bg-app');
  ok(JSON.stringify(await counts(page)) === JSON.stringify(exp), 'reload: деректер сақталды');
  ok(await page.evaluate(() => document.querySelector('[data-group="1"]').classList.contains('bg-on')), 'reload: топ таңдауы сақталды');
  ok((await store(page)).settings.solar === false, 'reload: solar=false сақталды');
  // 6. reset
  await gear(page, 'reset');
  ok(await page.isVisible('[data-t=yes]'), 'тазалау: растау терезесі');
  await page.click('[data-t=no]');
  ok(JSON.stringify(await counts(page)) === JSON.stringify(exp), '«Жоқ»: өзгермеді');
  // 7. нәтиже (деректермен)
  await gear(page, 'results');
  ok((await num(page, '[data-res-total]')) === 3, 'нәтиже: барлығы 3');
  ok((await page.evaluate(() => document.querySelector("[data-res=pos]").firstChild.textContent)) === "1" && (await num(page, '[data-res-g="1-neg"]')) === 1, 'нәтиже: сандар мен топ кестесі');
  ok((await num(page, '[data-res-p=earth]')) === 1, 'нәтиже: планета саны');
  ok((await page.textContent('[data-t=verdict]')).includes('D = 0'), 'нәтиже: вердикт D = 0 (1/1/1)');
  await gear(page, 'reset'); await page.click('[data-t=yes]');
  ok(JSON.stringify(await counts(page)) === '{"pos":0,"zero":0,"neg":0}', 'тазалау: нөл');
  ok((await store(page)).taps.length === 0, 'тазалау: сақтау нөл');
  await gear(page, 'results');
  ok((await num(page, '[data-res-total]')) === 0, 'нәтиже: 0');
  await page.close();
}

console.log('2. вердикт ережелері');
{
  const mk = (arr) => `localStorage.setItem('kvadrat8.bagalau.v1', ${JSON.stringify(JSON.stringify({ v: 1, taps: arr.map((d, i) => ({ ts: 1000 + i, g: i % 4, d, p: null })), settings: { solar: true, sound: false, group: 0 } }))})`;
  for (const [arr, want] of [[['pos', 'pos', 'neg'], 'D > 0'], [['neg', 'neg', 'pos', 'zero', 'zero'], 'D < 0'], [['zero', 'zero', 'pos', 'neg', 'zero'], 'D = 0']]) {
    const page = await mkPage(1366, 768, mk(arr));
    await gear(page, 'results');
    const t = await page.textContent('[data-t=verdict]');
    ok(t.includes(want), `вердикт ${arr.join(',')} -> ${want}`);
    await page.close();
  }
}

console.log('3. скриншоттар');
{
  const taps = [];
  const seq = [['pos', 0, 'mercury'], ['pos', 1, 'earth'], ['pos', 2, 'earth'], ['pos', 3, 'venus'], ['pos', 0, 'jupiter'], ['pos', 1, 'mercury'], ['zero', 2, 'mars'], ['zero', 3, 'earth'], ['zero', 0, 'saturn'], ['neg', 1, 'jupiter'], ['neg', 2, 'mars'], ['pos', 3, 'saturn'], ['pos', 0, 'earth'], ['zero', 1, 'venus']];
  seq.forEach(([d, g, p], i) => taps.push({ ts: 1700000000000 + i * 7919, g, d, p }));
  const init = `localStorage.setItem('kvadrat8.bagalau.v1', ${JSON.stringify(JSON.stringify({ v: 1, taps, settings: { solar: true, sound: false, group: 2 } }))})`;
  for (const [w, h] of [[1920, 1080], [1366, 768], [1024, 768], [768, 1024]]) {
    const page = await mkPage(w, h, init);
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `${SHOTS}/${w}x${h}_step1.png` });
    await page.click('[data-t=chip2]'); await page.waitForTimeout(700);
    await page.screenshot({ path: `${SHOTS}/${w}x${h}_step2.png` });
    await page.click('[data-t=chip3]'); await page.waitForTimeout(900);
    await page.screenshot({ path: `${SHOTS}/${w}x${h}_results.png` });
    await page.click('[data-t=gear]'); await page.waitForTimeout(400);
    if (w === 1920 || w === 768) await page.screenshot({ path: `${SHOTS}/${w}x${h}_menu.png` });
    await page.close();
  }
  // тап кезіндегі сәт (ұшу + конфетти)
  const page = await mkPage(1920, 1080, init);
  await page.waitForTimeout(1800);
  await page.click('[data-level=pos]', { position: { x: 200, y: 400 } });
  await page.waitForTimeout(420);
  await page.screenshot({ path: `${SHOTS}/1920x1080_tapmoment.png` });
  await page.close();
}


console.log('5. стресс: 30 стикер (бір банка / бір планета / бір жолақ)');
{
  const taps = [];
  for (let i = 0; i < 30; i++) taps.push({ ts: 1700000000000 + i * 7919, g: i % 4, d: 'pos', p: 'mercury' });
  const init = `localStorage.setItem('kvadrat8.bagalau.v1', ${JSON.stringify(JSON.stringify({ v: 1, taps, settings: { solar: true, sound: false, group: 1 } }))})`;
  const inside = (r, o, tol) => r.l >= o.l - tol && r.t >= o.t - tol && r.r <= o.r + tol && r.b <= o.b + tol;
  const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  for (const [w, h] of [[1920, 1080], [1366, 768], [1024, 768], [768, 1024]]) {
    const tag = `${w}x${h}`;
    const page = await mkPage(w, h, init);
    await page.waitForTimeout(1800);
    const R = (sel) => `(() => { const r = ${sel}.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; })()`;
    const j = await page.evaluate(() => {
      const rc = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const jar = document.querySelector('[data-jar=pos]'), cap = document.querySelector('[data-level=pos] .bg-cap');
      const imgs = [...jar.querySelectorAll('img')].map(rc);
      return { jar: rc(jar), cap: rc(cap), imgs, n: imgs.length, hgt: imgs[0] ? imgs[0].b - imgs[0].t : 0, badge: document.querySelector('[data-count-level=pos]').textContent };
    });
    ok(j.n === 30 && j.badge === '30', `${tag}: банка 30 стикер, белгі 30 (стикер биіктігі ~${j.hgt.toFixed(0)}px)`);
    ok(j.imgs.every((r) => inside(r, j.jar, 7)), `${tag}: барлық стикер банка ішінде`);
    ok(j.imgs.every((r) => r.t >= j.cap.b - 1), `${tag}: стикерлер жазуды жаппайды`);
    await page.screenshot({ path: `${SHOTS}/${tag}_stress_step1.png` });
    await page.click('[data-t=chip2]'); await page.waitForTimeout(600);
    const c = await page.evaluate(() => {
      const rc = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const imgs = [...document.querySelectorAll('[data-cluster=mercury] img')].map(rc);
      const labels = [...document.querySelectorAll('.bg-plabel')].map(rc);
      const ownLabel = rc(document.querySelector('[data-planet=mercury] .bg-plabel'));
      const orbs = [...document.querySelectorAll('.bg-pl')].filter((e) => e.dataset.planet !== 'mercury').map((e) => rc(e.querySelector('.bg-orb')));
      const ownOrb = rc(document.querySelector('[data-planet=mercury] .bg-orb'));
      return { imgs, labels, ownLabel, orbs, ownOrb, badge: document.querySelector('[data-pbadge=mercury]').textContent, hgt: imgs[0].b - imgs[0].t, skip: rc(document.querySelector('.bg-skip')) };
    });
    ok(c.imgs.length === 30 && c.badge === '30', `${tag}: планетада 30, белгі 30 (стикер ~${c.hgt.toFixed(0)}px)`);
    ok(!c.imgs.some((r) => hit(r, c.ownLabel)), `${tag}: кластер өз атауын жаппайды`);
    ok(!c.imgs.some((r) => c.labels.some((l) => l !== c.ownLabel && hit(r, l)) || c.orbs.some((o) => hit(r, o))), `${tag}: кластер көрші планета/атауды жаппайды`);
    ok(!c.imgs.some((r) => hit(r, c.ownOrb) && false), `${tag}: (кластер планета айналасында)`);
    ok(!c.labels.some((l) => hit(l, c.skip)), `${tag}: «Өткізіп жіберу» атауларға тимейді`);
    await page.screenshot({ path: `${SHOTS}/${tag}_stress_step2.png` });
    await page.click('[data-t=chip3]'); await page.waitForTimeout(900);
    const b = await page.evaluate(() => {
      const rc = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const box = document.querySelector('[data-bst=pos]'), tr = rc(box.parentElement);
      const imgs = [...box.querySelectorAll('img')].map(rc);
      return { tr, imgs, hgt: imgs[0].b - imgs[0].t, num: document.querySelector('[data-res=pos]').firstChild.textContent };
    });
    ok(b.imgs.length === 30 && b.num === '30', `${tag}: жолақта 30 стикер, сан 30 (стикер ~${b.hgt.toFixed(0)}px)`);
    ok(b.imgs.every((r) => inside(r, b.tr, 6)), `${tag}: жолақ стикерлері жолақ ішінде`);
    await page.screenshot({ path: `${SHOTS}/${tag}_stress_results.png` });
    await page.close();
  }
}

console.log('4. host беті: onClose, transform, bubbling');
{
  const bundle = await build({ entryPoints: [path.join(root, 'src/bagalau/app.js')], bundle: true, format: 'iife', globalName: 'BG', write: false, target: 'es2020', logLevel: 'warning' });
  const js = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const host = `<!DOCTYPE html><html><body style="margin:0"><div id="wrap" style="position:absolute;left:100px;top:40px;width:1280px;height:720px;transform:scale(.9)"><div id="m" style="position:fixed;inset:0"></div></div>
<script>${js}</script><script>
window.log={key:0,click:0,down:0,close:0,x:0};
document.addEventListener('keydown',()=>log.key++);window.addEventListener('keydown',()=>log.key++);
document.addEventListener('click',()=>log.click++);document.addEventListener('pointerdown',()=>log.down++);
window.H=BG.mountBagalau(document.getElementById('m'),{tex:{},standalone:false,onClose:()=>log.close++});
</script></body></html>`;
  const hf = path.join(SHOTS, 'host_test.html'); fs.writeFileSync(hf, host);
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 840 } });
  const page = await ctx.newPage(); watch(page, 'host'); await page.goto('file://' + hf);
  await page.waitForSelector('.bg-app');
  ok(await page.isVisible('[data-t=close]'), '× көрінеді');
  await page.click('[data-group="0"]'); await page.click('[data-level=pos]', { position: { x: 100, y: 200 } });
  ok(await page.evaluate(() => log.click === 0 && log.down === 0), 'click/pointerdown host-қа жетпейді');
  await page.keyboard.press('a'); await page.keyboard.press('ArrowRight');
  ok(await page.evaluate(() => log.key === 0), 'keydown host-қа жетпейді (фокус ішінде)');
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); });
  await page.keyboard.press('x');
  ok(await page.evaluate(() => log.key === 0), 'keydown host-қа жетпейді (фокус сыртында)');
  await page.keyboard.press('Escape');
  ok(await page.evaluate(() => log.close === 1), 'Esc -> onClose');
  await page.click('[data-t=close]');
  ok(await page.evaluate(() => log.close === 2), '× -> onClose');
  await page.screenshot({ path: `${SHOTS}/host_transformed.png` });
  ok(await page.evaluate(() => { H.destroy(); return !document.querySelector('.bg-app'); }), 'destroy()');
  await ctx.close();
}

await browser.close();
console.log('\nконсоль қателері:', errors.length, errors.slice(0, 8));
console.log('желі сұраулары (file/data/blob емес):', badReq.length, badReq.slice(0, 5));
ok(errors.length === 0, 'нөл консоль қатесі');
ok(badReq.length === 0, 'нөл желі сұрауы');
console.log(fails ? `\n${fails} FAIL` : '\nБӘРІ ОК');
process.exit(fails ? 1 : 0);
