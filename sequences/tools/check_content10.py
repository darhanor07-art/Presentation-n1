#!/usr/bin/env python3
"""Grade 10: compares grade10/index.html slide data and grade10/kahoot/kahoot-import.xlsx with grade10/SCENARIO.md.
The slide data is read statically: the inline script is run in node with a stub VoxDeck (no browser / engine needed).
usage: python3 sequences/tools/check_content10.py   (exit code 1 on mismatches)"""
import json, re, subprocess, pathlib, sys, openpyxl
root = pathlib.Path(__file__).resolve().parent.parent / 'grade10'
html = (root / 'index.html').read_text(encoding='utf-8')
script = re.search(r'<script>\n(.*?)</script>', html, re.S).group(1)
runner = r"""
const vm=require('vm'),fs=require('fs');let out=null;
const ctx={VoxDeck:{create:o=>{out=o}},console};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[1],'utf8'),ctx);
console.log(JSON.stringify(out));"""
tmp = pathlib.Path(__import__('tempfile').mkdtemp()) / 'deck.js'; tmp.write_text(script, encoding='utf-8')
res = subprocess.run(['node', '-e', runner, str(tmp)], capture_output=True, text=True)
if not res.stdout: print(res.stderr[:800]); sys.exit(2)
opts = json.loads(res.stdout); slides = opts['slides']
sc = (root / 'SCENARIO.md').read_text(encoding='utf-8')
norm = lambda s: s.replace('„', '«').replace('“', '»').replace('"', '«').replace('<br>', ' ').replace(' → ', ', ')
scn = norm(sc)
bad = []; n_ok = 0
def chk(ok, slide, what, val=''):
    global n_ok
    if ok: n_ok += 1
    else: bad.append((slide, what, val))
def need(slide, what, text):
    chk(norm(text) in scn, slide, what, text)
def ser(seq): return seq if isinstance(seq, str) else ', '.join(seq)
by = {s['n']: s for s in slides}

# ---- structure
chk([s['n'] for s in slides] == list(range(1, 46)), 0, '45 слайдов подряд')
chk(opts.get('seamless') is True and opts.get('img') == '../assets/img/', 0, 'seamless + img')
chk('<title>Дело № 10 · Числовые последовательности (10 класс) — Vox</title>' in html, 0, 'title')
ALLOWED = {'drop', 'arc', 'push', 'string', 'lens', 'pullout', 'along', 'whip', 'roll', 'turn', 'sheet', 'glide'}
for s in slides:
    chk(s.get('enter') in ALLOWED, s['n'], 'enter', s.get('enter'))
    chk(bool(s.get('notes')) and 'Говорит:' in s['notes'] and 'Время:' in s['notes'], s['n'], 'notes')
# ---- transitions from the SCENARIO table «Как устроена презентация»
KIND = {'Опускание': 'drop', 'Перелёт': 'arc', 'Наезд в «?»': 'push', 'По красной нити': 'string', 'Сквозь лупу': 'lens', 'Отъезд': 'pullout',
        'Проезд вдоль предмета': 'along', 'Резкая панорама': 'whip', 'Крен': 'roll', 'Поворот стола': 'turn', 'Лист поверх кадра': 'sheet', 'Плавный проезд': 'glide'}
exp = {}
for name, where in re.findall(r'^\| ([^|]+?) \| [^|]+ \| ([\d→…, ]+) \|$', sc, re.M):
    if name not in KIND: continue
    where = where.replace('36→…→45', ','.join('%d→%d' % (i, i + 1) for i in range(36, 45)))
    for grp in where.split(','):
        grp = grp.strip()
        if not grp: continue
        pts = [int(x) for x in grp.split('→')]
        if len(pts) == 1: exp[pts[0]] = KIND[name]
        else:
            for a, b in zip(pts, pts[1:]): exp[b] = KIND[name]
chk(sorted(exp) == list(range(1, 46)), 0, 'таблица переходов покрывает 1..45', sorted(set(range(1, 46)) - set(exp)))
for n, k in exp.items(): chk(by[n].get('enter') == k, n, 'enter по таблице: ' + k, by[n].get('enter'))

# ---- rows (number sequences, answers, rules, option letters)
EXEMPT_SEQ = {(27, 1), (28, 0)}   # derived rows (simple interest, amphitheatre start) are not quoted in the scenario
for s in slides:
    n = s['n']
    if s['type'] == 'rows':
        for ri, r in enumerate(s['rows']):
            if (n, ri) not in EXEMPT_SEQ: need(n, 'ряд', ser(r['seq']))
            if r.get('ans'): need(n, 'ответ', r['ans'])
            if r.get('rule'): need(n, 'ярлык', r['rule'])
            for a in r.get('arcs2') or []: chk(a == '2', n, 'arcs2', a)
        if n in (5, 16):
            for t in s['rows'][0]['tags']:
                if t: need(n, 'тег', t)
        if isinstance(s.get('ans'), dict):
            if n == 25: chk(s['ans']['t'] == '4 (B)' and s['opts'][1] == 'B) 4' and 'ответ B' in sc, n, 'ответ 4 (B)')
            else: need(n, 'ответ', s['ans']['t'])
        if isinstance(s.get('rule'), str): need(n, 'ярлык', s['rule'])
        for o in s.get('opts') or []: need(n, 'вариант', o)
        if s.get('ask'): need(n, 'условие', s['ask'])
        for a in s.get('annos') or []: need(n, 'аннотация', a['t'])
    for l in (s.get('lines') or []):
        if s['type'] in ('answers', 'questions'): need(n, 'строка', l)
    if s['type'] == 'phys':
        for it in s['items']: need(n, 'карточка', it['f'] + ': ' + it['seq'])
        chk([it['up'] for it in s['items']] == [True, False, False, True], n, 'стрелки ↑↓↓↑')
    if s['type'] == 'protocol':
        chk(len(s['items']) == 5, n, '5 пунктов')
        for it in s['items']: need(n, 'пункт', it)
    if s['type'] == 'work':
        if n == 29:
            for t in s['tasks']: need(n, 'задача', t)
        if s.get('hint'): need(n, 'подсказка', s['hint'])
# slide 20: tasks/answers from the table cell «П1 «...» — 99»
cell = re.findall(r'(П\d) «(.+?)» — (\S+)', sc)
chk(len(cell) == 7, 20, '7 задач П1–П7 в таблице', len(cell))
s20 = by[20]
chk(s20['tasks'] == ['%s. %s' % (p, t) for p, t, _ in cell], 20, 'tasks П1–П7', s20['tasks'])
chk(s20['answers'] == ['%s — %s' % (p, a) for p, _, a in cell], 20, 'answers П1–П7', s20['answers'])
# slide 29 card list "1. С1. ..."
card29 = re.findall(r'^\d\. (С\d\. .+)$', sc, re.M)
chk(len(card29) == 6 and by[29]['tasks'] == card29, 29, 'tasks С1–С6', by[29]['tasks'])
# slide 30 answers «С1 — 56 (...)»
a30 = re.search(r'1–6: (.+?) \|', sc).group(1)
a30 = re.split(r' · (?=С\d)', a30)
chk(by[30]['lines'] == a30, 30, 'ответы С1–С6', by[30]['lines'])
# slide 24 pascal
p = by[24]
tri = [[1]]
for _ in range(5): tri.append([1] + [a + b for a, b in zip(tri[-1], tri[-1][1:])] + [1])
shown = [[('?' if (i, j) == (5, 2) else v) for j, v in enumerate(r)] for i, r in enumerate(tri)]
chk(p['rows'] == shown, 24, 'треугольник Паскаля', p['rows'])
chk(p['ans'] == {'t': '10 (C)', 'beat': 2} and p['rule']['beat'] == 3, 24, 'ответ/ярлык')
need(24, 'ярлык', p['rule']['t']); need(24, 'строка', '1, 5, ?, 10, 5, 1')
for o in p['opts']: need(24, 'вариант', o)
# slide 25 / 28 specifics
chk(by[25]['rows'][0]['ellipse'] == {'i': [3], 'beat': 3}, 25, 'ellipse n = 4')
chk(by[28]['ask'].count('15 рядов') == 1 and '615' in by[28]['annos'][1]['t'], 28, 'амфитеатр')
# slide 35 hw
for t in by[35]['tasks']: need(35, 'ДЗ', t)
for a in ('728', '1023', '2⁶⁴ − 1 ≈ 1,8 · 10¹⁹', 'aₙ = n² − 1, a₂₀ = 399'): chk(a in by[35]['notes'], 35, 'ответ ДЗ в notes', a)
# slide 8 / 1 / 7
chk(by[8]['goal'] == 'Цель: за 2 минуты найти формулу n-го члена и нужный член' and by[8]['title'] == 'ЧИСЛОВЫЕ ПОСЛЕДОВАТЕЛЬНОСТИ', 8, 'цель/заголовок')
chk(by[1]['coverSeq'] == '1, 1, 2, 3, 5, 8, 13, ?' and by[1]['coverTag'] == '10 класс · Алгебра и ЕНТ' and by[1]['caseNo'] == '10', 1, 'обложка')
chk(by[7]['ratio'] == '55 : 34 ≈ 1,618 → φ = (1 + √5) : 2', 7, 'ratio'); need(7, 'ratio', by[7]['ratio'])

# ---- Kahoot table → slides 36-45, slide 33 grid, xlsx, csv
krows = re.findall(r'^\| (\d+) \| (.+?) \| (.+?) \| (\d+) с \| (.+?) \|$', sc, re.M)
chk(len(krows) == 10, 0, '10 строк Kahoot в SCENARIO', len(krows))
ws = openpyxl.load_workbook(root / 'kahoot/kahoot-import.xlsx').active
csv_rows = list(__import__('csv').reader(open(root / 'kahoot/questions.csv', encoding='utf-8-sig')))
chk(ws.max_row == 11 and len(csv_rows) == 11, 0, 'xlsx/csv 10 вопросов')
SEQ = ' — какое число вместо «?»'
for i, (num, q, ans, t, rule) in enumerate(krows):
    o = [a.strip() for a in ans.split(' · ')]
    c = [k for k, a in enumerate(o) if a.startswith('**')][0] + 1
    o = [a.strip('*') for a in o]
    sl = by[36 + i]; g = by[33]['items'][i]; row = [x.value for x in ws[i + 2]]
    seq_q = q.endswith(SEQ); sq = q[:-len(SEQ)] if seq_q else None
    chk(int(num) == i + 1 and len(q) <= 120 and all(len(a) <= 75 for a in o), 36 + i, 'длины', q)
    for lab, who in (('слайд', sl), ('сетка', g)):
        chk((who.get('seq') == sq) if seq_q else (who.get('q') == q and 'seq' not in who), 36 + i, lab + ' вопрос', q)
    chk(sl['answers'] == o and sl['correct'] == c and sl['time'] == int(t) and sl['rule'] == rule and sl['type'] == 'quiz', 36 + i, 'слайд ответы/время/правило', q)
    chk(g['ans'] == o[c - 1] and g['rule'] == rule and g['n'] == i + 1, 33, 'карточка сетки ' + str(i + 1), q)
    chk(row == [q] + o + [int(t), c], 36 + i, 'xlsx строка', row)
    chk(csv_rows[i + 1] == [str(x) for x in row], 36 + i, 'csv строка', csv_rows[i + 1])
chk(sorted(k for k in (int(r[3]) for r in krows)) == [20] * 5 + [30] * 5, 0, 'время 5x20 + 5x30')
chk(sorted(int(r[2].split(' · ').index([a for a in r[2].split(' · ') if a.startswith('**')][0])) for r in krows).count(0) >= 1, 0, 'верные ответы на разных плитках')
print('OK checks:', n_ok, ' mismatches:', len(bad))
for b in bad: print('  MISMATCH', b)
sys.exit(1 if bad else 0)
