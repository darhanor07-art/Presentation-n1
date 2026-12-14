"""Build answers/answers.html — the separate answer key for the teacher (NOT part of the deck).

usage: python3 answers/make_answers.py      (run from perimeter/)
Inputs: tools/problems_src.json (problem texts from the worksheet), answers/answers.json (steps + answers).
"""
import html
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = json.load(open(os.path.join(ROOT, 'tools', 'problems_src.json'), encoding='utf-8'))
ANS = {a['n']: a for a in json.load(open(os.path.join(ROOT, 'answers', 'answers.json'), encoding='utf-8'))}

SECTIONS = [
    ('Треугольник', 1, 10, 'P = a + b + c'),
    ('Прямоугольник', 11, 20, 'P = 2(a + b)'),
    ('Квадрат', 21, 30, 'P = 4a'),
    ('Окружность', 31, 40, 'C = 2πr = πd, π ≈ 3,14'),
]

CSS = """
:root{--ink:#14213d;--muted:#5b6b86;--line:#d9e2f1;--accent:#1f5fbf;--ok:#0f7b4a;--paper:#ffffff;--bg:#eef2f8}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Inter,"Segoe UI",Roboto,Arial,sans-serif}
main{max-width:980px;margin:0 auto;padding:40px 24px 64px}
header{background:#0b3a7e;color:#fff;border-radius:18px;padding:28px 32px;margin-bottom:28px;
  background-image:linear-gradient(rgba(255,255,255,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.08) 1px,transparent 1px);
  background-size:24px 24px}
header h1{margin:0 0 6px;font-size:30px;line-height:1.15}
header p{margin:0;opacity:.85}
h2{display:flex;align-items:baseline;gap:14px;margin:36px 0 14px;font-size:24px}
h2 small{font:600 15px/1 ui-monospace,"JetBrains Mono",Consolas,monospace;color:var(--accent);background:#e4edfb;
  padding:6px 10px;border-radius:8px}
.task{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:16px 20px;margin:0 0 12px;
  display:grid;grid-template-columns:52px minmax(0,1fr);gap:4px 14px;break-inside:avoid}
.num{grid-row:span 3;font:800 22px/1 Inter,Arial,sans-serif;color:#fff;background:var(--accent);border-radius:10px;
  height:44px;display:flex;align-items:center;justify-content:center}
.cond{color:var(--muted);font-size:15px}
ol{margin:6px 0 4px;padding-left:20px}
li{font:15px/1.55 ui-monospace,"JetBrains Mono",Consolas,monospace}
.ans{font-weight:700;color:var(--ok)}
.ans::before{content:"Ответ: ";color:var(--ink);font-weight:600}
footer{margin-top:32px;color:var(--muted);font-size:14px}
@media(max-width:600px){.task{grid-template-columns:40px minmax(0,1fr)}.num{height:36px;font-size:18px}}
@media print{body{background:#fff}main{padding:0}header{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .task{border-color:#bbb}h2{break-after:avoid}}
"""


def main():
    out = ['<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8">',
           '<meta name="viewport" content="width=device-width,initial-scale=1">',
           '<title>Ответы — Периметр фигур: 40 задач</title>',
           '<style>' + CSS + '</style></head><body><main>',
           '<header><h1>Ответы и решения</h1><p>Периметр фигур: 40 задач на математическую грамотность · '
           '10–11 класс · для учителя</p></header>']
    for name, a, b, formula in SECTIONS:
        out.append(f'<h2>{name} <small>{html.escape(formula)}</small></h2>')
        for n in range(a, b + 1):
            ans = ANS[n]
            steps = ''.join(f'<li>{html.escape(s)}</li>' for s in ans['steps'])
            out.append(f'<section class="task"><div class="num">{n}</div>'
                       f'<div class="cond">{html.escape(SRC[str(n)])}</div>'
                       f'<ol>{steps}</ol><div class="ans">{html.escape(ans["answer"])}</div></section>')
    out.append('<footer>Во всех задачах на окружность π ≈ 3,14. Значения со знаком ≈ округлены.</footer>')
    out.append('</main></body></html>')
    dst = os.path.join(ROOT, 'answers', 'answers.html')
    with open(dst, 'w', encoding='utf-8') as f:
        f.write('\n'.join(out))
    print(dst, os.path.getsize(dst) // 1024, 'KB')


if __name__ == '__main__':
    main()
