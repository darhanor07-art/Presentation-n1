// Баяндамашы мәтіні: қай слайдта не айтылады → namaz/namaz-speaker.docx
// Деректер: build/speakers.json (gen_docs.py жасайды). Іске қосу: node namaz/build/make_docx.js
const fs = require('fs'), path = require('path');
const {Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType, HeadingLevel, BorderStyle, Footer, PageNumber, LevelFormat} = require('docx');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'speakers.json'), 'utf8')), FONT = 'Arial', W = 9026;   // A4, 1" өрістер
const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
const COL = {'Кіріспе': ['5B4A1E', 'F6EFDB'], 'Таң': ['A5503F', 'FBE9E3'], 'Бесін': ['1C6B52', 'E0F2EA'], 'Екінті': ['8A5A0C', 'FBF0D3'], 'Ақшам': ['8C2444', 'F8E1E8'], 'Құптан': ['1B4A6B', 'DFECF4'], 'Қорытынды': ['5B4A1E', 'F6EFDB']};
const pc = p => COL[p.split(' · ')[0]];
const T = (text, o = {}) => new TextRun({text, font: FONT, size: o.size || 22, bold: o.bold, italics: o.it, color: o.color});
const P = (runs, o = {}) => new Paragraph({spacing: {after: o.after ?? 120, before: o.before ?? 0, line: o.line}, children: runs, keepNext: o.keep, keepLines: o.lines, ...(o.extra || {})});
const H1 = (t, o = {}) => new Paragraph({heading: HeadingLevel.HEADING_1, pageBreakBefore: !!o.br, children: [T(t, {size: 30, bold: true})]});
const cell = (text, w, o = {}) => new TableCell({width: {size: w, type: WidthType.DXA}, margins: {top: 70, bottom: 70, left: 110, right: 110}, shading: o.fill ? {type: ShadingType.CLEAR, color: 'auto', fill: o.fill} : undefined,
  children: [new Paragraph({alignment: o.al, children: [T(text, {bold: o.bold, color: o.color, size: o.size || 20})]})]});
const table = (cols, head, rows) => new Table({width: {size: W, type: WidthType.DXA}, columnWidths: cols, rows: [new TableRow({tableHeader: true, cantSplit: true, children: head.map((h, i) => cell(h, cols[i], {bold: true, fill: 'E9E4DA'}))}), ...rows.map(r => new TableRow({cantSplit: true, children: r}))]});
// [..] ескертулер көлбеу, сұр: дауыстап оқылмайды
const speech = t => t.split(/(\[[^\]]+\])/).filter(Boolean).map(x => x[0] === '[' ? T(x, {it: true, color: '7A7A7A', size: 21}) : T(x, {size: 24}));
const c = [];
c.push(new Paragraph({heading: HeadingLevel.TITLE, children: [T(`«${D.title}»: баяндамашы мәтіні`, {size: 42, bold: true})]}));
c.push(P([T(D.subtitle + '.', {size: 24, color: '444444'})]));
c.push(P([T('Басты сұрақ: ', {bold: true}), T(`«${D.hook}» 2-слайдта қойылады. Жауабы 24-слайдта: «${D.answer}»`)], {after: 100}));
c.push(P([T('Ұзақтығы: ', {bold: true}), T(`≈ ${mmss(D.total)}. Сабырлы қарқын (${D.wpm} сөз/мин), кідірістер мен камераның ұшуы қоса есептелген.`)], {after: 200}));
c.push(H1('Презентацияны басқару'));
for (const [k, v] of [['→ немесе Space', 'келесі слайд'], ['←', 'алдыңғы слайд'], ['N', 'осы мәтін экранның төменгі жағында ашылады'], ['F', 'толық экран'], ['E', 'мәтінді экранда түзету'], ['Ctrl+S', 'түзетілген нұсқаны файлға сақтау']])
  c.push(new Paragraph({numbering: {reference: 'dots', level: 0}, spacing: {after: 50}, children: [T(k + ' – ', {bold: true}), T(v)]}));
c.push(P([T('Кеңес: камера келесі слайдқа ұшып жатқанда (3–5 секунд) сөйлемеңіз. Тақырып шыққанда бастаңыз. Тік жақшадағы сөз дауыстап оқылмайды: ол кідіріс, экрандағы сәт немесе дереккөз туралы ескерту.', {it: true, size: 20, color: '555555'})], {before: 100, after: 200}));
c.push(H1('Слайдтар мен уақыт'));
let acc = 0; const cw = [620, 2900, 3906, 800, 800];
c.push(table(cw, ['№', 'Бөлім', 'Слайд', 'Басы', 'Ұзақ.'], D.slides.map(s => { const [col, bg] = pc(s.part), r = [cell(String(s.n), cw[0], {fill: bg}), cell(s.part, cw[1], {fill: bg, color: col, bold: true, size: 18}), cell(s.title, cw[2], {fill: bg}), cell(mmss(acc), cw[3], {fill: bg}), cell(mmss(s.secs), cw[4], {fill: bg})]; acc += s.secs; return r; })));
c.push(H1('Толық мәтін'));
let pv = '';
for (const s of D.slides) { const [col] = pc(s.part);
  if (s.part !== pv) { pv = s.part; c.push(P([T(s.part.toUpperCase(), {bold: true, size: 20, color: col})], {before: 260, after: 0, keep: true})); }
  c.push(new Paragraph({heading: HeadingLevel.HEADING_2, children: [T(`${s.n}. ${s.title}`, {size: 27, bold: true, color: col}), T(`   ≈ ${mmss(s.secs)}`, {size: 20, color: '888888'})]}));
  c.push(P([T('Экранда: ', {bold: true, size: 18, color: '777777'}), T(s.shot + '.', {size: 18, color: '777777'})], {after: 110, keep: true, lines: true, extra: {border: {bottom: {style: BorderStyle.SINGLE, size: 4, color: 'DDDDDD', space: 4}}}}));
  s.say.forEach(p => c.push(P(speech(p), {after: 130, line: 320, lines: true}))); }
c.push(H1('Кітапта жоқ, біз қосқан бейнелер', {br: true})); const c3 = [1000, 8026];
c.push(P([T('Тыңдаушы сұраса, осыны ашық айтыңыз. Қалған ойлар мен дәйексөздердің бәрі кітаптан, беті экранда көрсетілген.')], {after: 140}));
c.push(table(c3, ['Слайд', 'Не'], D.ours.map(([a, b]) => [cell(a, c3[0], {bold: true}), cell(b, c3[1])])));
c.push(H1('Ықтимал сұрақтар мен қысқа жауаптар'));
for (const [q, a] of D.faq) { c.push(P([T(q, {bold: true})], {after: 40, keep: true})); c.push(P([T(a)], {after: 150, line: 290, lines: true})); }
c.push(P([T('Дереккөз: Гүлен М. Ф. Ең ұлы ғибадат НАМАЗ. – Алматы, 2022.', {size: 18, color: '777777', it: true})], {before: 200}));
const doc = new Document({creator: '', title: `${D.title}: баяндамашы мәтіні`,
  numbering: {config: [{reference: 'dots', levels: [{level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: {paragraph: {indent: {left: 500, hanging: 260}}}}]}]},
  styles: {default: {document: {run: {font: FONT, size: 22}}}, paragraphStyles: [
    {id: 'Title', name: 'Title', basedOn: 'Normal', run: {font: FONT, size: 42, bold: true, color: '12352C'}, paragraph: {spacing: {before: 0, after: 120}, keepNext: true}},
    {id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: {font: FONT, size: 30, bold: true, color: '12352C'}, paragraph: {spacing: {before: 300, after: 140}, keepNext: true, outlineLevel: 0}},
    {id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', run: {font: FONT, size: 27, bold: true}, paragraph: {spacing: {before: 200, after: 50}, keepNext: true, outlineLevel: 1}}]},
  sections: [{properties: {page: {size: {width: 11906, height: 16838}, margin: {top: 1300, bottom: 1300, left: 1440, right: 1440}}},
    footers: {default: new Footer({children: [new Paragraph({alignment: AlignmentType.CENTER, children: [new TextRun({children: [`${D.title} · баяндамашы мәтіні · `, PageNumber.CURRENT], size: 16, color: '999999', font: FONT})]})]})}, children: c}]});
Packer.toBuffer(doc).then(b => { const out = path.join(__dirname, '..', 'namaz-speaker.docx'); fs.writeFileSync(out, b); console.log(out, b.length); });
