#!/usr/bin/env python3
"""Checks that numbers/answers/rules in index.html slide data appear in SCENARIO.md (and Kahoot table / xlsx agree).
usage: NODE_PATH=/opt/node-tools/node_modules python3 sequences/tools/check_content.py"""
import json, re, subprocess, pathlib, sys, openpyxl
root = pathlib.Path(__file__).resolve().parent.parent
js = r"""
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();
await p.goto('file://%s/index.html?capture=1');await p.evaluate(()=>MX.ready);
const d=await p.evaluate(()=>MX.deck.slides.map(s=>({n:s.n,type:s.type,rows:s.rows,ans:s.ans,rule:s.rule,lines:s.lines,answers:s.answers,items:s.items,correct:s.correct,seq:s.seq,q:s.q,task:s.task,answersL:s.answers,hint:s.hint,time:s.time})));
console.log(JSON.stringify(d));await b.close()})()""" % root
out = subprocess.run(['node', '-e', js], capture_output=True, text=True, env={**__import__('os').environ, 'NODE_PATH': '/opt/node-tools/node_modules'})
print(out.stderr[:600]) if not out.stdout else None
slides = json.loads(out.stdout)
sc = (root / 'SCENARIO.md').read_text()
norm = lambda s: s.replace('„', '«').replace('“', '»').replace('"', '«').replace('<br>', ' ')
scn = norm(sc)
bad = []; n_ok = 0
def need(slide, what, text):
    global n_ok
    t = norm(text)
    if t in scn or t.replace(', ', ' ') in scn: n_ok += 1
    else: bad.append((slide, what, text))
def ser(seq): return seq if isinstance(seq, str) else ', '.join(seq)
for s in slides:
    n = s['n']
    if n < 3: continue
    for r in (s.get('rows') or []):
        # sequence text as typed in scenario (slide 21 shows "?" inside)
        need(n, 'ряд', ser(r['seq']))
        if r.get('ans'): need(n, 'ответ', r['ans'])
        if r.get('rule'): need(n, 'ярлык', r['rule'])
    if isinstance(s.get('ans'), dict): need(n, 'ответ', s['ans']['t'])
    if isinstance(s.get('ans'), str) and s['type'] == 'ops': need(n, 'ответ', s['ans'])
    if isinstance(s.get('rule'), str) and s['type'] not in ('quiz',): need(n, 'ярлык', s['rule'])
    for l in (s.get('lines') or []):
        if s['type'] == 'answers' or True:
            if s['type'] == 'questions': continue
            need(n, 'строка', l if isinstance(l, str) else l[1])
    if s['type'] == 'answers':
        pass
    for it in (s.get('items') or []):
        if s['type'] == 'phys': need(n, 'ряд', ser(it['seq'])); need(n, 'ответ', it['ans'])
        if s['type'] == 'grid10': need(n, 'ряд', ser(it['seq'])); need(n, 'ответ', it['ans']); need(n, 'правило', it['rule'])
# slide 20 answer lines & 30 lines are prose in the table cell: compare with "№" removed space
for s in slides:
    if s['n'] == 20:
        pass
# Kahoot table rows: "| 1 | 2, 3, 5, 8, 12, 17, ? — какое число вместо «?» | 21 · 22 · **23** · 24 | 20 с | rule |"
rows = re.findall(r'^\| (\d+) \| (.+?) — какое число вместо «\?» \| (.+?) \| (\d+) с \| (.+?) \|$', sc, re.M)
assert len(rows) == 10, len(rows)
wb = openpyxl.load_workbook(root / 'kahoot/kahoot-import.xlsx').active
for i, (q, seq, ans, t, rule) in enumerate(rows):
    opts = [a.strip() for a in ans.split('·')]; correct = [k for k, a in enumerate(opts) if a.startswith('**')][0] + 1
    opts = [a.strip('*') for a in opts]
    sl = [s for s in slides if s['n'] == 36 + i][0]
    row = [c.value for c in wb[i + 2]]
    chk = [(sl['seq'] == seq, 'slide seq'), (sl['answers'] == opts, 'slide answers'), (sl['correct'] == correct, 'slide correct'), (sl['time'] == int(t), 'slide time'), (sl['rule'] == rule, 'slide rule'),
           (row[0] == f'{seq} — какое число вместо «?»', 'xlsx q'), (row[1:5] == opts, 'xlsx ans'), (row[5] == int(t), 'xlsx time'), (row[6] == correct, 'xlsx correct')]
    g33 = [s for s in slides if s['n'] == 33][0]['items'][i]
    chk += [(g33['seq'] == seq and g33['ans'] == opts[correct - 1] and g33['rule'] == rule, 'slide33 card')]
    for ok, what in chk:
        if ok: n_ok += 1
        else: bad.append((36 + i, what, seq))
print('OK checks:', n_ok, ' mismatches:', len(bad))
for b in bad: print('  MISMATCH', b)
