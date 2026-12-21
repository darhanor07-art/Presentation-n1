// АТТ №1 және №2 — барлық 40 есептің шешімдері: content/solutions_kz.js → solutions/*.html → solutions/*.pdf (A4).
// node tools/make_solutions.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = async (p) => (await import(pathToFileURL(path.join(root, p)).href)).default;
const SOL = await imp('content/solutions_kz.js');
const DECKS = { att1: await imp('content/att1.js'), att2: await imp('content/att2.js') };
const SHOWN = { att1: await imp('content/deck1.js'), att2: await imp('content/deck2.js') };   // нумерация слайдов — по готовым колодам
const OUT_DIR = path.join(root, 'solutions');
const BASE = 'ATT-geometriya-sheshimder';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// m_a, h_AC → төменгі индекс; «…» ішіндегі математика өзгермейді
const rich = (s) => esc(s).replace(/([A-Za-z])_(\{([^}]*)\}|([A-Za-z0-9]+))/g, (m, b, _x, br, w) => `${b}<sub>${br || w}</sub>`);
const LET = 'ABCDE';

function deckIndex(key) {
  const d = SHOWN[key]; const map = {}; let ex = 0;
  d.slides.forEach((s, i) => { if (s.kind === 'example') { ex++; map[s.num] = { ex, slide: i + 1 }; } });
  return map;
}

function answerKey(key) {
  const P = SOL[key].problems;
  const row = (a, b) => `<tr>${P.slice(a, b).map((p) => `<td><div class="kn">№${p.n}</div><div class="kl">${p.ans}</div><div class="kv">${rich(p.val)}</div></td>`).join('')}</tr>`;
  return `<table class="key">${row(0, 10)}${row(10, 20)}</table>`;
}

function problemBlock(key, p, exMap) {
  const deck = DECKS[key]; const ch = deck.chapters[p.ch];
  const ex = exMap[p.n];
  const tag = ex
    ? `<span class="chip ex">Презентацияда: ${ex.ex}-мысал · ${ex.slide}-слайд</span>`
    : '<span class="chip self">Өз бетіңше — файлдан</span>';
  const steps = p.steps.map((s) => `<li>${rich(s)}</li>`).join('');
  const alt = p.alt ? `<div class="alt"><b>Басқа тәсіл.</b> ${rich(p.alt.replace(/^Басқа тәсіл:\s*/, ''))}</div>` : '';
  const note = p.note ? `<div class="note"><b>Мұғалімге ескерту.</b> ${rich(p.note)}</div>` : '';
  return `<section class="prob" id="${key}-${p.n}">
  <div class="ph"><span class="pn">№${p.n}</span><span class="chip type">${esc(ch.name.kz)}</span>${tag}</div>
  <div class="pb">
    <figure><img src="img/${key}_${String(p.n).padStart(2, '0')}.png" alt="№${p.n} түпнұсқа шарты"><figcaption>Файлдағы түпнұсқа шарты</figcaption></figure>
    <div class="pt">
      <div class="lbl">Шарты</div><p class="cond">${rich(p.cond)}</p>
      <div class="lbl">Шешуі</div><ol>${steps}</ol>${alt}${note}
      <div class="ans">Жауабы: <b>${p.ans}) ${rich(p.val)}</b></div>
    </div>
  </div>
</section>`;
}

function lessonPlan(key) {
  const d = SHOWN[key]; const N = d.slides.length; const k = d.num; const title = DECKS[key].title.kz;
  const firstCh = d.slides.findIndex((s) => s.kind === 'chapter') + 1; const sum = d.slides.findIndex((s) => s.kind === 'summary') + 1;
  const rest = Object.values(d.chapters).flatMap((c) => c.file.filter((n) => !c.ex.includes(n))).sort((a, b) => a - b);
  const rows = [
    ['Сабақтың сұрағы (ілмек)', '1', '2 мин', 'Тақырып: ' + title + '. Экрандағы сұраққа бірден жауап бермейміз — сабақтың соңында ораламыз.'],
    ['Түсіндірме («видеоролик»)', '2–' + (firstCh - 1), '10 мин', 'Әр басу — бір жол. Сызба парақта өзі сызылады, мұғалім түсіндіреді (N — сөйлеу мәтіні).'],
    ['Талдау: 5 тип × 2 мысал', firstCh + '–' + (sum - 2), '20 мин', 'Тип сайын: тип картасы → шарты → Дано/Найти → шешуі жол-жолымен → дұрыс нұсқа дөңгелектенеді.'],
    ['Сұраққа жауап', String(sum - 1), '2 мин', 'Камера бүкіл парақты көрсетеді, сосын басындағы сұраққа жауап береміз.'],
    ['Өз бетіңше', String(sum), '10 мин', 'Файлдағы қалған есептер: №' + rest.join(', ') + '. Аяқталмағаны — үйге.'],
    ['Қорытынды', String(sum), '1 мин', 'Қай тип қиын болды? Жауаптар — осы файлдағы кестеде.'],
  ];
  return `<div class="box plan"><div class="lbl">${k}-сабақтың жоспары (45 мин) · презентация: att${k}.html (орысша), ${N} слайд</div>
  <table class="pl"><tr><th>Кезең</th><th>Слайд</th><th>Уақыт</th><th>Не істейміз</th></tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;
}

function section(key) {
  const S = SOL[key]; const deck = DECKS[key]; const exMap = deckIndex(key);
  const types = Object.entries(deck.chapters).map(([k, c]) => `<li><b>${esc(c.name.kz)}:</b> №${c.file.join(', ')}${c.ex.length ? ` <span class="muted">(мысал: №${c.ex.join(', №')})</span>` : ''}</li>`).join('');
  return `<div class="sec">
  <h2>${esc(S.title)}</h2>
  <div class="two">
    <div class="box"><div class="lbl">Қажетті формулалар</div><ul>${S.formulas.map((f) => `<li>${rich(f)}</li>`).join('')}</ul></div>
    <div class="box"><div class="lbl">Есептердің типтері</div><ul>${types}</ul></div>
  </div>
  ${lessonPlan(key)}
  ${S.problems.map((p) => problemBlock(key, p, exMap)).join('\n')}
</div>`;
}

const css = `
@page { size: A4; margin: 13mm 13mm 14mm 13mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: Inter, 'DejaVu Sans', sans-serif; font-size: 10.4pt; line-height: 1.42; color: #17151f; }
h1 { font: 800 21pt/1.15 Inter, sans-serif; margin: 0 0 2mm; letter-spacing: -0.01em; }
h2 { font: 800 14.5pt/1.2 Inter, sans-serif; margin: 0 0 3mm; padding: 2.2mm 3.5mm; background: #1d1b33; color: #fff; border-radius: 2.5mm; }
.sub { color: #4b4860; margin: 0 0 4mm; font-size: 10.5pt; }
.legend { display: flex; gap: 4mm; flex-wrap: wrap; margin: 0 0 4mm; font-size: 9.2pt; color: #3b3850; }
.lbl { font: 700 8.2pt/1 'JetBrains Mono', monospace; letter-spacing: 0.08em; text-transform: uppercase; color: #6d5bd0; margin: 2.2mm 0 1.2mm; }
.key { width: 100%; border-collapse: separate; border-spacing: 1.2mm; margin: 0 0 3mm -1.2mm; }
.key td { width: 10%; text-align: center; border: 0.35mm solid #d9d4f2; border-radius: 1.8mm; padding: 1.2mm 0.5mm 1.4mm; background: #faf9ff; vertical-align: top; }
.kn { font-size: 7.8pt; color: #6b6880; } .kl { font: 800 14pt/1.1 Inter, sans-serif; color: #2b2066; } .kv { font-size: 7.6pt; color: #3b3850; }
.keyh { font: 700 10.5pt Inter, sans-serif; margin: 3mm 0 0.5mm; }
.sec { break-before: page; }
.two { display: grid; grid-template-columns: 1.25fr 1fr; gap: 3mm; margin: 0 0 3.5mm; }
.box { border: 0.35mm solid #e2def5; border-radius: 2.5mm; padding: 0.5mm 3.5mm 2mm; background: #fbfaff; font-size: 9.2pt; }
.box ul { margin: 0; padding-left: 4.5mm; } .box li { margin: 0.6mm 0; }
.muted { color: #7c7894; }
.plan { margin: 0 0 3.5mm; } .pl { width: 100%; border-collapse: collapse; font-size: 8.8pt; } .pl th { text-align: left; font-weight: 700; color: #4a3aa8; padding: 0.8mm 1.5mm; border-bottom: 0.35mm solid #d9d4f2; } .pl td { padding: 0.9mm 1.5mm; border-bottom: 0.25mm solid #ece9f7; vertical-align: top; } .pl td:nth-child(2), .pl td:nth-child(3) { white-space: nowrap; }
.prob { break-inside: avoid; border: 0.35mm solid #e4e1ee; border-radius: 3mm; padding: 2.6mm 3.2mm 3mm; margin: 0 0 3.2mm; }
.ph { display: flex; align-items: center; gap: 2mm; flex-wrap: wrap; margin-bottom: 1.5mm; }
.pn { font: 800 15pt/1 Inter, sans-serif; color: #1d1b33; margin-right: 1mm; }
.chip { font-size: 8.4pt; font-weight: 600; padding: 0.8mm 2.4mm; border-radius: 5mm; }
.chip.type { background: #efeaff; color: #4a3aa8; }
.chip.ex { background: #fff1d6; color: #8a5200; }
.chip.self { background: #e8f6ec; color: #1d6b3a; }
.pb { display: grid; grid-template-columns: 74mm 1fr; gap: 4mm; align-items: start; }
figure { margin: 0; } figure img { width: 74mm; display: block; border: 0.3mm solid #eceaf3; border-radius: 1.5mm; }
figcaption { font-size: 7.4pt; color: #8a879c; margin-top: 0.8mm; }
.cond { margin: 0; }
ol { margin: 0; padding-left: 5mm; } ol li { margin: 0.9mm 0; padding-left: 0.5mm; }
.alt { margin-top: 1.6mm; padding: 1.4mm 2.4mm; border-left: 0.9mm solid #6d5bd0; background: #f6f4ff; border-radius: 1mm; font-size: 9.6pt; }
.note { margin-top: 1.6mm; padding: 1.4mm 2.4mm; border-left: 0.9mm solid #e0a100; background: #fff8e1; border-radius: 1mm; font-size: 9.4pt; }
.ans { margin-top: 2mm; display: inline-block; padding: 1.2mm 3mm; border-radius: 2mm; background: #e7f7ec; color: #145c2e; border: 0.35mm solid #9fd8b2; font-size: 10.6pt; }
.ans b { font-weight: 800; }
sub { font-size: 72%; }
.foot { margin-top: 4mm; font-size: 8.4pt; color: #7c7894; }
`;

const html = `<!DOCTYPE html><html lang="kk"><head><meta charset="utf-8"><title>АТТ · Геометрия · 11-сынып — барлық есептердің шешімдері</title><style>${css}</style></head><body>
<h1>АТТ · Геометрия · 11-сынып — барлық 40 есептің шешімдері</h1>
<p class="sub">№1: үшбұрыштардың анықтамасы, түрлері, элементтері · №2: Пифагор, Евклид, синустар және косинустар теоремалары. Әр есептің жанында файлдағы түпнұсқа шарты, қазақша аудармасы және шешу жолы берілген.</p>
<div class="legend"><span class="chip ex">Презентацияда: k-мысал</span> — сабақта бірге талданатын есеп <span class="chip self">Өз бетіңше — файлдан</span> — оқушылар өздері шығаратын есеп <span class="note" style="margin:0;padding:0.6mm 2mm">сары жолақ</span> — файлдағы баспа қатесі туралы ескерту</div>
<div class="lbl">Жауаптар кестесі</div>
<div class="keyh">АТТ №1</div>${answerKey('att1')}
<div class="keyh">АТТ №2</div>${answerKey('att2')}
<p class="foot">Барлық жауаптар сандық түрде қайта есептеліп тексерілді. Файлдағы баспа қателері: №1 файлда №5 (артық сөз), №18 («стругольников»); №2 файлда бірінші беттегі «c² = m·n» (дұрысы h² = m·n), №9 («AH = 6», суретте BH = 6), №11 («∠ACB = 45°», суретте ∠ABC = 45°).</p>
${section('att1')}
${section('att2')}
</body></html>`;

fs.mkdirSync(OUT_DIR, { recursive: true });
const htmlPath = path.join(OUT_DIR, BASE + '.html');
fs.writeFileSync(htmlPath, html);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
const pdfPath = path.join(OUT_DIR, BASE + '.pdf');
await page.pdf({ path: pdfPath, format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: '<div style="width:100%;font:8px Inter,sans-serif;color:#8a879c;text-align:center">АТТ · Геометрия · шешімдер — <span class="pageNumber"></span> / <span class="totalPages"></span></div>' });
await browser.close();
console.log('written', path.relative(root, htmlPath), path.relative(root, pdfPath), (fs.statSync(pdfPath).size / 1024).toFixed(0) + ' KB');
