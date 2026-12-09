#!/usr/bin/env python3
"""Content check of softclil: every numbered line of SCENARIO.md is exactly one click on its slide (hidden before the click, complete before the next one),
every auto line is on screen at entry (0 clicks), clicks per slide = numbered lines, only the deck fonts are used, every scenario line is >= 48 px
(exceptions: cover institution lines 36 px, cover title >= 96, subtitle >= 56, references >= 28), no CSS filter / backdrop-filter anywhere.
usage: NODE_PATH=/opt/node-tools/node_modules python3 softclil/tools/check_content.py   (exit 1 on any mismatch)"""
import json, re, subprocess, pathlib, sys, os
here = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(here))
from gen_scenario import parse
root = here.parent
sc = parse((root / 'SCENARIO.md').read_text(encoding='utf-8'))
env = dict(os.environ); env.setdefault('NODE_PATH', '/opt/node-tools/node_modules')
r = subprocess.run(['node', str(here / 'check_dom.mjs')], capture_output=True, text=True, env=env)
if r.returncode:
    print(r.stderr); sys.exit(2)
dom = json.loads(r.stdout)
bad, checks = [], 0
FONTS = {'Inter', 'Oswald', 'Roboto Condensed', 'Caveat', 'Lora', 'Roboto Mono'}
MINPX = {(1, 0): 36, (1, 1): 36, (1, 2): 96, (1, 3): 56}   # cover exceptions; refs (slide 27, ai >= 1) 28


def norm(s):
    s = s.replace('**', '')
    return re.sub(r'[·\s]+', '', s)


def chk(c, *a):
    global checks
    checks += 1
    if not c:
        bad.append(a)


chk(len(dom['slides']) == 28 and sorted(sc) == list(range(1, 29)), 'slide count', len(dom['slides']))
for e in dom['errors']:
    bad.append(('console error', e))
chk(not dom['filtersAll'], 'css filter / backdrop-filter in the page', dom['filtersAll'][:3])
nl = na = 0
for s in dom['slides']:
    n = s['n']; d = sc[n]
    chk(not s['filters'], n, 'css filter in the deck', s['filters'][:3])
    nt = s['notes']
    for key in ('Speech:', 'Clicks:', 'Time:', 'Visual:'):
        chk(key in nt, n, 'notes lack', key)
    chk(d['title'] in nt and d['clock'] in nt and d['say'] in nt and d['visual'] in nt, n, 'notes lack title / time / speech / visual')
    chk(set(s['fonts']) <= FONTS, n, 'fonts outside the deck set', sorted(set(s['fonts']) - FONTS))
    chk(s['nb'] == len(d['lines']), n, 'clicks', s['nb'], len(d['lines']))
    chk(sorted(map(int, s['ks'])) == list(range(1, len(d['lines']) + 1)), n, 'click set', sorted(map(int, s['ks'])))
    for k, raw in enumerate(d['lines'], 1):
        nl += 1
        want = norm(raw); got = s['ks'].get(str(k))
        if not got:
            bad.append((n, 'no element for click', k)); continue
        chk(norm(got['final']) == want, n, 'click %d text' % k, got['final'], raw)
        chk(norm(got['visFinal']) == want, n, 'click %d visible at the end' % k, got['visFinal'])
        chk(got['before'] == 0, n, 'click %d visible before its click' % k, got['before'])
        chk(norm(got['afterText']) == want, n, 'click %d not complete before the next click' % k, got['afterText'])
        chk(got['min'] >= MINPX.get((n, -k), 48), n, 'click %d font %spx < 48' % (k, got['min']))
    auto = sorted(s['auto'], key=lambda a: a['ai'])
    chk([a['ai'] for a in auto] == list(range(len(d['auto']))), n, 'auto elements', [a['ai'] for a in auto], len(d['auto']))
    for a, raw in zip(auto, d['auto']):
        na += 1
        chk(norm(a['final']) == norm(raw), n, 'auto %d text' % a['ai'], a['final'], raw)
        chk(norm(a['visEntry']) == norm(raw), n, 'auto %d not visible at entry' % a['ai'], a['visEntry'])
        need = MINPX.get((n, a['ai']), 28 if n == 27 and a['ai'] >= 1 else 48)
        chk(a['min'] >= need, n, 'auto %d font %spx < %d' % (a['ai'], a['min'], need))
        if a['ai'] == 0 and n not in (1,):   # list headers / titles: 64-110 px
            chk(64 <= a['min'] <= 110, n, 'header size', a['min'])
chk(nl == 96 and na == 23, 'line counts', nl, na)
if bad:
    print(json.dumps({'checks': checks, 'mismatches': len(bad), 'bad': bad}, ensure_ascii=False, indent=1))
else:
    print('slides %d, numbered lines %d, auto lines %d, checks %d, mismatches 0' % (len(dom['slides']), nl, na, checks))
sys.exit(1 if bad else 0)
