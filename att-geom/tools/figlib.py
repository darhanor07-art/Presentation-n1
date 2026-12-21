"""Геометриялық сызбаларды примитивтерге жинайтын шағын кітапхана.
Координаттар — математикалық (y жоғары). Әр элемент: id, t (түрі), role (стиль), шығатын примитивтер.
Рендерер (canvas/SVG) тек сызады: кесінді, доға, көпбұрыш, шеңбер, мәтін — есептеу осында."""
import math, json

def add(a, b): return (a[0] + b[0], a[1] + b[1])
def sub(a, b): return (a[0] - b[0], a[1] - b[1])
def mul(a, k): return (a[0] * k, a[1] * k)
def dot(a, b): return a[0] * b[0] + a[1] * b[1]
def ln(a): return math.hypot(a[0], a[1])
def nrm(a):
    l = ln(a); return (a[0] / l, a[1] / l)
def perp(a): return (-a[1], a[0])
def mid(a, b): return ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
def lerp(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
def dist(a, b): return ln(sub(a, b))
def foot(p, a, b):
    d = sub(b, a); t = dot(sub(p, a), d) / dot(d, d); return add(a, mul(d, t))
def cen(*ps): return (sum(p[0] for p in ps) / len(ps), sum(p[1] for p in ps) / len(ps))
def pol(r, deg): return (r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)))
def tri_sss(a, b, c, B=(0.0, 0.0), dirdeg=0.0, up=True):
    """B — бастапқы төбе, BC = a бағыты dirdeg, AB = c, AC = b. A жоғарғы жарты жазықтықта (up)."""
    C = add(B, pol(a, dirdeg))
    x = (c * c - b * b + a * a) / (2 * a); y = math.sqrt(max(c * c - x * x, 0)) * (1 if up else -1)
    ux = nrm(sub(C, B)); uy = perp(ux)
    A = add(B, add(mul(ux, x), mul(uy, y)))
    return A, B, C
def R(p, n=3): return [round(p[0], n), round(p[1], n)]

class Fig:
    def __init__(self, fid, pts, scale=None):
        self.id = fid; self.P = {k: tuple(v) for k, v in pts.items()}; self.els = []; self.base = []
        xs = [p[0] for p in self.P.values()]; ys = [p[1] for p in self.P.values()]
        self.diag = scale or math.hypot(max(xs) - min(xs), max(ys) - min(ys))
        self.fs = 0.052 * self.diag          # жазу өлшемі (мат. бірлікте)
        self.c = cen(*self.P.values())
    def p(self, k): return self.P[k] if isinstance(k, str) else tuple(k)
    def _add(self, el, base):
        if any(e['id'] == el['id'] for e in self.els): raise ValueError('dup id ' + el['id'] + ' in ' + self.id)
        self.els.append(el)
        if base: self.base.append(el['id'])
        return el
    # ── примитивтер ──
    def seg(self, id, a, b, role='side', dash=False, base=False, ext=0.0):
        A, B = self.p(a), self.p(b)
        return self._add({'id': id, 't': 'seg', 'role': role, 'a': R(A), 'b': R(B), 'dash': dash}, base)
    def poly(self, id, names, role='side', base=False, closed=True):
        return self._add({'id': id, 't': 'poly', 'role': role, 'pts': [R(self.p(n)) for n in names], 'closed': closed}, base)
    def fill(self, id, names, role='hl', base=False):
        return self._add({'id': id, 't': 'fill', 'role': role, 'pts': [R(self.p(n)) for n in names]}, base)
    def circle(self, id, c, r, role='aux', base=False, dash=False):
        return self._add({'id': id, 't': 'circle', 'role': role, 'c': R(self.p(c)), 'r': round(r, 3), 'dash': dash}, base)
    def dotp(self, id, at, role='point', base=False):
        return self._add({'id': id, 't': 'dot', 'role': role, 'at': R(self.p(at)), 'r': round(0.012 * self.diag, 3)}, base)
    def text(self, id, at, s, size=1.0, align='c', role='text', base=False):
        return self._add({'id': id, 't': 'lbl', 'role': role, 'at': R(self.p(at)), 's': s, 'fs': round(self.fs * size, 3), 'align': align}, base)
    def vlabel(self, id, name, s=None, dirdeg=None, k=1.0, base=True, away=None):
        P = self.p(name)
        if dirdeg is None:
            ref = self.p(away) if away else self.c
            d = nrm(sub(P, ref))
        else:
            d = pol(1, dirdeg)
        at = add(P, mul(d, self.fs * 0.95 * k))
        return self._add({'id': id, 't': 'lbl', 'role': 'vertex', 'at': R(at), 's': s or name, 'fs': round(self.fs * 1.05, 3), 'align': 'c'}, base)
    def slabel(self, id, a, b, s, side=None, k=1.0, t=0.5, role='value', base=False, away=None):
        """Кесіндінің жанындағы жазу. side=+1/-1 — a→b бағытына сол/оң; әйтпесе фигура центрінен алыс жаққа."""
        A, B = self.p(a), self.p(b); M = lerp(A, B, t); n = nrm(perp(sub(B, A)))
        if side is None:
            ref = self.p(away) if away else self.c
            side = 1 if dot(n, sub(M, ref)) >= 0 else -1
        at = add(M, mul(n, side * self.fs * 0.85 * k))
        return self._add({'id': id, 't': 'lbl', 'role': role, 'at': R(at), 's': s, 'fs': round(self.fs, 3), 'align': 'c'}, base)
    def ang(self, id, a, o, b, s=None, n=1, r=None, role='ang', base=False, lab_id=None, lab_k=1.0, lab_base=None):
        O, A, B = self.p(o), self.p(a), self.p(b)
        a0 = math.atan2(A[1] - O[1], A[0] - O[0]); a1 = math.atan2(B[1] - O[1], B[0] - O[0])
        sweep = (a1 - a0) % (2 * math.pi)
        if sweep > math.pi: a0, a1 = a1, a0; sweep = 2 * math.pi - sweep
        r = r or 0.085 * self.diag
        el = self._add({'id': id, 't': 'arc', 'role': role, 'c': R(O), 'r': round(r, 3), 'a0': round(a0, 4), 'a1': round(a0 + sweep, 4), 'n': n}, base)
        if s is not None:
            mida = a0 + sweep / 2
            rr = r + self.fs * (0.95 if sweep > 0.6 else 1.6) * lab_k
            at = add(O, (rr * math.cos(mida), rr * math.sin(mida)))
            self._add({'id': lab_id or ('l' + id), 't': 'lbl', 'role': 'unk' if role == 'unk' else 'angle', 'at': R(at), 's': s, 'fs': round(self.fs, 3), 'align': 'c', 'g': [id]}, base if lab_base is None else lab_base)
        return el
    def right(self, id, a, o, b, size=None, base=False, role='mark'):
        O, A, B = self.p(o), self.p(a), self.p(b); s = size or 0.045 * self.diag
        u = nrm(sub(A, O)); w = nrm(sub(B, O))
        p1 = add(O, mul(u, s)); p2 = add(add(O, mul(u, s)), mul(w, s)); p3 = add(O, mul(w, s))
        return self._add({'id': id, 't': 'poly', 'role': role, 'pts': [R(p1), R(p2), R(p3)], 'closed': False}, base)
    def tick(self, id, a, b, n=1, base=False, t=0.5, role='mark'):
        A, B = self.p(a), self.p(b); M = lerp(A, B, t); d = nrm(sub(B, A)); q = perp(d)
        L = 0.03 * self.diag; gap = 0.018 * self.diag; segs = []
        for i in range(n):
            off = (i - (n - 1) / 2) * gap; c = add(M, mul(d, off))
            segs.append([R(add(c, mul(q, L / 2))), R(sub(c, mul(q, L / 2)))])
        return self._add({'id': id, 't': 'ticks', 'role': role, 'segs': segs}, base)
    def arrow(self, id, a, b, role='aux', base=False):
        A, B = self.p(a), self.p(b); d = nrm(sub(B, A)); q = perp(d); h = 0.03 * self.diag
        head = [R(add(sub(B, mul(d, h)), mul(q, h * 0.55))), R(B), R(sub(sub(B, mul(d, h)), mul(q, h * 0.55)))]
        return self._add({'id': id, 't': 'arrow', 'role': role, 'a': R(A), 'b': R(B), 'head': head}, base)
    def rect(self, id, x, y, w, h, role='box', base=False):
        return self._add({'id': id, 't': 'poly', 'role': role, 'pts': [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], 'closed': True}, base)
    def out(self, **kw):
        xs, ys = [], []
        def take(p): xs.append(p[0]); ys.append(p[1])
        for e in self.els:
            t = e['t']
            if t in ('seg', 'arrow'): take(e['a']); take(e['b'])
            elif t in ('poly', 'fill'): [take(p) for p in e['pts']]
            elif t == 'circle': take((e['c'][0] - e['r'], e['c'][1] - e['r'])); take((e['c'][0] + e['r'], e['c'][1] + e['r']))
            elif t == 'lbl':
                w = e['fs'] * 0.32 * max(1, len(e['s'])); h = e['fs'] * 0.7
                x0 = e['at'][0] - w if e['align'] == 'c' else (e['at'][0] - 2 * w if e['align'] == 'r' else e['at'][0])
                take((x0, e['at'][1] - h)); take((x0 + 2 * w, e['at'][1] + h))
            elif t == 'arc': take(e['c'])
            elif t == 'ticks': [take(p) for s in e['segs'] for p in s]
            elif t == 'dot': take(e['at'])
        m = 0.03 * self.diag
        d = {'id': self.id, 'view': [round(min(xs) - m, 3), round(min(ys) - m, 3), round(max(xs) + m, 3), round(max(ys) + m, 3)],
             'fs': round(self.fs, 3), 'lw': round(0.0062 * self.diag, 4), 'base': self.base, 'els': self.els}
        d.update(kw)
        return d
