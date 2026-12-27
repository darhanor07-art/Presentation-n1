# Outlines of the letters of the three 3D signs from Oswald Bold (SIL Open Font License) -> assets/type.json.
#   <python with fontTools> -I tools/bake/type.py <oswald700.ttf>
# The file has no kerning tables (a web subset), so pairs are kerned optically here from the outlines.
import json, os, sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen

WORDS = ['АТ', 'ҚЫЛЫШ', 'ТАНК']
font = TTFont(sys.argv[1])
gs, cmap = font.getGlyphSet(), font.getBestCmap()
cap = font['OS/2'].sCapHeight if 'OS/2' in font else 810
glyphs, polys = {}, {}

def flatten(cmds):
    out, cur, start = [], (0, 0), (0, 0)
    for c in cmds:
        if c[0] == 'M': cur = start = (c[1], c[2])
        elif c[0] == 'L': out.append((cur, (c[1], c[2]))); cur = (c[1], c[2])
        elif c[0] in 'QC':
            pts = [cur] + [(c[i], c[i + 1]) for i in range(1, len(c), 2)]
            prev = cur
            for k in range(1, 9):
                t, q = k / 8, pts[:]
                while len(q) > 1: q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(q, q[1:])]
                out.append((prev, q[0])); prev = q[0]
            cur = pts[-1]
        else:
            out.append((cur, start)); cur = start
    return out

for ch in sorted(set(''.join(WORDS))):
    name = cmap[ord(ch)]
    pen = DecomposingRecordingPen(gs); gs[name].draw(pen)
    cmds = []
    cur = None
    for op, a in pen.value:
        if op == 'moveTo': cmds.append(['M', *a[0]]); cur = a[0]
        elif op == 'lineTo': cmds.append(['L', *a[0]]); cur = a[0]
        elif op == 'curveTo': cmds.append(['C', *[v for p in a for v in p]]); cur = a[-1]
        elif op == 'qCurveTo':          # split the TrueType run at its implied on-curve points
            off, end = list(a[:-1]), a[-1]
            for i, c in enumerate(off):
                e = end if i == len(off) - 1 else ((c[0] + off[i + 1][0]) / 2, (c[1] + off[i + 1][1]) / 2)
                cmds.append(['Q', *c, *e])
            cur = end
        elif op in ('closePath', 'endPath'): cmds.append(['Z'])
    glyphs[ch] = {'adv': gs[name].width, 'cmds': cmds}
    polys[ch] = flatten(cmds)

def profile(ch, y, right):
    xs = []
    for (ax, ay), (bx, by) in polys[ch]:
        if (ay - y) * (by - y) <= 0 and ay != by: xs.append(ax + (bx - ax) * (y - ay) / (by - ay))
    return (max(xs) if right else min(xs)) if xs else None

def gap(a, b):
    g = []
    for i in range(24):
        y = cap * (i + 0.5) / 24
        r, l = profile(a, y, True), profile(b, y, False)
        g.append(400 if r is None or l is None else glyphs[a]['adv'] - r + l)
    return g

# the reference: how much white stands between two straight stems
ref = sum(gap('Н', 'Н')) / 24
kern = {}
for w in WORDS:
    for a, b in zip(w, w[1:]):
        g = gap(a, b)
        mean = sum(min(v, ref * 2.6) for v in g) / len(g)
        k = max(min((ref - mean) * 0.75, 0), -110)
        k = max(k, -(min(g) - ref * 0.35))          # never let them touch
        if k < -4: kern[a + b] = round(k)
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets')
with open(os.path.join(root, 'type.json'), 'w', encoding='utf-8') as f:
    json.dump({'font': 'Oswald Bold (OFL)', 'upm': font['head'].unitsPerEm, 'cap': cap, 'glyphs': glyphs, 'kern': kern}, f, ensure_ascii=False, separators=(',', ':'))
print('letters', ''.join(glyphs), 'cap', cap, 'kern', kern, 'stem gap', round(ref))
