"""Екі сабақтың барлық сызбалары (мысалдар мен түсіндірме слайдтары) → content/figures.json.
Координаттар есептің шын өлшемдерімен (масштабпен) салынады."""
import json, math, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from figlib import *

FIGS = {}
def keep(f, **kw): FIGS[f.id] = f.out(**kw)
def L(kz, ru): return {'kz': kz, 'ru': ru}
def g(el, *names):
    el['g'] = list(names); return el
def V(f, names, **dirs):
    for n in names: f.vlabel('v' + n, n, dirdeg=dirs.get(n))
def sides(f, pairs, role='side'):
    for a, b in pairs: f.seg(a + b, a, b, role=role)

# ═════════════════════════ АТТ №1 · мысалдар ═════════════════════════
# №1 — теңбүйірлі, төбедегі бұрыш 40°, табанындағы сыртқы бұрыш
t70 = math.tan(math.radians(70))
f = Fig('a1_1', {'A': (-1, 0), 'C': (1, 0), 'B': (0, t70), 'D': (2.35, 0)}, scale=4.4)
f.poly('tri', 'ABC', base=True); V(f, 'ABC'); sides(f, [('A', 'B'), ('B', 'C'), ('A', 'C')])
f.seg('ext', 'C', 'D', role='aux'); f.vlabel('vD', 'D', dirdeg=-90, base=False)
f.tick('tkAB', 'A', 'B'); f.tick('tkBC', 'B', 'C')
f.ang('angB', 'A', 'B', 'C', '40°', r=0.55)
f.ang('angA', 'B', 'A', 'C', '?', r=0.38); f.ang('angC', 'A', 'C', 'B', '?', r=0.38)
f.ang('angX', 'D', 'C', 'B', 'x', r=0.5, role='unk')
keep(f)

# №2 — AC = DC, ∠BAD = 25°, ∠ACD = 40°
Lc = 6.0
C = (0, 0); D = (-Lc, 0); A = (-Lc * math.cos(math.radians(40)), Lc * math.sin(math.radians(40)))
AD = 2 * Lc * math.sin(math.radians(20)); BD = AD * math.sin(math.radians(25)) / math.sin(math.radians(45))
B = (-Lc - BD, 0)
f = Fig('a1_2', {'A': A, 'B': B, 'C': C, 'D': D})
f.poly('tri', 'ABC', base=True); f.seg('AD', 'A', 'D', base=True); V(f, 'ABCD', D=-90)
sides(f, [('A', 'B'), ('A', 'C'), ('D', 'C'), ('B', 'D')])
f.tick('tkAC', 'A', 'C'); f.tick('tkDC', 'D', 'C')
f.ang('angBAD', 'B', 'A', 'D', '25°', r=1.05, lab_k=1.2)
f.ang('angC', 'A', 'C', 'D', '40°', r=1.3)
f.ang('angB', 'A', 'B', 'C', 'x', r=1.0, role='unk')
f.ang('angADC', 'A', 'D', 'C', '?', r=0.8)
f.fill('triADC', 'ADC'); f.fill('triABD', 'ABD')
keep(f)

# №6 — төртбұрыш, BD = 5 диагональ, AD = 3, BC = 7
f = Fig('a1_6', {'A': (-2.4, 1.2), 'D': (0, 3), 'B': (0, -2), 'C': (6.7, 0)})
f.poly('quad', ['A', 'D', 'C', 'B'], base=True); f.seg('BD', 'D', 'B', base=True); V(f, 'ADBC')
sides(f, [('A', 'D'), ('A', 'B'), ('C', 'D'), ('B', 'C')])
f.slabel('lAD', 'A', 'D', '3'); f.slabel('lBD', 'D', 'B', '5', side=1); f.slabel('lBC', 'B', 'C', '7')
f.slabel('lAB', 'A', 'B', '?', role='unk'); f.slabel('lCD', 'D', 'C', '?', role='unk')
f.fill('triABD', 'ABD'); f.fill('triBCD', 'BCD'); f.fill('quadF', ['A', 'D', 'C', 'B'])
keep(f)

# №7 — ортақ қабырға AC = 2x − 3 (сурет x = 7 үшін)
A = (0, 0); C = (11, 0); d = (121 + 25 - 49) / 22; D = (d, math.sqrt(25 - d * d)); b = (121 + 36 - 144) / 22; B = (b, -math.sqrt(36 - b * b))
f = Fig('a1_7', {'A': A, 'C': C, 'D': D, 'B': B, 'Z': (0, -9.6), 'W': (11.6, -9.6)}); f.c = cen(A, B, C, D)
f.poly('quad', ['A', 'D', 'C', 'B'], base=True); f.seg('AC', 'A', 'C', base=True); V(f, 'ADCB', A=180, C=0)
sides(f, [('A', 'D'), ('D', 'C'), ('A', 'B'), ('B', 'C')])
f.slabel('lAD', 'A', 'D', '5'); f.slabel('lDC', 'D', 'C', '7'); f.slabel('lAB', 'A', 'B', '6'); f.slabel('lBC', 'B', 'C', '12')
f.slabel('lAC', 'A', 'C', '2x − 3', side=1, t=0.55, role='unk')
f.fill('triADC', 'ADC'); f.fill('triABC', 'ABC')
# сан осі: x мәні → абсцисса (0…11), y = −8.2
y0 = -8.4
def X(v): return (v, y0)
g(f.arrow('nlA', (-0.4, y0), (11.9, y0), role='aux'), 'nl')
f.els.append({'id': 'nlT', 't': 'ticks', 'role': 'aux', 'g': ['nl'], 'segs': [[[i, y0 - 0.18], [i, y0 + 0.18]] for i in range(0, 12)]})
for v in (0, 5, 10): g(f.text('nl' + str(v), (v, y0 - 0.75), str(v), size=0.8), 'nl')
for key, a_, b_, yy, role in (('int1', 2.5, 7.5, y0 + 0.8, 'c1'), ('int2', 4.5, 10.5, y0 + 2.0, 'c2')):
    g(f.seg(key + 's', (a_, yy), (b_, yy), role=role), key)
    g(f.circle(key + 'a', (a_, yy), 0.16, role=role), key); g(f.circle(key + 'b', (b_, yy), 0.16, role=role), key)
    g(f.text(key + 'la', (a_ - 0.15, yy + 0.5), f'{a_:g}'.replace('.', ','), size=0.75, role=role), key)
    g(f.text(key + 'lb', (b_ + 0.15, yy + 0.5), f'{b_:g}'.replace('.', ','), size=0.75, role=role), key)
g(f.seg('intXs', (4.5, y0), (7.5, y0), role='found'), 'intX')
for v in (5, 6, 7):
    g(f.dotp('pt' + str(v), (v, y0), role='found'), 'pts'); g(f.text('ptl' + str(v), (v, y0 - 0.75), str(v), size=0.85, role='found'), 'pts')
keep(f)

# №10 — ауырлық центрі G: AG = 6, GM = 4
G = (0, 0); A = pol(6, 85); B = pol(8, 200); C = (-A[0] - B[0], -A[1] - B[1]); N = mul(A, -0.5); M = mul(B, -0.5)
f = Fig('a1_10', {'A': A, 'B': B, 'C': C, 'G': G, 'N': N, 'M': M})
f.poly('tri', 'ABC', base=True); V(f, 'ABC'); f.vlabel('vN', 'N', dirdeg=-90); f.vlabel('vM', 'M', dirdeg=40)
for a_, b_ in (('A', 'G'), ('G', 'N'), ('B', 'G'), ('G', 'M')): f.seg(a_ + b_, a_, b_, role='median', base=True)
f.dotp('dG', 'G', base=True); f.vlabel('vG', 'G', dirdeg=-35, k=0.8)
f.tick('tkBN', 'B', 'N', 2, base=True); f.tick('tkNC', 'N', 'C', 2, base=True); f.tick('tkAM', 'A', 'M', 1, base=True); f.tick('tkMC', 'M', 'C', 1, base=True)
f.slabel('lAG', 'A', 'G', '6', side=-1); f.slabel('lGN', 'G', 'N', '?', side=-1, role='unk')
f.slabel('lBG', 'B', 'G', '?', side=1, role='unk'); f.slabel('lGM', 'G', 'M', '4', side=1)
keep(f)

# №15 — медиана AD: AB = 3, AC = 5, BC = 6
A, B, C = tri_sss(6, 5, 3)
f = Fig('a1_15', {'A': A, 'B': B, 'C': C, 'D': (3, 0)})
f.poly('tri', 'ABC', base=True); f.seg('AD', 'A', 'D', role='median', base=True); V(f, 'ABC'); f.vlabel('vD', 'D', dirdeg=-90)
sides(f, [('A', 'B'), ('A', 'C'), ('B', 'C')])
f.tick('tkBD', 'B', 'D'); f.tick('tkDC', 'D', 'C')
f.slabel('lAB', 'A', 'B', '3'); f.slabel('lAC', 'A', 'C', '5'); f.slabel('lBD', 'B', 'D', '3'); f.slabel('lDC', 'D', 'C', '3')
f.slabel('lAD', 'A', 'D', 'x', side=1, role='unk')
keep(f)

# №16 — AD ⊥ BC, BE ⊥ AC; BE = 9, AC = 12, BC = 18 (∠A доғал: E — CA-ның созындысында)
B = (0, 0); C = (18, 0); A = (18 - math.sqrt(108), 6); D = (A[0], 0); E = foot(B, A, C)
f = Fig('a1_16', {'A': A, 'B': B, 'C': C, 'D': D, 'E': E})
f.poly('tri', 'ABC', base=True); V(f, 'ABC'); f.vlabel('vD', 'D', dirdeg=-90); f.vlabel('vE', 'E', dirdeg=100)
f.seg('extA', 'A', 'E', role='aux', dash=True, base=True)
f.seg('AD', 'A', 'D', role='height', base=True); f.seg('BE', 'B', 'E', role='height', base=True)
f.right('rD', 'A', 'D', 'C', base=True); f.right('rE', 'B', 'E', 'C', base=True)
sides(f, [('A', 'C'), ('B', 'C')])
f.slabel('lBE', 'B', 'E', '9', side=1); f.slabel('lAC', 'A', 'C', '12'); f.slabel('lBC', 'B', 'C', '18', t=0.7)
f.slabel('lAD', 'A', 'D', '?', side=-1, role='unk')
keep(f)

# №17 — AC = 6, BC = 9, BH = 3 (AC-ға биіктік) → AK (BC-ға биіктік)
C = (0, 0); A = (6, 0); B = (math.sqrt(72), 3); H = (B[0], 0); K = foot(A, B, C)
f = Fig('a1_17', {'A': A, 'B': B, 'C': C, 'H': H, 'K': K})
f.poly('tri', 'ABC', base=True); V(f, 'ABC', A=-100, C=200); f.vlabel('vH', 'H', dirdeg=-90, base=False); f.vlabel('vK', 'K', dirdeg=115, base=False)
sides(f, [('A', 'C'), ('B', 'C')])
f.seg('extA', 'A', 'H', role='aux', dash=True); f.seg('BH', 'B', 'H', role='height'); f.right('rH', 'B', 'H', 'A')
f.seg('AK', 'A', 'K', role='height'); f.right('rK', 'A', 'K', 'B')
f.slabel('lAC', 'C', 'A', '6', side=-1); f.slabel('lBC', 'C', 'B', '9', side=1); f.slabel('lBH', 'B', 'H', '3', side=-1)
f.slabel('lAK', 'A', 'K', '?', side=-1, role='unk')
keep(f)

# №4 — CN биссектриса; AC = 7, BC = 8, AB = 6 → BN
A, B, C = tri_sss(8, 7, 6); N = lerp(B, A, 8 / 15)
f = Fig('a1_4', {'A': A, 'B': B, 'C': C, 'N': N})
f.poly('tri', 'ABC', base=True); f.seg('CN', 'C', 'N', role='bisector', base=True); V(f, 'ABC'); f.vlabel('vN', 'N', dirdeg=128, k=1.05)
sides(f, [('A', 'C'), ('B', 'C'), ('A', 'B')]); f.seg('AN', 'A', 'N'); f.seg('BN', 'B', 'N')
g(f.seg('dimAB', add(A, mul(nrm(perp(sub(B, A))), -1.55)), add(B, mul(nrm(perp(sub(B, A))), -1.55)), role='aux', dash=True), 'lAB')
g(f.ang('aC1', 'B', 'C', 'N', r=1.0, n=1, role='bis'), 'bisC'); g(f.ang('aC2', 'N', 'C', 'A', r=1.0, n=1, role='bis'), 'bisC')
f.slabel('lAC', 'A', 'C', '7'); f.slabel('lBC', 'B', 'C', '8'); f.slabel('lAB', 'A', 'B', '6', k=2.9, t=0.62)
f.slabel('lBN', 'B', 'N', '?', role='unk', side=-1, k=1.0); f.slabel('lAN', 'A', 'N', '', side=-1, k=1.0)
keep(f)

# №9 — BN биссектриса; AB = 6, BC = 8, CN = 4 → BN
A, B, C = tri_sss(8, 7, 6); N = lerp(A, C, 3 / 7)
f = Fig('a1_9', {'A': A, 'B': B, 'C': C, 'N': N})
f.poly('tri', 'ABC', base=True); f.seg('BN', 'B', 'N', role='bisector', base=True); V(f, 'ABC'); f.vlabel('vN', 'N', dirdeg=40)
sides(f, [('A', 'B'), ('B', 'C')]); f.seg('AN', 'A', 'N'); f.seg('NC', 'N', 'C')
g(f.ang('aB1', 'C', 'B', 'N', r=1.15, role='bis'), 'bisB'); g(f.ang('aB2', 'N', 'B', 'A', r=1.15, role='bis'), 'bisB')
f.slabel('lAB', 'A', 'B', '6'); f.slabel('lBC', 'B', 'C', '8'); f.slabel('lNC', 'N', 'C', '4')
f.slabel('lAN', 'A', 'N', '?', role='unk'); f.slabel('lBN', 'B', 'N', 'x', side=1, role='unk', t=0.45)
keep(f)

# ═════════════════════════ АТТ №1 · түсіндірме ═════════════════════════
# 1. Үшбұрыш: анықтама, бұрыштар, сыртқы бұрыш
f = Fig('t1_def', {'A': (0, 0), 'C': (7, 0), 'B': (2.4, 4.2), 'D': (9.6, 0)}, scale=10.5)
for n in 'ABC': f.dotp('d' + n, n)
V(f, 'ABC'); [f.els[-i - 1].__setitem__('id', f.els[-i - 1]['id']) for i in range(0)]
f.base = [b for b in f.base if not b.startswith('v')]
f.seg('AB', 'A', 'B'); f.seg('BC', 'B', 'C'); f.seg('CA', 'C', 'A')
f.slabel('la', 'B', 'C', 'a', role='side'); f.slabel('lb', 'C', 'A', 'b', role='side'); f.slabel('lc', 'A', 'B', 'c', role='side')
f.ang('angA', 'B', 'A', 'C', 'α', r=0.9, role='c1'); f.ang('angB', 'A', 'B', 'C', 'β', r=0.8, role='c2'); f.ang('angC', 'A', 'C', 'B', 'γ', r=0.8, role='c3')
f.seg('ext', 'C', 'D', role='aux'); f.ang('angExt', 'D', 'C', 'B', 'δ', r=0.65, role='c4')
f.text('f1', (0.0, -1.7), 'α + β + γ = 180°', size=1.0, align='l', role='formula')
f.text('f2', (0.0, -3.0), 'δ = α + β', size=1.0, align='l', role='formula')
f.text('f3', (5.2, -3.0), 'δ + γ = 180°', size=1.0, align='l', role='formula')
keep(f)

# 2. Үшбұрыштың түрлері (кесте 3 × 3)
f = Fig('t1_types', {'O': (0, 0), 'P': (26, 11)}, scale=21)
W0, CW, RH, HH = 7.4, 6.2, 3.1, 1.6   # жол атауы бағаны, ұяшық ені, жол биіктігі, тақырып биіктігі
x0, ytop = 0.0, 10.0
cols = [L('Сүйірбұрышты', 'Остроугольный'), L('Тікбұрышты', 'Прямоугольный'), L('Доғалбұрышты', 'Тупоугольный')]
rows = [L('Әртүрлі қабырғалы', 'Разносторонний'), L('Теңбүйірлі', 'Равнобедренный'), L('Теңқабырғалы', 'Равносторонний')]
Wt = W0 + 3 * CW; Ht = HH + 3 * RH
f.rect('grid', x0, ytop - Ht, Wt, Ht, role='aux', base=True)
f.els.append({'id': 'gridL', 't': 'ticks', 'role': 'aux', 'segs':
    [[[x0 + W0 + i * CW, ytop], [x0 + W0 + i * CW, ytop - Ht]] for i in range(3)] + [[[x0, ytop - HH - i * RH], [x0 + Wt, ytop - HH - i * RH]] for i in range(3)]})
f.base.append('gridL')
for i, s in enumerate(cols): g(f.text('hc%d' % (i + 1), (x0 + W0 + (i + 0.5) * CW, ytop - HH / 2), s, size=0.5), 'hdrC', 'col%d' % (i + 1))
for j, s in enumerate(rows): g(f.text('hr%d' % (j + 1), (x0 + W0 / 2, ytop - HH - (j + 0.5) * RH), s, size=0.5), 'hdrR', 'row%d' % (j + 1))
SH = {  # ұяшықтағы үшбұрыштар (0…1 бірлікте), белгілер
    (1, 1): ([(0, 0), (1, 0), (0.38, 0.85)], 0, None), (1, 2): ([(0, 0), (1, 0), (0, 0.8)], 0, 0),
    (1, 3): ([(0, 0), (0.62, 0), (1.05, 0.55)], 0, None), (2, 1): ([(0, 0), (0.8, 0), (0.4, 0.9)], 1, None),
    (2, 2): ([(0, 0), (0.85, 0), (0, 0.85)], 2, 0), (2, 3): ([(0, 0), (1.1, 0), (0.55, 0.32)], 1, None),
    (3, 1): ([(0, 0), (0.9, 0), (0.45, 0.78)], 3, None)}
for (r_, c_), (pts, eq, rt) in SH.items():
    cx = x0 + W0 + (c_ - 0.5) * CW; cy = ytop - HH - (r_ - 0.5) * RH
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; s = 1.9
    off = (cx - s * (min(xs) + max(xs)) / 2, cy - s * (min(ys) + max(ys)) / 2)
    P = [add(off, mul(p, s)) for p in pts]; nm = 'c%d%d' % (r_, c_)
    for k, pp in enumerate(P): f.P[nm + str(k)] = pp
    grp = (nm, 'row%d' % r_, 'col%d' % c_)
    g(f.poly(nm, [nm + '0', nm + '1', nm + '2'], base=True), *grp)
    if rt is not None: g(f.right(nm + 'r', nm + '1', nm + '0', nm + '2', size=0.25, base=True), *grp)
    if eq == 1: g(f.tick(nm + 't1', nm + '0', nm + '2', base=True), *grp); g(f.tick(nm + 't2', nm + '1', nm + '2', base=True), *grp)
    if eq == 2: g(f.tick(nm + 't1', nm + '0', nm + '1', base=True), *grp); g(f.tick(nm + 't2', nm + '0', nm + '2', base=True), *grp)
    if eq == 3:
        for a_, b_ in ((0, 1), (1, 2), (0, 2)): g(f.tick(nm + 't%d%d' % (a_, b_), nm + str(a_), nm + str(b_), base=True), *grp)
        g(f.text(nm + 'a', (cx + 1.95, cy - 0.3), '60°', size=0.5, role='angle'), *grp)
    if eq in (1, 2):
        b0, b1, ap = P[0], P[1], P[2]
for (r_, c_) in ((3, 2), (3, 3)):
    cx = x0 + W0 + (c_ - 0.5) * CW; cy = ytop - HH - (r_ - 0.5) * RH
    g(f.text('c%d%d' % (r_, c_), (cx, cy), '—', size=1.0, base=True), 'row3', 'col%d' % c_)
keep(f, textMin=19)

# 3. Үшбұрыш теңсіздігі
A = (0, 0); B = (6, 0); xC = (16 - 12.25 + 36) / 12; Cc = (xC, math.sqrt(16 - xC * xC))
f = Fig('t1_ineq', {'A': A, 'B': B, 'C': Cc, 'E': (9, 0), 'F': (17, 0), 'H': (12, 0), 'J': (13, 0)}, scale=17)
for nm, cc_, r_, a0, a1 in (('Larc1', A, 4, 16, 52), ('Larc2', B, 3.5, 122, 158), ('Rarc1', (9, 0), 3, 0, 75), ('Rarc2', (17, 0), 4, 105, 180)):
    f.els.append({'id': nm, 't': 'arc', 'role': 'aux', 'c': R(cc_), 'r': r_, 'a0': round(math.radians(a0), 4), 'a1': round(math.radians(a1), 4), 'n': 1, 'g': [nm[0]]})
f.seg('Lbase', 'A', 'B', role='side'); g(f.seg('Lb', 'A', 'C', role='side'), 'Ltri'); g(f.seg('Lc', 'B', 'C', role='side'), 'Ltri'); g(f.dotp('LC', 'C', role='found'), 'Ltri')
f.slabel('Lla', 'A', 'B', 'a = 6', side=-1); g(f.slabel('Llb', 'A', 'C', 'b = 4'), 'Ltri'); g(f.slabel('Llc', 'B', 'C', 'c = 3,5', k=1.5), 'Ltri')
f.seg('Rbase', 'E', 'F', role='side'); f.slabel('Rla', 'E', 'F', '8', side=-1)
g(f.text('Rl3', (10.1, 1.9), '3', size=0.9), 'R'); g(f.text('Rl4', (15.4, 2.4), '4', size=0.9), 'R')
f.seg('Rgap', 'H', 'J', role='unk')
g(f.text('Rq', (13.0, 4.7), '3 + 4 < 8', size=0.9, role='unk'), 'Rgap')
f.text('f1', (8.5, -2.6), 'a < b + c', size=1.15, role='formula')
f.text('f2', (8.5, -4.0), '|b − c| < a < b + c', size=1.15, role='formula')
keep(f)

# 4. Медиана
A = (0, 0); C = (10, 0); B = (3.6, 6); Mac = mid(A, C); Mab = mid(A, B); Mbc = mid(B, C); M = cen(A, B, C)
f = Fig('t1_med', {'A': A, 'B': B, 'C': C, 'P': Mac, 'Q': Mab, 'S': Mbc, 'M': M}, scale=12.5)
f.poly('tri', 'ABC', base=True); V(f, 'ABC')
f.seg('mB', 'B', 'P', role='median'); f.tick('tkAP', 'A', 'P', 3); f.tick('tkPC', 'P', 'C', 3)
f.seg('mA', 'A', 'S', role='median'); f.seg('mC', 'C', 'Q', role='median')
f.tick('tkAQ', 'A', 'Q', 1); f.tick('tkQB', 'Q', 'B', 1); f.tick('tkBS', 'B', 'S', 2); f.tick('tkSC', 'S', 'C', 2)
f.dotp('dM', 'M'); f.vlabel('vM', 'M', dirdeg=-60, k=0.7, base=False)
for nm, a_, b_, s, sd in (('l2x', 'A', 'M', '2x', 1), ('lx', 'M', 'S', 'x', 1), ('l2y', 'B', 'M', '2y', -1), ('ly', 'M', 'P', 'y', -1), ('l2z', 'C', 'M', '2z', -1), ('lz', 'M', 'Q', 'z', -1)):
    g(f.slabel(nm, a_, b_, s, side=sd, k=0.75), 'ratio')
for i, (p1, p2) in enumerate((('A', 'Q'), ('Q', 'B'), ('B', 'S'), ('S', 'C'), ('C', 'P'), ('P', 'A'))):
    nm = 's%d' % (i + 1); g(f.fill(nm, [p1, p2, 'M'], role='c%d' % (1 + i % 2)), 'six')
    g(f.text(nm + 'l', cen(f.P[p1], f.P[p2], M), 'S', size=0.8), 'six')
f.text('f1', (5, -2.0), 'm_a = ½·√(2b² + 2c² − a²)', size=1.1, role='formula')
keep(f)

# 5. Биіктік (сүйірбұрышты + доғалбұрышты)
A = (0, 0); C = (7, 0); B = (2.5, 5.0)
Hb = foot(B, A, C); Ha = foot(A, B, C); Hc = foot(C, A, B)
# ортоцентр: B-дан тік түзу x = 2.5 және A-дан BC-ға перпендикуляр түзудің қиылысы
d = sub(Ha, A); t = (2.5 - A[0]) / d[0]; Hh = add(A, mul(d, t))
P = (10.8, 0); Q = (14.8, 0); Rr = (9.3, 3.0); Fo = (9.3, 0)
f = Fig('t1_alt', {'A': A, 'B': B, 'C': C, 'Hb': Hb, 'Ha': Ha, 'Hc': Hc, 'H': Hh, 'P': P, 'Q': Q, 'R': Rr, 'F': Fo}, scale=14)
f.poly('tri', 'ABC', base=True); V(f, 'ABC')
f.seg('hB', 'B', 'Hb', role='height'); f.right('rB', 'B', 'Hb', 'C')
f.seg('hA', 'A', 'Ha', role='height'); f.right('rA', 'A', 'Ha', 'C')
f.seg('hC', 'C', 'Hc', role='height'); f.right('rC', 'C', 'Hc', 'B')
f.dotp('dH', 'H'); f.vlabel('vH', 'H', dirdeg=-52, k=1.1, base=False)
g(f.poly('o_tri', ['P', 'Q', 'R']), 'obt'); g(f.seg('o_ext', 'P', 'F', role='aux', dash=True), 'obt')
g(f.seg('o_h', 'R', 'F', role='height'), 'obt'); g(f.right('o_r', 'R', 'F', 'Q'), 'obt'); g(f.slabel('o_lh', 'R', 'F', 'h', side=1), 'obt')
g(f.ang('o_ang', 'Q', 'P', 'R', r=0.55, role='c4'), 'obt'); g(f.text('o_angl', (12.6, -0.9), '∠P > 90°', size=0.8, role='c4'), 'obt')
f.text('f1', (7.4, -2.1), 'S = ½·a·h_a = ½·b·h_b = ½·c·h_c', size=1.0, role='formula')
f.text('f2', (7.4, -3.5), 'a·h_a = b·h_b = c·h_c = 2S', size=1.0, role='formula')
keep(f)

# 6. Биссектриса: іштей сызылған шеңбер + қасиеті
A = (0, 0); C = (8, 0); B = (2.2, 5.0)
a_ = dist(B, C); b_ = dist(C, A); c_ = dist(A, B); Pp = a_ + b_ + c_
O = ((a_ * A[0] + b_ * B[0] + c_ * C[0]) / Pp, (a_ * A[1] + b_ * B[1] + c_ * C[1]) / Pp)
S2 = abs((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])); rr = S2 / Pp
Da = lerp(B, C, c_ / (b_ + c_)); Db = lerp(A, C, c_ / (a_ + c_)); Dc = lerp(A, B, b_ / (a_ + b_))
T1 = foot(O, A, C); T2 = foot(O, B, C); T3 = foot(O, A, B)
A2 = (11.0, 0.3); B2 = (18.4, 0.0); C2 = (15.0, 4.8)
bb = dist(A2, C2); cc2 = dist(A2, B2); D2 = lerp(C2, B2, bb / (bb + cc2))
f = Fig('t1_bis', {'A': A, 'B': B, 'C': C, 'O': O, 'Da': Da, 'Db': Db, 'Dc': Dc, 'T1': T1, 'T2': T2, 'T3': T3, 'A2': A2, 'B2': B2, 'C2': C2, 'D2': D2}, scale=15)
f.poly('tri', 'ABC', base=True); V(f, 'ABC')
f.seg('bA', 'A', 'Da', role='bisector'); g(f.ang('aA1', 'C', 'A', 'Da', r=0.8, role='bis'), 'bisA'); g(f.ang('aA2', 'Da', 'A', 'B', r=0.8, role='bis'), 'bisA')
f.seg('bB', 'B', 'Db', role='bisector'); f.seg('bC', 'C', 'Dc', role='bisector')
f.dotp('dO', 'O'); f.vlabel('vO', 'O', dirdeg=-55, k=1.0, base=False)
f.circle('inc', 'O', rr, role='c3')
for i, T in enumerate(('T1', 'T2', 'T3')):
    g(f.seg('r%d' % (i + 1), 'O', T, role='aux'), 'radii'); g(f.slabel('lr%d' % (i + 1), 'O', T, 'r', side=1, k=0.6), 'radii')
g(f.poly('P_tri', ['A2', 'B2', 'C2']), 'P'); g(f.seg('P_bis', 'A2', 'D2', role='bisector'), 'P')
g(f.ang('P_a1', 'B2', 'A2', 'D2', r=0.9, role='bis'), 'P'); g(f.ang('P_a2', 'D2', 'A2', 'C2', r=0.9, role='bis'), 'P')
for nm, a1_, b1_, s in (('P_lb', 'A2', 'C2', 'b'), ('P_lc', 'A2', 'B2', 'c'), ('P_lm', 'C2', 'D2', 'm'), ('P_ln', 'D2', 'B2', 'n')):
    g(f.slabel(nm, a1_, b1_, s, role='side', away=cen(A2, B2, C2)), 'P')
for nm, n_ in (('P_vA', 'A2'), ('P_vB', 'B2'), ('P_vC', 'C2')):
    g(f.vlabel(nm, n_, s=n_[0], base=False, away=cen(A2, B2, C2)), 'P')
f.slabel('P_ll', 'A2', 'D2', 'l', side=-1, k=0.8, t=0.62)
f.text('f1', (14.8, -1.6), 'b : c = m : n', size=1.05, role='formula')
f.text('f2', (14.8, -2.9), 'l = √(bc − mn)', size=1.05, role='formula')
f.text('f3', (9.2, -4.4), 'l_a = √(bc(b+c+a)(b+c−a)) / (b+c)', size=0.95, role='formula')
keep(f)

# ═════════════════════════ АТТ №2 · мысалдар ═════════════════════════
# №1 — AB ⊥ BC, BC = 3, AC = 7 → AB
f = Fig('b2_1', {'B': (0, 0), 'C': (3, 0), 'A': (0, math.sqrt(40))}, scale=7.6)
f.poly('tri', 'ABC', base=True); V(f, 'ABC', B=225); sides(f, [('A', 'B'), ('B', 'C'), ('A', 'C')])
f.right('rB', 'A', 'B', 'C', size=0.45)
f.slabel('lBC', 'B', 'C', '3'); f.slabel('lAC', 'A', 'C', '7'); f.slabel('lAB', 'A', 'B', 'x', role='unk')
keep(f)

# №4 — ∠A = 90°, CA = CD, AB = 4, BD = 2 → периметр
f = Fig('b2_4', {'B': (0, 0), 'C': (5, 0), 'A': (3.2, 2.4), 'D': (2, 0)}, scale=6.4)
f.poly('tri', 'ABC', base=True); f.seg('AD', 'A', 'D', base=True); V(f, 'ABC'); f.vlabel('vD', 'D', dirdeg=-90)
sides(f, [('A', 'B'), ('C', 'A'), ('B', 'C')]); f.seg('CD', 'C', 'D')
f.right('rA', 'B', 'A', 'C', size=0.32)
f.tick('tkCA', 'C', 'A'); f.tick('tkCD', 'C', 'D')
f.slabel('lAB', 'A', 'B', '4'); f.slabel('lBD', 'B', 'D', '2'); f.slabel('lCA', 'C', 'A', 'y'); f.slabel('lCD', 'D', 'C', 'y')
f.slabel('lBC', 'B', 'C', '5', k=2.4, role='found')
f.fill('triF', 'ABC')
keep(f)

# №15 — ∠B = 90°, ∠ACB = 45°, ∠BAD = 30°, BD = 4 → AC
s3 = math.sqrt(3)
f = Fig('b2_15', {'B': (0, 0), 'A': (0, 4 * s3), 'D': (4, 0), 'C': (4 * s3, 0)})
f.poly('tri', 'ABC', base=True); f.seg('AD', 'A', 'D', base=True); V(f, 'ABC', B=225); f.vlabel('vD', 'D', dirdeg=-90)
sides(f, [('A', 'B'), ('B', 'C'), ('A', 'C'), ('B', 'D')])
f.right('rB', 'A', 'B', 'C', size=0.6, base=True)
f.ang('angBAD', 'B', 'A', 'D', '30°', r=1.6); f.ang('angC', 'A', 'C', 'B', '45°', r=1.4)
f.slabel('lBD', 'B', 'D', '4'); f.slabel('lAC', 'A', 'C', 'x', role='unk')
f.slabel('lAB', 'A', 'B', '', role='found'); f.slabel('lBC', 'D', 'C', '', side=-1, role='found', k=1.0)
f.fill('triABD', 'ABD'); f.fill('triABC', 'ABC')
keep(f)

# №16 — ABC (∠C = 90°), ABD (∠B = 90°), ∠BAD = ∠DAC = 30°, AC = 2√3 → BD
f = Fig('b2_16', {'C': (0, 0), 'A': (0, 2 * s3), 'B': (-6, 0), 'D': (-4, -2 * s3), 'E': (-2, 0)})
f.poly('tri', 'ABC', base=True); f.seg('BD', 'B', 'D', base=True); f.seg('AD', 'A', 'D', base=True); V(f, 'ABCD'); f.vlabel('vE', 'E', dirdeg=-60, k=0.8)
sides(f, [('A', 'B'), ('A', 'C')])
f.right('rC', 'A', 'C', 'B', size=0.45, base=True); f.right('rB', 'A', 'B', 'D', size=0.45, base=True)
f.ang('angBAD', 'B', 'A', 'D', '30°', r=1.5, lab_k=0.85); f.ang('angDAC', 'D', 'A', 'C', '30°', r=1.0, lab_k=0.7)
f.ang('angABC', 'C', 'B', 'A', '30°', r=1.3)
f.slabel('lAC', 'A', 'C', '2√3', t=0.62, k=1.25); f.slabel('lBD', 'B', 'D', 'x', role='unk'); f.slabel('lAB', 'A', 'B', '', role='found')
f.fill('triABC', 'ABC'); f.fill('triABD', 'ABD')
keep(f)

# №14 — ∠A = 90°, AH ⊥ BC, BH = 2, HC = 8 → S
f = Fig('b2_14', {'B': (0, 0), 'H': (2, 0), 'C': (10, 0), 'A': (2, 4)})
f.poly('tri', 'ABC', base=True); f.seg('AH', 'A', 'H', role='height', base=True); V(f, 'ABC'); f.vlabel('vH', 'H', dirdeg=-90)
sides(f, [('B', 'H'), ('H', 'C'), ('B', 'C')])
f.right('rA', 'B', 'A', 'C', size=0.45, base=True); f.right('rH', 'A', 'H', 'C', size=0.4, base=True)
f.slabel('lBH', 'B', 'H', '2'); f.slabel('lHC', 'H', 'C', '8'); f.slabel('lAH', 'A', 'H', '?', side=1, role='unk')
f.fill('triF', 'ABC')
keep(f)

# №20 — ∠BAD = 90°, ∠ABC = 90°, AK ⊥ BD, AK = 6, KD = 9 → KC
f = Fig('b2_20', {'K': (0, 0), 'A': (0, 6), 'D': (9, 0), 'B': (-4, 0), 'C': (0, -8 / 3)})
for a_, b_ in (('A', 'B'), ('A', 'D'), ('B', 'D'), ('B', 'C')): f.seg(a_ + b_, a_, b_, base=True)
f.seg('AK', 'A', 'K', role='height', base=True); f.seg('KC', 'K', 'C', base=True); f.seg('BK', 'B', 'K'); f.seg('KD', 'K', 'D')
V(f, 'ABDC'); f.vlabel('vK', 'K', dirdeg=-45, k=0.8)
f.right('rA', 'B', 'A', 'D', size=0.5, base=True); f.right('rB', 'A', 'B', 'C', size=0.5, base=True); f.right('rK', 'A', 'K', 'D', size=0.45, base=True)
f.slabel('lAK', 'A', 'K', '6', side=1); f.slabel('lKD', 'K', 'D', '9', side=1); f.slabel('lBK', 'B', 'K', '?', side=1, role='unk')
f.slabel('lKC', 'K', 'C', '?', side=-1, role='unk')
f.fill('triABD', 'ABD'); f.fill('triABC', 'ABC')
keep(f)

# №12 — ∠B = 60°, AB = 6, BC = 8 → AC
f = Fig('b2_12', {'B': (0, 0), 'C': (8, 0), 'A': (3, 3 * s3)})
f.poly('tri', 'ABC', base=True); V(f, 'ABC'); sides(f, [('A', 'B'), ('B', 'C'), ('A', 'C')])
f.ang('angB', 'C', 'B', 'A', '60°', r=0.9)
f.slabel('lAB', 'A', 'B', '6'); f.slabel('lBC', 'B', 'C', '8'); f.slabel('lAC', 'A', 'C', 'x', role='unk')
keep(f)

# №13 — ∠C = α, cos α = 3/4, AB = 8, BC = 10 → AC
ca = 0.75; sa = math.sqrt(1 - ca * ca)
f = Fig('b2_13', {'B': (0, 0), 'C': (10, 0), 'A': (10 - 12 * ca, 12 * sa)})
f.poly('tri', 'ABC', base=True); V(f, 'ABC'); sides(f, [('A', 'B'), ('B', 'C'), ('A', 'C')])
f.ang('angC', 'A', 'C', 'B', 'α', r=1.0)
f.slabel('lAB', 'A', 'B', '8'); f.slabel('lBC', 'B', 'C', '10'); f.slabel('lAC', 'A', 'C', 'x', role='unk')
keep(f)

# №18 — ∠A = 45°, BC = 4√3 → R (∠C = 60°)
Rr = 2 * math.sqrt(6)
f = Fig('b2_18', {'O': (0, 0), 'A': pol(Rr, 105), 'B': pol(Rr, 225), 'C': pol(Rr, 315)})
f.poly('tri', 'ABC', base=True); V(f, 'ABC', A=95, B=220, C=-40); sides(f, [('B', 'C')])
f.ang('angA', 'B', 'A', 'C', '45°', r=0.9); f.ang('angC', 'A', 'C', 'B', '60°', r=0.8)
f.slabel('lBC', 'B', 'C', '4√3')
f.circle('circ', 'O', Rr, role='c3'); f.dotp('dO', 'O'); f.vlabel('vO', 'O', dirdeg=60, k=0.6, base=False)
f.seg('R', 'O', 'B', role='unk', dash=True); f.slabel('lR', 'O', 'B', 'R', side=1, role='unk', k=0.8)
keep(f)

# №11 — ∠B = 45°, ∠A = 15°, AC = 4√3 → AB (суретте 45° B төбесінде)
f = Fig('b2_11', {'B': (0, 0), 'A': (6, 6), 'C': (6 - math.sqrt(12), 0)}, scale=7.2)
f.poly('tri', 'ABC', base=True); V(f, 'ABC'); sides(f, [('A', 'B'), ('A', 'C')])
f.ang('angB', 'C', 'B', 'A', '45°', r=0.85); f.ang('angA', 'B', 'A', 'C', '15°', r=2.0, lab_k=1.25)
f.ang('angC', 'A', 'C', 'B', '120°', r=0.42, lab_k=0.9)
f.slabel('lAC', 'A', 'C', '4√3'); f.slabel('lAB', 'A', 'B', 'x', role='unk')
keep(f)

# ═════════════════════════ АТТ №2 · түсіндірме ═════════════════════════
# 1. Пифагор теоремасы: квадраттар 9 + 16 = 25
C = (0, 0); B = (3, 0); A = (0, 4); n_ = (0.8, 0.6)
f = Fig('t2_pyth', {'C': C, 'B': B, 'A': A, 'B1': add(B, mul(n_, 5)), 'A1': add(A, mul(n_, 5)), 'p': (3, -3), 'q': (0, -3), 'r': (-4, 4), 's': (-4, 0)}, scale=13)
f.poly('tri', 'ABC', base=True); V(f, 'ABC'); f.right('rC', 'A', 'C', 'B', size=0.4, base=True)
f.slabel('la', 'C', 'B', 'a', role='side', side=1); f.slabel('lb', 'A', 'C', 'b', role='side', side=1); f.slabel('lc', 'A', 'B', 'c', role='side', side=-1)
def gridsq(nm, P0, u, w, n, role):
    segs = []
    for i in range(1, n):
        segs.append([R(add(P0, mul(u, i))), R(add(add(P0, mul(u, i)), mul(w, n)))]); segs.append([R(add(P0, mul(w, i))), R(add(add(P0, mul(w, i)), mul(u, n)))])
    g(f.poly(nm, [P0, add(P0, mul(u, n)), add(add(P0, mul(u, n)), mul(w, n)), add(P0, mul(w, n))], role=role), nm)
    f.els.append({'id': nm + 'g', 't': 'ticks', 'role': 'aux', 'segs': segs, 'g': [nm]})
    g(f.fill(nm + 'f', [P0, add(P0, mul(u, n)), add(add(P0, mul(u, n)), mul(w, n)), add(P0, mul(w, n))], role=role), nm)
gridsq('sqA', C, (1, 0), (0, -1), 3, 'c1'); g(f.text('sqAl', (1.5, -1.5), 'a² = 9', size=0.75), 'sqA')
gridsq('sqB', C, (0, 1), (-1, 0), 4, 'c2'); g(f.text('sqBl', (-2, 2), 'b² = 16', size=0.75), 'sqB')
gridsq('sqC', B, nrm(sub(A, B)), n_, 5, 'c3'); g(f.text('sqCl', cen(B, A, f.P['A1'], f.P['B1']), 'c² = 25', size=0.8), 'sqC')
f.text('f1', (-4.0, -4.6), 'c² = a² + b²', size=1.15, align='l', role='formula')
f.text('f2', (-4.0, -6.0), 'a² = c² − b²', size=1.0, align='l', role='formula')
f.text('f3', (2.6, -6.0), '3-4-5 · 6-8-10 · 5-12-13', size=0.85, align='l', role='formula')
keep(f)

# 2. Ерекше тікбұрышты үшбұрыштар
f = Fig('t2_special', {'C': (0, 0), 'A': (0, 3), 'B': (3 * s3, 0), 'C2': (8.6, 0), 'A2': (8.6, 4.2), 'B2': (12.8, 0)}, scale=13)
g(f.poly('T1', ['A', 'B', 'C']), 'T1'); g(f.right('T1r', 'A', 'C', 'B', size=0.4), 'T1'); V(f, 'ABC'); f.base = [b for b in f.base if not b.startswith('v')]
for v_ in ('vA', 'vB', 'vC'): [e.__setitem__('g', ['T1']) for e in f.els if e['id'] == v_]
g(f.ang('T1a60', 'B', 'A', 'C', '60°', r=0.55), 'T1'); g(f.ang('T1a30', 'A', 'B', 'C', '30°', r=1.5, lab_k=0.8), 'T1')
g(f.slabel('T1lc', 'A', 'B', 'a', away=cen(A, B, C), t=0.42), 'T1')
f.slabel('T1ls', 'C', 'A', 'a/2', away=cen(A, B, C), k=1.4); f.seg('T1ss', 'C', 'A', role='found')
f.slabel('T1ll', 'C', 'B', '(a/2)·√3', away=cen(A, B, C)); f.seg('T1sl', 'C', 'B', role='found')
g(f.poly('T2', ['A2', 'B2', 'C2']), 'T2'); g(f.right('T2r', 'A2', 'C2', 'B2', size=0.4), 'T2')
g(f.ang('T2a1', 'B2', 'A2', 'C2', '45°', r=0.75, lab_k=0.8), 'T2'); g(f.ang('T2a2', 'A2', 'B2', 'C2', '45°', r=0.7), 'T2')
g(f.slabel('T2l1', 'C2', 'A2', 'a', away=(10.0, 1.4)), 'T2'); g(f.slabel('T2l2', 'C2', 'B2', 'a', away=(10.0, 1.4)), 'T2')
g(f.tick('T2t1', 'C2', 'A2'), 'T2'); g(f.tick('T2t2', 'C2', 'B2'), 'T2')
f.slabel('T2lc', 'A2', 'B2', 'a√2', role='found', away=(10.0, 1.4)); f.seg('T2sc', 'A2', 'B2', role='found')
for e in f.els:
    if e['t'] == 'lbl' and e.get('g') and e['g'][0].startswith('T1a'): e['g'].append('T1')
    if e['t'] == 'lbl' and e.get('g') and e['g'][0].startswith('T2a'): e['g'].append('T2')
keep(f)

# 3. Евклид теоремасы
A = (0, 0); B = (10, 0); Hh = (3.6, 0); C = (3.6, 4.8)
f = Fig('t2_euclid', {'A': A, 'B': B, 'C': C, 'H': Hh, 'Y': (0, -1.25), 'Z': (10, -1.25)}, scale=12)
f.poly('tri', 'ABC', base=True); V(f, 'ABC'); f.right('rC', 'A', 'C', 'B', size=0.4, base=True)
f.slabel('la', 'C', 'B', 'a', role='side'); f.slabel('lb', 'A', 'C', 'b', role='side')
f.seg('CH', 'C', 'H', role='height'); f.right('rH', 'C', 'H', 'B', size=0.35); f.vlabel('vH', 'H', dirdeg=-90, base=False)
f.slabel('lh', 'C', 'H', 'h', side=-1, k=0.8)
f.seg('AH', 'A', 'H', role='c1'); f.seg('HB', 'H', 'B', role='c2'); f.seg('BC', 'B', 'C'); f.seg('AC', 'A', 'C')
f.text('ln', (1.8, 0.55), 'n', size=0.95, role='c1'); f.text('lm', (6.8, 0.55), 'm', size=0.95, role='c2')
g(f.arrow('dimc1', (5, -1.25), (0, -1.25), role='aux'), 'dimc'); g(f.arrow('dimc2', (5, -1.25), (10, -1.25), role='aux'), 'dimc')
g(f.text('lc', (5, -1.95), 'c', size=0.95), 'dimc')
f.text('f1', (0, -3.3), 'h² = m·n', size=1.1, align='l', role='formula')
f.text('f2', (4.0, -3.3), 'a² = m·c,  b² = n·c', size=1.0, align='l', role='formula')
f.text('f3', (0, -4.7), 'a·b = h·c', size=1.1, align='l', role='formula')
keep(f)

# 4. Косинустар теоремасы
A = (0, 0); B = (8, 0); C = (2.6, 4.6)
f = Fig('t2_cos', {'A': A, 'B': B, 'C': C}, scale=11)
f.poly('tri', 'ABC', base=True); V(f, 'ABC')
f.seg('a', 'B', 'C'); f.seg('b', 'A', 'C'); f.seg('c', 'A', 'B')
f.slabel('la', 'B', 'C', 'a', role='side'); f.slabel('lb', 'A', 'C', 'b', role='side'); f.slabel('lc', 'A', 'B', 'c', role='side')
f.ang('angA', 'B', 'A', 'C', 'α', r=0.9, role='c4')
f.text('f1', (-0.4, -1.6), 'a² = b² + c² − 2bc·cos α', size=0.95, align='l', role='formula')
f.text('f2', (-0.4, -2.85), 'cos α = (b² + c² − a²) / 2bc', size=0.9, align='l', role='formula')
f.text('f3', (-0.4, -4.1), 'α = 90° ⇒ a² = b² + c²', size=0.9, align='l', role='formula')
g(f.text('tab1', (-0.4, -5.4), 'cos 30° = √3/2    cos 45° = √2/2', size=0.8, align='l'), 'tab')
g(f.text('tab2', (-0.4, -6.5), 'cos 60° = 1/2    cos 120° = −1/2', size=0.8, align='l'), 'tab')
keep(f)

# 5. Синустар теоремасы
Rr = 4.0
f = Fig('t2_sin', {'O': (0, 0), 'A': pol(Rr, 112), 'B': pol(Rr, 208), 'C': pol(Rr, 335)}, scale=12)
f.poly('tri', 'ABC', base=True); V(f, 'ABC', A=112, B=208, C=335)
f.ang('angA', 'B', 'A', 'C', r=0.8, role='c1'); f.ang('angB', 'A', 'B', 'C', r=0.8, role='c2'); f.ang('angC', 'A', 'C', 'B', r=0.8, role='c3')
f.slabel('la', 'B', 'C', 'a', role='c1'); f.slabel('lb', 'A', 'C', 'b', role='c2'); f.slabel('lc', 'A', 'B', 'c', role='c3')
f.circle('circ', 'O', Rr, role='aux'); f.dotp('dO', 'O'); f.vlabel('vO', 'O', dirdeg=-75, k=0.9, base=False)
for nm_, p_ in (('rA', 'A'), ('rB', 'B'), ('rC', 'C')): g(f.seg(nm_, 'O', p_, role='c4', dash=True), 'radii')
g(f.slabel('lR', 'O', 'A', 'R', side=-1, k=0.7, role='c4'), 'radii')
f.text('f1', (-4.4, -5.3), 'a/sin A = b/sin B = c/sin C', size=0.95, align='l', role='formula')
f.text('f2', (3.9, -5.3), '= 2R', size=0.95, align='l', role='formula')
g(f.text('tab1', (-4.4, -6.6), 'sin 120° = sin 60° = √3/2', size=0.8, align='l'), 'tab')
g(f.text('tab2', (-4.4, -7.7), 'sin 150° = sin 30° = 1/2', size=0.8, align='l'), 'tab')
keep(f)

# 6. Қай теорема? (шешім картасы)
f = Fig('t2_map', {'O': (0, 0), 'P': (20, 11)}, scale=22)
BOX = [('b1', 0, 5.8, L('Тік бұрыш бар', 'Есть прямой угол'), L('Пифагор · 30°-45°-60°', 'Пифагор · 30°-45°-60°')),
       ('b2', 11.4, 5.8, L('Гипотенузаға биіктік', 'Высота к гипотенузе'), L('Евклид', 'Евклид')),
       ('b3', 0, 0, L('2 қабырға + арасындағы бұрыш', '2 стороны + угол между'), L('Косинустар', 'Косинусы')),
       ('b4', 11.4, 0, L('Бұрыштар + қабырға · R', 'Углы + сторона · R'), L('Синустар', 'Синусы'))]
for nm, x, y, q, a_ in BOX:
    g(f.rect(nm + 'r', x, y, 10.6, 4.9, role='box'), nm)
    g(f.text(nm + 'q', (x + 5.3, y + 4.05), q, size=0.5), nm)
    g(f.text(nm + 'a', (x + 5.3, y + 0.7), a_, size=0.62, role='formula'), nm)
# кішкентай белгішелер
f.P.update({'i1a': (3.7, 7.1), 'i1b': (6.9, 7.1), 'i1c': (3.7, 8.9)})
g(f.poly('b1i', ['i1a', 'i1b', 'i1c']), 'b1'); g(f.right('b1ir', 'i1b', 'i1a', 'i1c', size=0.35), 'b1')
f.P.update({'i2a': (14.4, 7.1), 'i2b': (18.8, 7.1), 'i2c': (15.8, 8.9), 'i2h': (15.8, 7.1)})
g(f.poly('b2i', ['i2a', 'i2b', 'i2c']), 'b2'); g(f.seg('b2ih', 'i2c', 'i2h', role='height'), 'b2')
f.P.update({'i3a': (3.5, 1.5), 'i3b': (7.1, 1.5), 'i3c': (4.5, 3.1)})
g(f.poly('b3i', ['i3a', 'i3b', 'i3c']), 'b3'); g(f.ang('b3ia', 'i3b', 'i3a', 'i3c', r=0.5, role='c4'), 'b3')
g(f.circle('b4c', (16.7, 2.35), 0.95, role='aux'), 'b4'); f.P.update({'i4a': add((16.7, 2.35), pol(0.95, 100)), 'i4b': add((16.7, 2.35), pol(0.95, 215)), 'i4c': add((16.7, 2.35), pol(0.95, 330))})
g(f.poly('b4i', ['i4a', 'i4b', 'i4c']), 'b4')
keep(f, textMin=22)

out = os.path.join(os.path.dirname(__file__), '..', 'content', 'figures.json')
with open(out, 'w', encoding='utf-8') as fh: json.dump(FIGS, fh, ensure_ascii=False, separators=(',', ':'))
print('figures:', len(FIGS), 'bytes:', os.path.getsize(out))
