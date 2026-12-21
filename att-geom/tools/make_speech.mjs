// Текст учителя к каждой колоде (DOCX, по-русски): что на экране по щелчкам, что сказать, время.
// node tools/make_speech.mjs → dist/att1-speech.docx, dist/att2-speech.docx (через python-docx)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = async (p) => (await import(pathToFileURL(path.join(root, p)).href)).default;
const strip = (s) => String(s || '').replace(/\{[A-Za-z0-9_+]+:([^{}]*)\}/g, '$1');
const RU = (v) => (v == null ? '' : typeof v === 'object' ? (v.ru ?? v.m ?? '') : v);
const MIN = { hook: 2, theory: 1.6, chapter: 0.3, example: 1.7, finale: 1.5, summary: 10 };

for (const [id, file] of [['att1', 'content/deck1.js'], ['att2', 'content/deck2.js']]) {
  const D = await imp(file); const rows = []; let ex = 0, th = 0, t = 0;
  D.slides.forEach((s, i) => {
    const clicks = []; let title = '';
    if (s.kind === 'hook' || s.kind === 'finale') { title = s.kind === 'hook' ? 'Вопрос урока' : 'Ответ на вопрос урока'; s.lines.forEach((l) => clicks.push(strip(l.ru))); }
    else if (s.kind === 'theory') { th++; title = 'Объяснение ' + th + ' из 6. ' + RU(s.title); clicks.push('(заголовок, чертёж)'); s.lines.forEach((l) => clicks.push(strip(RU(l)))); }
    else if (s.kind === 'chapter') { const c = D.chapters[s.ch]; title = 'Тип: ' + c.name.ru; clicks.push(`Карточка типа: ${c.formula}. Задачи из файла: №${c.file.join(', ')}. Разбираем: №${c.ex.join(' и №')}.`); }
    else if (s.kind === 'example') {
      ex++; title = `Пример ${ex} из 10 — задача №${s.num} из файла. ${RU(s.title)}`;
      clicks.push('Условие: ' + strip(s.text.ru)); clicks.push('Дано: ' + s.dano.ru.join('; ') + '. Найти: ' + s.naiti.ru);
      s.steps.forEach((st) => clicks.push(strip(st.ru || st.m))); clicks.push(`Ответ: ${s.answer.letter}) ${s.answer.text} (вариант обводится)`);
    }
    else if (s.kind === 'summary') { title = 'Задачи из файла для самостоятельной работы'; clicks.push('(заголовок)'); s.rows.forEach((r) => clicks.push(`${D.chapters[r.ch].name.ru}: ${r.nums.length ? '№' + r.nums.join(', №') : 'обе задачи разобраны'}${r.nums.length ? ' — ' + r.hint.ru : ''}`)); }
    const m = MIN[s.kind] || 1; const from = t; t += m;
    rows.push({ n: i + 1, title, clicks, say: RU(s.notes), time: `${from.toFixed(0)}–${t.toFixed(0)} мин` });
  });
  const data = { id, title: D.tag + ' — ' + D.title, total: Math.round(t), rows };
  const tmp = path.join(root, 'dist', id + '-speech.json'); fs.writeFileSync(tmp, JSON.stringify(data));
  const py = `
import json, sys
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
d = json.load(open(sys.argv[1], encoding='utf-8')); out = sys.argv[2]
doc = Document()
for s in doc.sections: s.left_margin = s.right_margin = Cm(1.8); s.top_margin = s.bottom_margin = Cm(1.6)
st = doc.styles['Normal']; st.font.name = 'Arial'; st.font.size = Pt(11)
h = doc.add_heading(d['title'], level=1)
n = len(d['rows']); word = 'слайд' if n % 10 == 1 and n % 100 != 11 else ('слайда' if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14 else 'слайдов')
p = doc.add_paragraph('Текст учителя: что появляется по щелчку и что сказать. Урок 45 минут, ' + str(n) + ' ' + word + '.')
p = doc.add_paragraph(); r = p.add_run('Управление: '); r.bold = True
p.add_run('→, пробел, Enter или щелчок — следующая строка; ← — назад; N — заметки на экране; F — полный экран; R — повторить слайд; кнопка «№» или цифра — переход: Enter — к слайду, Shift+Enter — к задаче с этим номером из файла.')
for row in d['rows']:
    doc.add_heading(f"{row['n']}. {row['title']}", level=2)
    p = doc.add_paragraph(); r = p.add_run('Время: '); r.bold = True; p.add_run(row['time'])
    p = doc.add_paragraph(); r = p.add_run('На экране по щелчкам:'); r.bold = True
    for i, c in enumerate(row['clicks']):
        q = doc.add_paragraph(); q.paragraph_format.left_indent = Cm(0.6); r = q.add_run(f"{i + 1}) "); r.bold = True; q.add_run(c)
    p = doc.add_paragraph(); r = p.add_run('Что сказать: '); r.bold = True; p.add_run(row['say'])
doc.save(out)
`;
  const out = path.join(root, 'dist', id + '-speech.docx');
  execFileSync('python3', ['-c', py, tmp, out]); fs.unlinkSync(tmp);
  console.log('written', path.relative(root, out), rows.length, 'slides,', Math.round(t), 'min');
}
