#!/usr/bin/env python3
"""Builds kahoot/kahoot-import.xlsx + kahoot/questions.csv (10 questions from SCENARIO.md, Kahoot template columns)."""
import csv, pathlib, openpyxl
from openpyxl.styles import Font, Alignment
root = pathlib.Path(__file__).resolve().parent.parent
# (row, answers in table order, correct index 1-4, time, rule)
Q = [
 ('2, 3, 5, 8, 12, 17, ?',            ['21','22','23','24'],      3, 20, '+1, +2, +3…'),
 ('15, 12, 13, 10, 11, 8, ?',         ['7','8','9','6'],          3, 20, '−3, +1'),
 ('6, 8, 12, 18, 26, 36, ?',          ['40','45','48','50'],      3, 20, '+2, +4, +6…'),
 ('35, 33, 29, ?, 15, 5',             ['23','25','21','19'],      1, 20, '−2, −4, −6…'),
 ('3, 4, 6, 18, 19, 21, 63, ?',       ['64','65','66','67'],      1, 20, '+1, +2, ×3'),
 ('36, 38, 34, 42, 26, ?',            ['52','56','58','22'],      3, 30, '+2, −4, +8, −16, +32'),
 ('1, 2, 2, 4, 8, 32, ?',             ['64','128','256','36'],    3, 30, 'произведение двух предыдущих'),
 ('1296, ?, 144, 72, 36, 12, 4',      ['648','324','432','972'],  3, 30, '÷3, ÷3, ÷2, ÷2, ÷3, ÷3'),
 ('5, 15, 13, 52, 48, 240, ?',        ['246','234','192','144'],  2, 30, '×3 −2, ×4 −4, ×5 −6'),
 ('60, 120, 60, 180, 90, 360, 180, 900, ?', ['450','600','1250','1800'], 1, 30, '×2 ÷2, ×3 ÷2, ×4 ÷2, ×5 ÷2'),
]
H = ['Question - max 120 characters', 'Answer 1 - max 75 characters', 'Answer 2 - max 75 characters',
     'Answer 3 - max 75 characters', 'Answer 4 - max 75 characters',
     'Time limit (sec) – 5, 10, 20, 30, 60, 90, 120, or 240 secs', 'Correct answer(s) - choose at least one']
rows = []
for r, a, c, t, _ in Q:
    q = f'{r} — какое число вместо «?»'
    assert len(q) <= 120 and all(len(x) <= 75 for x in a) and t in (20, 30) and 1 <= c <= 4
    rows.append([q] + a + [t, c])
wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'Kahoot'
ws.append(H)
for r in rows: ws.append(r)
for c in ws[1]: c.font = Font(bold=True); c.alignment = Alignment(wrap_text=True, vertical='top')
for col, w in zip('ABCDEFG', (52, 14, 14, 14, 14, 24, 24)): ws.column_dimensions[col].width = w
(root / 'kahoot').mkdir(exist_ok=True)
wb.save(root / 'kahoot/kahoot-import.xlsx')
with open(root / 'kahoot/questions.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f); w.writerow(H); w.writerows(rows)
print('ok', len(rows), 'rows; max q len', max(len(r[0]) for r in rows))
