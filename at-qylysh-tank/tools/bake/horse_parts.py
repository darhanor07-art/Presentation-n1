# things grown on the skin: mane, forelock, tail as solid painted locks; bridle, halter, blanket, saddle, girth, greatcoat roll, stirrups
import numpy as np
from mathutils.kdtree import KDTree
from horse_mesh import smooth, unit, normals

X, Y, Z = np.eye(3)
LEATHER, DARK, BRASS, FELT, ROLL, IRON = 2, 3, 4, 5, 6, 7
TAU = 2 * np.pi

class Mesh:
    """pieces collected into one part; every vertex knows its paint and how it moves"""
    def __init__(self): self.v, self.t, self.mat, self.uv, self.s, self.sw, self.n = [], [], [], [], [], [], 0
    def add(self, V, T, mat, uv=None, s=0, sw=0):
        k = V.shape[-2]; T = np.asarray(T); c = V[0] - V[0].mean(0)
        if (c[T[:, 0]] * np.cross(c[T[:, 1]], c[T[:, 2]])).sum() < 0: T = T[:, [0, 2, 1]]          # normals look out of every piece
        self.v.append(V); self.t.append(T + self.n); self.n += k
        for lst, x, d in ((self.mat, mat, ()), (self.s, s, ()), (self.sw, sw, ()), (self.uv, 0 if uv is None else uv, (2,))): lst.append(np.broadcast_to(np.asarray(x, float), (k,) + d).copy())
    def pack(self):
        return dict(V=np.concatenate(self.v, 1), tri=np.concatenate(self.t), mat=np.concatenate(self.mat), uv=np.concatenate(self.uv), s=np.concatenate(self.s), sw=np.concatenate(self.sw))

def resample(P, n):
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); u = np.linspace(0, d[-1], n)
    return np.stack([np.interp(u, d, P[:, k]) for k in range(3)], 1)

def spline(C, n):
    """Catmull-Rom through control points"""
    C = np.asarray(C, float); m = len(C) - 1; out = []
    for x in np.linspace(0, m, n * 3):
        i = min(int(x), m - 1); u = x - i; a, b, c, d = C[max(i - 1, 0)], C[i], C[i + 1], C[min(i + 2, m)]
        out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - 3 * c + d - a) * u ** 3))
    return resample(np.array(out), n)

def sweep(P, side, up, w, th, cap=True):
    """a flat strap or a leaf: rings of four along P; side = across, up = thickness"""
    n = len(P); V = np.zeros((n, 4, 3)); w = np.broadcast_to(w, (n,)); th = np.broadcast_to(th, (n,))
    V[:, 0] = P + side * w[:, None] / 2; V[:, 1] = P + up * th[:, None]; V[:, 2] = P - side * w[:, None] / 2; V[:, 3] = P - up * th[:, None]
    T = []
    for i in range(n - 1):
        for k in range(4):
            a, b, c, d = i * 4 + k, i * 4 + (k + 1) % 4, (i + 1) * 4 + (k + 1) % 4, (i + 1) * 4 + k; T += [(a, b, c), (a, c, d)]
    if cap: T += [(0, 2, 1), (0, 3, 2), ((n - 1) * 4, (n - 1) * 4 + 1, (n - 1) * 4 + 2), ((n - 1) * 4, (n - 1) * 4 + 2, (n - 1) * 4 + 3)]
    return V.reshape(-1, 3), np.array(T)

def frames_along(P, ref):
    """across and out vectors of a path, `ref` = which way the flat side looks (per point or one)"""
    T = unit(np.gradient(P, axis=0)); ref = np.broadcast_to(ref, P.shape); side = unit(np.cross(T, ref)); return side, unit(np.cross(side, T))

# ------------------------------------------------------------------------------------------------ hair
def push_out(skin, p, gap):
    loc, n, _, _ = skin.near(p); h = (p - loc) @ n
    return loc + n * gap if h < gap else p

def lock(pts, ref, width):
    """one painted lock: a tapered leaf with thickness along pts[ph][rings]"""
    V = []
    rings = len(pts[0]); t = np.linspace(0, 1, rings); w = width * (1 - t ** 2.4) * (0.62 + 0.38 * np.minimum(1, t * 3.5)) + 0.004; th = 0.010 * (1 - t) + 0.0025
    for P, R in zip(pts, ref):
        side, out = frames_along(P, R); v, T = sweep(P, side, out, w, th); V.append(v)
    uv = np.stack([np.tile([1.0, 0, -1, 0], rings), np.repeat(t, 4)], 1)
    return np.array(V), T, uv

def hair(skins, clip, C, lod, out):
    """C: dict of crest points, poll data and tail spine, per phase. Adds the locks to `out` (Mesh) and returns (root index, hang) per vertex"""
    skin_V = skins; nph = skins.V.shape[0]; rings = 9 if lod == 0 else 5; roots, hang = [], []
    gallop = clip == 'gallop'
    def add(pts, ref, width, s, grav):
        V, T, uv = lock(pts, ref, width); base = out.n; out.add(V, T, 1, uv=uv, s=s)
        roots.append(np.full(V.shape[1], base)); hang.append(uv[:, 1] * grav)
    clear = lambda t: 0.012 + 0.006 * t
    # ---- mane: a painted curtain on the right of the neck with a pointed hem, single locks over it
    def crest(p, s):
        R = C['crest'](p, s); T = unit(C['crest'](p, min(s + 0.05, 1)) - C['crest'](p, s - 0.05)); U = unit(np.cross(T, -X)); return R, T, U if U[1] > 0 else -U
    nc, nk = (44, 9) if lod == 0 else (13, 5); tooth = (0.90, 1.0, 0.95, 0.84); outer = np.zeros((nph, nc, nk, 3)); inner = np.zeros((nph, nc, nk, 3))
    for i in range(nc):
        f = i / (nc - 1); s = 0.10 + 0.88 * f
        length = (0.35 if gallop else 0.36) * (0.66 + 0.34 * np.sin(np.pi * (0.15 + 0.8 * f))) * tooth[i % 4] * (1 + 0.10 * np.sin(i * 0.9))
        for p in range(nph):
            R, T, U = crest(p, s); ph = TAU * p / nph; sk = skins_ph(skins, p); q = R - U * 0.006 - X * 0.004; P = [q]; rf = [unit(U - X * 0.3)]
            back = unit(-T * 0.55 - Z * 0.75 + Y * 0.22); d0 = unit(-X + U * 0.6 - T * 0.2)
            for k in range(1, nk):
                t = k / (nk - 1)
                if gallop:
                    q = R + back * length * t + U * (0.075 * np.sin(np.pi * t * 0.75) + 0.045 * t * np.sin(ph - t * 4.4 - i * 0.4)) - X * (0.018 + 0.07 * t); q = push_out(sk, q, 0.011 + 0.004 * t); n = unit(-X + U * 0.35)
                else:
                    w = smooth(0.02, 0.40, t); d = unit(d0 * (1 - w) + (-Y + T * (0.10 - 0.40 * t * t)) * w)
                    q = push_out(sk, q + d * length / (nk - 1), 0.013); n = sk.near(q)[1]; q = q - X * 0.008 * t * (1 + np.sin(ph + i * 0.25 - t * 2)) + Z * 0.008 * t * np.sin(ph + i * 0.3)
                P.append(q); rf.append(unit(n + rf[-1]))
            P = np.array(P); rf = np.array(rf); th = 0.010 * (1 - np.linspace(0, 1, nk) ** 2)[:, None] + 0.0015
            outer[p, i] = P + rf * th; inner[p, i] = P - rf * 0.004
    V = np.concatenate([outer.reshape(nph, -1, 3), inner.reshape(nph, -1, 3)], 1); m = nc * nk; T_ = []
    for i in range(nc - 1):
        for k in range(nk - 1):
            a, b, c, d = i * nk + k, (i + 1) * nk + k, (i + 1) * nk + k + 1, i * nk + k + 1
            T_ += [(a, b, c), (a, c, d), (a + m, c + m, b + m), (a + m, d + m, c + m)]
    ring = [i * nk for i in range(nc)] + [(nc - 1) * nk + k for k in range(1, nk)] + [i * nk + nk - 1 for i in range(nc - 2, -1, -1)] + [k for k in range(nk - 2, 0, -1)]
    for j, a in enumerate(ring):
        b = ring[(j + 1) % len(ring)]; T_ += [(a, a + m, b + m), (a, b + m, b)]
    T_ = np.array(T_); ss_ = np.repeat(0.10 + 0.88 * np.linspace(0, 1, nc), nk); tt = np.tile(np.linspace(0, 1, nk), nc)
    uv = np.stack([np.repeat(np.tile((-0.7, -0.1, 0.45, 0.9), nc)[:nc], nk), tt], 1); base = out.n
    out.add(V, T_, 1, uv=np.concatenate([uv, uv]), s=np.concatenate([ss_, ss_]))
    a_, b_, c_ = V[0, T_[0]]; flip = np.cross(b_ - a_, c_ - a_) @ (a_ - V[0, T_[0][0] + m]) < 0
    out.t[-1] = (T_[:, [0, 2, 1]] if flip else T_) + base
    roots.append(base + np.concatenate([np.repeat(np.arange(nc) * nk, nk)] * 2)); hang.append(np.concatenate([tt, tt]) * (0.12 if gallop else 0.78))
    nm = 7 if lod == 0 else 3
    for i in range(nm):
        f = i / (nm - 1); s = 0.16 + 0.80 * f; pts, ref = [], []
        length = (0.40 if gallop else 0.36) * (0.70 + 0.30 * np.sin(np.pi * (0.15 + 0.8 * f))) * (1 + 0.16 * ((i * 7) % 3 - 1))
        for p in range(nph):
            R = C['crest'](p, s); T = unit(C['crest'](p, min(s + 0.05, 1)) - C['crest'](p, s - 0.05)); U = unit(np.cross(T, -X)); U = U if U[1] > 0 else -U
            R = R - U * 0.012 - X * 0.012 * (1 if i % 2 else -0.3); ph = TAU * p / nph; P = [R]
            if gallop:
                back = unit(-T * 0.55 - Z * 0.75 + Y * 0.22); lag = C['crest'](p, s)[1] - C['crest']((p - 2) % nph, s)[1]
                for k in range(1, rings):
                    t = k / (rings - 1); q = R + back * length * t + U * (0.095 * np.sin(np.pi * t * 0.75) + 0.052 * t * np.sin(ph - t * 4.4 - i * 1.1)) - X * (0.015 + 0.085 * t + 0.022 * t * np.sin(ph - t * 3 + i)) - Y * lag * t * 0.7
                    P.append(push_out(skins_ph(skins, p), q, clear(t) + 0.016))
                rf = unit(-X + U * 0.35)
            else:
                d0 = unit(-X * 1.0 + U * 0.55 - T * 0.15); q = R.copy(); step = length / (rings - 1); sk = skins_ph(skins, p)
                for k in range(1, rings):
                    t = k / (rings - 1); d = unit(d0 * (1 - smooth(0.02, 0.38, t)) + (-Y + T * (0.10 - 0.36 * t * t)) * smooth(0.02, 0.38, t))
                    q = push_out(sk, q + d * step, 0.030 + 0.004 * np.sin(i * 2.1))
                    q2 = q + Z * 0.012 * t * np.sin(ph + i * 0.8) - X * 0.012 * t * (1 + np.sin(ph * 1 + i * 0.5 - t * 2))
                    P.append(q2)
                rf = None
            P = np.array(P); pts.append(P)
            if rf is None:
                sk = skins_ph(skins, p); rf = np.array([sk.near(q)[1] for q in P]); rf = unit(rf + np.roll(rf, 1, 0) * np.r_[0, np.ones(len(P) - 1)][:, None])
            ref.append(rf)
        add(pts, ref, (0.070 if gallop else 0.062) * (1.5 if lod else 1) * (1 + 0.12 * ((i * 5) % 3 - 1)), s, 0.12 if gallop else 0.78)
    # ---- forelock between the ears
    for i, off in enumerate((-0.035, 0.0, 0.035) if lod == 0 else (0.0,)):
        pts, ref = [], []; length = (0.20 if gallop else 0.25) - 0.035 * abs(off) / 0.035 + (0.025 if i == 1 else 0)
        for p in range(nph):
            h = C['head'](p); R = h['poll'] + h['l'] * off * 0.8 + h['f'] * 0.012; ph = TAU * p / nph; sk = skins_ph(skins, p); P = [R]; q = R.copy()
            for k in range(1, rings):
                t = k / (rings - 1)
                if gallop: q = R + unit(-h['a'] * 0.95 + h['f'] * 0.12) * length * t + h['l'] * (off * t * 1.2 + 0.02 * t * np.sin(ph - t * 4 + i * 2)) + h['f'] * 0.015 * t * np.sin(ph - t * 3 + i)
                else: q = q + unit(h['a'] + h['f'] * max(0, 1.1 - 2.6 * t) + h['l'] * (off * 4 - 0.30 + 0.12 * np.sin(ph + i))) * length / (rings - 1)
                q = push_out(sk, q, (0.018 if gallop else 0.030) if k < rings - 2 else 0.016); P.append(q)
            P = np.array(P); pts.append(P); ref.append(np.tile(h['f'], (rings, 1)))
        add(pts, ref, 0.058 * (2 if lod else 1), 1.0, 0.0 if gallop else 0.35)
    # ---- tail: a full plume from the dock round its core; the locks leave at different places and end at different heights
    nt = 13 if lod == 0 else 5
    for i in range(nt):
        ang = TAU * (i * 0.618 % 1); pts, ref = [], []; start = 0.01 + 0.34 * ((i * 5) % nt) / nt; end = 0.86 + 0.28 * ((i * 7) % nt) / nt
        for p in range(nph):
            spine = C['tail'](p); ph = TAU * p / nph; sk = skins_ph(skins, p); P = []
            for k in range(rings + 2):
                t = k / (rings + 1); u = start + (end - start) * t
                c = spine(u); d = unit(spine(min(u + 0.04, 1)) - spine(max(u - 0.04, 0))); e1 = unit(np.cross(d, X)); e2 = np.cross(d, e1)
                if end > 1: c = c + d * max(u - 1, 0) * 0.85
                swell = np.sin(np.pi * min(1, (u ** 0.8) * 0.9)); fan = (e1 * np.cos(ang) + e2 * np.sin(ang)) * (0.016 + 0.082 * swell) * (1 if gallop else 0.85)
                curl = (e1 * np.sin(ang) - e2 * np.cos(ang)) * 0.022 * np.sin(t * 4.2 + i * 1.3) * t
                wave = e1 * (0.06 if gallop else 0.0) * t * np.sin(ph - t * 4.5 - i * 0.9) + X * (0.035 if gallop else 0.0) * t * np.sin(ph - t * 3.5 - i * 1.7)
                q = c + fan + curl + wave; P.append(push_out(sk, q, 0.015) if k else q)
            P = np.array(P); pts.append(P); ref.append(np.tile(unit(X * np.cos(ang * 0.6) + Y * np.sin(ang * 0.6) * 0.5), (rings + 2, 1)))
        add(pts, ref, (0.105 + 0.03 * (i % 3)) * (1.4 if lod else 1), 0.0, 0.0)
    return np.concatenate(roots), np.concatenate(hang)

_cache = {}
def skins_ph(skin, p):
    """a tree of its own for every phase, built once"""
    from horse_mesh import Skin
    key = (id(skin), p)
    if key not in _cache:
        s = Skin.__new__(Skin)
        from mathutils.bvhtree import BVHTree
        s.bvh = BVHTree.FromPolygons(skin.V[p].tolist(), skin.tri.tolist()); _cache[key] = s
    return _cache[key]

# ------------------------------------------------------------------------------------------------ tack
class Body:
    """rays on phase 0 of the skin, in the body and in the head"""
    def __init__(self, skin, head, barrel):
        self.sk, self.h, self.barrel = skin, head, barrel
    def torso(self, z, phi, off):
        """phi: 0 = top, +90 deg = the left flank, 180 = belly"""
        ylo, yhi = self.barrel(z); c = np.array([0, (ylo + yhi) / 2, z]); d = np.array([np.sin(phi), np.cos(phi), 0.0])
        h = self.sk.ray(c, d)
        if h is None: h = c + d * 0.3
        n = self.sk.near(h)[1]; n = unit(n * 0.5 + d * 0.5)
        return h + n * off, n
    def head(self, a, phi, off):
        """a: 0 = poll .. 1 = muzzle; phi: 0 = forehead, +90 deg = left cheek, 180 = under the jaw"""
        h = self.h; c = h['section'](a); d = h['f'] * np.cos(phi) + h['l'] * np.sin(phi)
        hit = self.sk.ray(c + d * 0.4, -d)
        if hit is None: hit = c + d * 0.08
        n = self.sk.near(hit)[1]; n = n if n @ d > 0 else d
        n = unit(n * 0.6 + d * 0.4)
        return hit + n * off, n

def slab(fn, nu, nv, thick):
    """a closed pad from a grid fn(u, v) -> (point, normal), u, v in 0..1; thick(u, v)"""
    G = [[fn(i / (nu - 1), j / (nv - 1)) for j in range(nv)] for i in range(nu)]
    inner = np.array([g[0] for r in G for g in r]); nrm = np.array([g[1] for r in G for g in r]); th = np.array([thick(i / (nu - 1), j / (nv - 1)) for i in range(nu) for j in range(nv)])
    V = np.concatenate([inner + nrm * th[:, None], inner]); m = nu * nv; T = []
    for i in range(nu - 1):
        for j in range(nv - 1):
            a, b, c, d = i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1
            T += [(a, b, c), (a, c, d), (a + m, c + m, b + m), (a + m, d + m, c + m)]
    ring = [i * nv for i in range(nu)] + [(nu - 1) * nv + j for j in range(1, nv)] + [i * nv + nv - 1 for i in range(nu - 2, -1, -1)] + [j for j in range(nv - 2, 0, -1)]
    for k, a in enumerate(ring):
        b = ring[(k + 1) % len(ring)]; T += [(a, a + m, b + m), (a, b + m, b)]
    T = np.array(T)
    return V, T

def band(pts, nrm, width, thick=0.007, closed=False):
    """a strap over surface points: flat side follows the skin"""
    P = np.array(pts); N = np.array(nrm)
    if closed: P = np.concatenate([P, P[:1]]); N = np.concatenate([N, N[:1]])
    T = unit(np.gradient(P, axis=0)); side = unit(np.cross(T, N)); up = unit(np.cross(side, T)); up *= np.sign((up * N).sum(1, keepdims=True) + 1e-9)
    V, F = sweep(P, side, up, width, thick / 2, cap=not closed)
    return V, F

def torus(c, axis, R, r, n=14, m=6):
    axis = unit(axis); e1 = unit(np.cross(axis, Y if abs(axis[1]) < 0.9 else X)); e2 = np.cross(axis, e1); V, T = [], []
    for i in range(n):
        a = TAU * i / n; d = e1 * np.cos(a) + e2 * np.sin(a)
        for j in range(m):
            b = TAU * j / m; V.append(c + d * (R + r * np.cos(b)) + axis * r * np.sin(b))
    for i in range(n):
        for j in range(m):
            a, b, c_, d = i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + (j + 1) % m, i * m + (j + 1) % m; T += [(a, b, c_), (a, c_, d)]
    return np.array(V), np.array(T)

def tube(P, r, m=7):
    T_ = unit(np.gradient(P, axis=0)); r = np.broadcast_to(r, (len(P),)); V, T = [], []
    for i, p in enumerate(P):
        e1 = unit(np.cross(T_[i], Y if abs(T_[i][1]) < 0.9 else Z)); e2 = np.cross(T_[i], e1)
        for j in range(m): V.append(p + (e1 * np.cos(TAU * j / m) + e2 * np.sin(TAU * j / m)) * r[i])
    for i in range(len(P) - 1):
        for j in range(m):
            a, b, c, d = i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j; T += [(a, b, c), (a, c, d)]
    for end, i in ((0, 0), (1, len(P) - 1)):
        k = len(V); V.append(P[i])
        for j in range(m): T.append((k, i * m + (j + 1) % m, i * m + j) if end == 0 else (k, i * m + j, i * m + (j + 1) % m))
    return np.array(V), np.array(T)

def tack(skin, body, seat0, rigid, lod):
    """seat0 = the seat point on phase 0; rigid(ph) -> (R, t) of the saddle. Returns three Mesh objects: saddle, bridle, halter"""
    nph = skin.V.shape[0]; fine = lod == 0
    saddle, bridle, halter = Mesh(), Mesh(), Mesh()
    def on_skin(m, VT, mat, s=0, uv=None):
        V, T = VT; b = skin.bind(V); m.add(np.stack([skin.follow(b, p) for p in range(nph)]), T, mat, s=s, uv=uv)
    def on_back(m, VT, mat, sw=0):
        V, T = VT; out = []
        for p in range(nph):
            R, t = rigid(p); out.append(V @ R.T + t)
        m.add(np.stack(out), T, mat, sw=sw)
    sz = seat0[2]; D = np.radians
    nu, nv = (15, 27) if fine else (6, 11)
    def pad(z0, z1, phi, off):
        def f(u, v):
            z = z0 + (z1 - z0) * u; p = (2 * v - 1) * phi
            return body.torso(z, p, off)
        return f
    # felt blanket, with a lighter stitched edge given by uv
    V, T = slab(pad(sz - 0.30, sz + 0.24, D(74), 0.008), nu, nv, lambda u, v: 0.014)
    uv = np.array([(2 * (i / (nu - 1)) - 1, 2 * (j / (nv - 1)) - 1) for i in range(nu) for j in range(nv)]); on_skin(saddle, (V, T), FELT, uv=np.concatenate([uv, uv]))
    # skirts and flaps of the saddle, lying on the flanks
    for sg in (-1, 1):
        def flap(u, v, sg=sg):
            zc = sz + 0.01; hw = 0.15 * (1 - 0.35 * v ** 2); z = zc + (2 * u - 1) * hw + 0.02 * v
            return body.torso(z, sg * D(26 + 50 * v), 0.027)
        k = 9 if fine else 4; uv = np.array([(2 * i / (k - 1) - 1, 2 * j / (k - 1) - 1) for i in range(k) for j in range(k)]); on_skin(saddle, slab(flap, k, k, lambda u, v: 0.016), LEATHER, uv=np.concatenate([uv, uv]))
    # girth, all the way round
    ph_ = np.linspace(D(52), D(308), 40 if fine else 16); pts = [body.torso(sz + 0.085, p, 0.015) for p in ph_]
    on_skin(saddle, band([a for a, _ in pts], [b for _, b in pts], 0.062, 0.012), DARK)
    # the tree: a rigid seat with pommel and cantle standing over the blanket
    top = lambda z, p: body.torso(z, p, 0.034)
    def seat(u, v):
        z = sz - 0.215 + 0.39 * u; p = (2 * v - 1) * D(40) * (0.72 + 0.28 * np.sin(np.pi * u) ** 0.5)
        q, n = top(z, p); return q, unit(n * 0.5 + Y * 0.5)
    def seat_th(u, v):
        c = np.cos((2 * v - 1) * np.pi / 2); c = max(c, 0)
        return 0.012 + 0.038 * c + 0.085 * smooth(0.30, 0.0, u) * c ** 0.7 + 0.075 * smooth(0.74, 0.97, u) * c ** 1.6
    on_back(saddle, slab(seat, 19 if fine else 7, 15 if fine else 7, seat_th), LEATHER)
    # brass-headed rims of pommel and cantle
    for u, rad in ((0.015, 0.013), (0.975, 0.012)):
        P = []
        for v in np.linspace(0.06, 0.94, 17 if fine else 7):
            q, n = seat(u, v); P.append(q + n * (seat_th(u, v) + 0.002))
        on_back(saddle, tube(np.array(P), rad, 7 if fine else 4), DARK)
    # rolled greatcoat behind the cantle
    zr = sz - 0.305; ang = np.linspace(D(-66), D(66), 21 if fine else 9); P = []
    for a in ang:
        q, n = body.torso(zr, a, 0.085); P.append(q)
    P = np.array(P); e = np.linspace(-1, 1, len(P)); r = 0.066 * (1 - 0.35 * np.abs(e) ** 6) * (1 + 0.04 * np.sin(e * 17))
    on_back(saddle, tube(P, r, 12 if fine else 6), ROLL)
    for k in (4, len(P) - 5) if fine else (2, len(P) - 3):
        d = unit(P[k + 1] - P[k - 1]); on_back(saddle, torus(P[k], d, r[k] + 0.001, 0.010, 14 if fine else 7, 5 if fine else 3), DARK)
    # stirrups: strap from the bar over the flank, iron well clear of the coat
    seat_top = seat0
    for sg in (-1, 1):
        iron = seat_top + np.array([sg * 0.42, -0.53, 0.12]); bar = seat_top + np.array([sg * 0.14, -0.10, 0.06])
        mid, mn = body.torso(sz + 0.09, sg * D(78), 0.045); top_i = iron + Y * 0.125
        mid = np.array([sg * max(abs(mid[0]), 0.30), mid[1], mid[2]])
        path = spline([bar, mid, top_i], 12 if fine else 5); side, up = frames_along(path, X * sg)
        V, F = sweep(path, side, up, 0.034, 0.0045); sw = np.repeat(np.linspace(0, 1, len(path)), 4)
        on_back(saddle, (V, F), DARK, sw=sw)
        # the iron: arch over a flat tread
        arch = np.array([iron + np.array([0, 0.012 + 0.105 * np.sin(a) ** 0.7, 0.066 * np.cos(a)]) for a in np.linspace(0, np.pi, 13 if fine else 6)])
        arch[:, 2] = iron[2] + 0.068 * np.sign(np.cos(np.linspace(0, np.pi, len(arch)))) * np.abs(np.cos(np.linspace(0, np.pi, len(arch)))) ** 0.7
        on_back(saddle, tube(arch, 0.0095, 7 if fine else 4), IRON, sw=1)
        V, F = sweep(np.array([iron + Z * 0.072, iron - Z * 0.072]), np.tile(X, (2, 1)), np.tile(Y, (2, 1)), 0.05, 0.011); on_back(saddle, (V, F), IRON, sw=1)
    # ---- the head: bridle and halter from strap paths in (a, phi)
    def path(keys, off, n):
        K = np.array(keys, float); u = np.linspace(0, 1, n); d = np.concatenate([[0], np.cumsum(np.hypot(np.diff(K[:, 0]) * 3, np.diff(K[:, 1]) / 120))]); d /= d[-1]
        a, p = np.interp(u, d, K[:, 0]), np.interp(u, d, K[:, 1])
        pts = [body.head(x, D(y), off) for x, y in zip(a, p)]
        return [q for q, _ in pts], [m for _, m in pts]
    def straps(m, wid, matl, n):
        out = []
        out.append(path([(0.14, -125), (0.11, -60), (0.09, 0), (0.11, 60), (0.14, 125)], 0.006, n))           # crownpiece behind the forelock
        for sg in (-1, 1): out.append(path([(0.13, sg * 86), (0.40, sg * 90), (0.66, sg * 92), (0.80, sg * 98)], 0.006, n))  # cheekpieces
        out.append(path([(0.14, 122), (0.24, 150), (0.27, 180), (0.24, 210), (0.14, 238)], 0.006, n))         # throatlatch under the jaw
        for P, N in out: on_skin(m, band(P, N, wid), matl, s=1)
    n = 22 if fine else 8
    straps(bridle, 0.024, DARK, n)
    for keys, wid in (([(0.66, p) for p in range(-180, 180, 15 if fine else 45)], 0.030), ([(0.25 - 0.05 * np.cos(np.radians(p)), p) for p in range(-92, 93, 8 if fine else 30)], 0.022)):
        closed = keys[0][1] == -180; P = [body.head(a, D(p), 0.008) for a, p in keys]
        on_skin(bridle, band([q for q, _ in P], [m for _, m in P], wid, closed=closed), DARK, s=1)
        if closed: on_skin(halter, band([q for q, _ in P], [m for _, m in P], wid * 1.25, closed=True), LEATHER, s=1)
    straps(halter, 0.031, LEATHER, n)
    bits = []
    for sg in (-1, 1):
        q, nrm = body.head(0.83, D(sg * 100), 0.016); bits.append(q)
        on_skin(bridle, torus(q, nrm, 0.028, 0.006, 14 if fine else 7, 6 if fine else 3), BRASS, s=1)
        if fine:
            for a, p in ((0.16, 88), (0.66, 92)):
                q, nrm = body.head(a, D(sg * p), 0.016); d = unit(np.cross(nrm, body.h['a']))
                on_skin(bridle, sweep(np.array([q - body.h['a'] * 0.016, q + body.h['a'] * 0.016]), np.tile(d, (2, 1)), np.tile(nrm, (2, 1)), 0.032, 0.006), BRASS, s=1)
        q, nrm = body.head(0.68, D(sg * 115), 0.012); on_skin(halter, torus(q, nrm, 0.022, 0.0055, 10, 5 if fine else 3), IRON, s=1)
    q, _ = body.head(0.68, D(180), 0.02)
    return saddle, bridle, halter, bits, q
