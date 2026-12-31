#!/usr/bin/env python3
"""Yeseva One қарпінен логотип әріптерінің контурын алып, glyphs.json жазады."""
import json, pathlib
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
B = pathlib.Path(__file__).parent
f = TTFont(B/'fonts/yeseva-400-latin.woff2'); gs = f.getGlyphSet(); cm = f.getBestCmap()
class P(BasePen):
    def __init__(s, g): super().__init__(g); s.o = []
    def _moveTo(s, p): s.o.append(['M', *p])
    def _lineTo(s, p): s.o.append(['L', *p])
    def _curveToOne(s, a, b, c): s.o.append(['C', *a, *b, *c])
    def _qCurveToOne(s, a, b): s.o.append(['Q', *a, *b])
    def _closePath(s): s.o.append(['Z'])
out = {}
for ch in 'JEOPARDY123':
    p = P(gs); g = gs[cm[ord(ch)]]; g.draw(p)
    out[ch] = {'w': g.width, 'd': [[c[0], *[round(v, 1) for v in c[1:]]] for c in p.o]}
cap = f['OS/2'].sCapHeight or 700
json.dump({'cap': cap, 'g': out}, open(B/'glyphs.json', 'w'), separators=(',', ':'))
print('cap', cap, {k: v['w'] for k, v in out.items()})
