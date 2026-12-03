#!/usr/bin/env python3
"""Builds grade10/kahoot/kahoot-import.xlsx + questions.csv (10 questions of grade 10, Kahoot template columns)."""
import csv, pathlib, openpyxl
from openpyxl.styles import Font, Alignment
root = pathlib.Path(__file__).resolve().parent.parent / 'grade10'
SEQ = ' — какое число вместо «?»'
# (question text, answers in table order, correct index 1-4, time, rule)
Q = [
 ('Арифметическая прогрессия: a₁ = 4, d = 3. Чему равен a₁₀?',                 ['31','30','34','43'],            1, 20, 'a₁₀ = 4 + 9 · 3'),
 ('Геометрическая прогрессия: 3, 6, 12, … Чему равен шестой член?',            ['48','192','96','36'],           3, 20, 'b₆ = 3 · 2⁵'),
 ('2, 5, 10, 17, 26, ?' + SEQ,                                                  ['35','36','39','37'],            4, 20, 'aₙ = n² + 1, разности 3, 5, 7, 9, 11'),
 ('1, 2, 3, 5, 8, 13, ?' + SEQ,                                                 ['18','21','20','26'],            2, 20, 'сумма двух предыдущих'),
 ('Чему равна сумма 1 + 2 + 3 + … + 100?',                                      ['5000','5100','5050','10 100'],  3, 20, 'S = (1 + 100) · 100 : 2'),
 ('1, 2, 6, 15, 31, ?' + SEQ,                                                   ['56','47','52','64'],            1, 30, 'разности — квадраты 1, 4, 9, 16, 25'),
 ('Вклад 50 000 ₸ под 10 % годовых, проценты на проценты. Сколько будет через 2 года?', ['60 000','55 000','61 000','60 500'], 4, 30, '50 000 · 1,1²'),
 ('Бесконечно убывающая прогрессия 8, 4, 2, 1, … Чему равна сумма всех её членов?', ['15','16','15,5','бесконечность'], 2, 30, 'S = 8 : (1 − ½)'),
 ('4, 10, 7, 13, 10, 16, ?' + SEQ,                                              ['12','19','13','22'],            3, 30, '+6, −3 по очереди'),
 ('aₙ = n² − 8n. При каком n член последовательности наименьший?',              ['2','8','16','4'],               4, 30, 'aₙ = (n − 4)² − 16, минимум −16 при n = 4'),
]
H = ['Question - max 120 characters', 'Answer 1 - max 75 characters', 'Answer 2 - max 75 characters',
     'Answer 3 - max 75 characters', 'Answer 4 - max 75 characters',
     'Time limit (sec) – 5, 10, 20, 30, 60, 90, 120, or 240 secs', 'Correct answer(s) - choose at least one']
rows = []
for q, a, c, t, _ in Q:
    assert len(q) <= 120 and all(len(x) <= 75 for x in a) and len(a) == 4 and t in (20, 30) and 1 <= c <= 4, q
    rows.append([q] + a + [t, c])
assert len(rows) == 10
wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'Kahoot'
ws.append(H)
for r in rows: ws.append(r)
for c in ws[1]: c.font = Font(bold=True); c.alignment = Alignment(wrap_text=True, vertical='top')
for col, w in zip('ABCDEFG', (70, 14, 14, 14, 14, 24, 24)): ws.column_dimensions[col].width = w
(root / 'kahoot').mkdir(parents=True, exist_ok=True)
wb.save(root / 'kahoot/kahoot-import.xlsx')
with open(root / 'kahoot/questions.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f); w.writerow(H); w.writerows(rows)
print('ok', len(rows), 'rows; max q len', max(len(r[0]) for r in rows))
