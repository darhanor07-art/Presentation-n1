#!/usr/bin/env python3
"""Content check of physics7: every numbered «Экранда» line of SCENARIO.md is on its slide, appears on its own click (in click order),
the role badge matches the scenario, notes carry who-speaks / speech / clicks / clock, only Kazakh-capable fonts are used.
usage: NODE_PATH=/opt/node-tools/node_modules python3 physics7/tools/check_content7.py   (exit 1 on any mismatch)"""
import json, re, subprocess, pathlib, sys, os
here = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(here))
from gen_scenario import parse
root = here.parent
sc = parse((root / 'SCENARIO.md').read_text(encoding='utf-8'))
env = dict(os.environ); env.setdefault('NODE_PATH', '/opt/node-tools/node_modules')
r = subprocess.run(['node', str(here / 'check_dom7.mjs')], capture_output=True, text=True, env=env)
if r.returncode:
    print(r.stderr); sys.exit(2)
dom = json.loads(r.stdout)
bad, checks = [], 0
COLORS = {'1-АҒАЙ': 'rgb(45, 93, 168)', '2-АҒАЙ': 'rgb(217, 130, 43)', 'ЕКЕУІ': 'rgb(62, 142, 65)'}
CLS = {'1-АҒАЙ': 'r1', '2-АҒАЙ': 'r2', 'ЕКЕУІ': 'r3'}
FORBID = {'Playfair Display', 'Space Mono', 'JetBrains Mono'}


def norm(s):
    s = s.replace('μ', 'µ').replace('★', '').replace('✓', '')
    s = re.sub(r'[→/\s]+', '', s)
    return s


def want_k(n):
    """scenario line index -> click number (slide 1: both lines are on screen at once, no clicks)"""
    return {0: list(range(len(sc[n]['lines'])))} if n == 1 else {i + 1: [i] for i in range(len(sc[n]['lines']))}


def chk(c, *a):
    global checks
    checks += 1
    if not c:
        bad.append(a)


chk(len(dom['slides']) == 27 and sorted(sc) == list(range(1, 28)), 'slide count', len(dom['slides']))
for e in dom['errors']:
    bad.append(('console error', e))
for s in dom['slides']:
    n = s['n']; d = sc[n]
    chk(s['role'] == d['role'], n, 'role badge', s['role'], d['role'])
    chk(CLS[d['role']] in (s['roleClass'] or ''), n, 'role class', s['roleClass'])
    chk(s['roleColor'] == COLORS[d['role']], n, 'role colour', s['roleColor'])
    nt = s['notes']
    for key in ('Кім:', 'Сөз:', 'Щелчоктар:', 'Уақыт:'):
        chk(key in nt, n, 'notes lack', key)
    chk(d['clock'] in nt, n, 'notes clock', d['clock'])
    for sy in d['say']:
        chk(sy['who'] + ': ' + sy['t'] in nt, n, 'notes speech', sy['who'])
    for f in s['fonts']:
        chk(f not in FORBID, n, 'forbidden font', f)
    wk = want_k(n)
    chk(sorted(map(int, s['ks'])) == sorted(wk), n, 'click set', sorted(map(int, s['ks'])), sorted(wk))
    prev = -1
    for k, idxs in sorted(wk.items()):
        want = ' '.join(d['lines'][i] for i in idxs)
        got = s['ks'].get(str(k))
        if not got:
            bad.append((n, 'no element for click', k)); continue
        chk(norm(got['final']) == norm(want), n, 'line %d text' % k, got['final'], want)
        chk(norm(got['visFinal']) == norm(want), n, 'line %d visible at the end' % k, got['visFinal'])
        if k >= 1:
            chk(got.get('before', 0) == 0, n, 'line %d visible before its click' % k, got.get('before'))
            chk(norm(got.get('afterText', '')) == norm(want), n, 'line %d not complete before the next click' % k, got.get('afterText'))
    if n == 22:
        chk(s['timer'] is not None and '06:00' in (s['timer'] or '') or (s['timer'] or '').startswith('05:5'), n, 'timer', s['timer'])
    if 'F_ауыр' in ' '.join(d['lines']) or 'F_үйк' in ' '.join(d['lines']):
        chk(s['subs'] > 0, n, 'subscripts are not real <sub>')
print(json.dumps({'slides': len(dom['slides']), 'lines': sum(len(v['lines']) for v in sc.values()), 'checks': checks, 'mismatches': len(bad), 'bad': bad}, ensure_ascii=False, indent=1) if bad else 'slides %d, scenario lines %d, checks %d, mismatches 0' % (len(dom['slides']), sum(len(v['lines']) for v in sc.values()), checks))
sys.exit(1 if bad else 0)
