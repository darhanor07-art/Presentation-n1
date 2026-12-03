// Renders grade10/index.html in capture mode and checks every bank slide (36..120) in its final state:
// the item's seq / rows / lines are on the slide, all five options "A) …" are present, the answer ellipse sits on opts[ok].
// usage: NODE_PATH=<playwright> node sequences/tools/check_bank_dom.mjs   → prints JSON {checked, bad:[…]}
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(path.join(process.env.NODE_PATH || '/opt/node-tools/node_modules', 'playwright'))); }
const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.resolve(here, '../grade10/index.html');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto('file://' + file + '?capture=1'); await p.evaluate(() => MX.ready);
const res = await p.evaluate(async () => {
  const bad = [], LET = 'ABCDE', clean = s => s.replace(/\s+/g, ' ').trim();
  const sl = MX.deck.slides.filter(s => s.n >= 36), items = window.BANK;
  let n = 36, k = 0;
  const jobs = [];
  ['1.1', '1.2', 'T'].forEach(sh => { jobs.push({ n: n++, div: sh }); items.filter(b => b.sheet === sh).forEach(b => jobs.push({ n: n++, item: b })); });
  if (jobs.length !== 85 || sl.length !== 85) bad.push(['count', jobs.length, sl.length]);
  for (const j of jobs) {
    const s = sl.find(x => x.n === j.n); if (!s) { bad.push([j.n, 'no slide']); continue; }
    if (j.div) { if (s.type !== 'black') bad.push([j.n, 'divider type']); continue; }
    MX.seek(s.S + s.total - 5); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const g = s.X.g, b = j.item, txt = clean(g.innerText.replace(/ /g, ' '));
    const flat = clean(g.textContent.replace(/ /g, ' '));
    const need = [];
    if (b.kind === 'seq') (Array.isArray(b.seq) ? b.seq : b.seq.split(/\s*,\s*/)).forEach(t => t && need.push(t.replace(/[,\s]+$/, '')));
    if (b.kind === 'grid') b.rows.forEach(r => r.forEach(c => c && need.push(c)));
    const chips = [...g.querySelectorAll('.vx-chip')];
    const nsp = x => x.replace(/\s+/g, ''), flatN = nsp(flat);
    need.forEach(t => { if (!flatN.includes(nsp(t))) bad.push([j.n, 'missing text', t]); });
    const fz = el => el ? parseFloat(getComputedStyle(el).fontSize) : 0;
    if (fz(g.querySelector('.vx-tab')) < 24) bad.push([j.n, 'tab font', fz(g.querySelector('.vx-tab'))]);
    chips.forEach(c => { if (fz(c) < 38) bad.push([j.n, 'option font', fz(c)]); });
    const plE = g.querySelector('.vx-plate'); if (fz(plE) < 34) bad.push([j.n, 'rule plate font', fz(plE)]);
    const stE = g.querySelector('.vx-sticky'); if (stE && fz(stE) < 26) bad.push([j.n, 'sticky font', fz(stE)]);
    if (b.kind === 'ops') {
      const lines = g.querySelectorAll('.vx-opline');
      if (lines.length !== b.lines.length) bad.push([j.n, 'ops lines', lines.length]);
      b.lines.forEach((l, i) => { const ns = x => x.replace(/\s+/g, ''); if (!lines[i] || ns(lines[i].textContent) !== ns(l.replace(/\{[a-z0-9:]+\}/g, ''))) bad.push([j.n, 'line text ' + i, lines[i] && lines[i].textContent]); const want = (l.match(/\{[a-z0-9:]+\}/g) || []).length, have = lines[i] ? lines[i].querySelectorAll('svg.vx-sg').length : -1; if (want !== have) bad.push([j.n, 'symbols line ' + i, want, have]); });
      if (!g.querySelector('.vx-opline.q')) bad.push([j.n, 'question line']);
    }
    if (chips.length !== 5) bad.push([j.n, 'chips', chips.length]);
    chips.forEach((c, i) => { if (clean(c.textContent) !== LET[i] + ') ' + b.opts[i]) bad.push([j.n, 'option ' + LET[i], clean(c.textContent)]); });
    const withE = chips.map((c, i) => c.querySelector('svg path') ? i : -1).filter(i => i >= 0);
    if (withE.length !== 1 || withE[0] !== b.ok) bad.push([j.n, 'ellipse on', withE, 'expected', b.ok]);
    const pl = clean(g.textContent);
    if (!pl.includes(clean(b.rule))) bad.push([j.n, 'rule plate', b.rule]);
    if (b.key && !pl.includes('В ключе листа другой ответ')) bad.push([j.n, 'key sticky']);
    if (!b.key && pl.includes('В ключе листа другой ответ')) bad.push([j.n, 'stray key sticky']);
    const notes = s.notes || ''; if (!notes.includes(b.say) || (b.key && !notes.includes(b.key))) bad.push([j.n, 'notes']);
    k++;
  }
  return { checked: k, bad };
});
console.log(JSON.stringify(res)); await b.close(); process.exit(res.bad.length ? 1 : 0);
