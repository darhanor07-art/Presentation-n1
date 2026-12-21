#!/usr/bin/env python
"""
build_palm.py - procedural, very realistic date palm (Phoenix dactylifera) for the
"Uch ai Gold marathon" web app.  Blender 5.3 (bpy) -> marathon/assets/{palm.glb,palm.json,poster.jpg,goal.jpg}

Usage (venv with bpy==5.3.1):
    <venv>/bin/python marathon/blender/build_palm.py              # build + export glb/json (+ verify)
    <venv>/bin/python marathon/blender/build_palm.py --preview    # also quick review renders (preview_*.png)
    <venv>/bin/python marathon/blender/build_palm.py --posters    # also final Cycles posters

Coordinates: Blender is Z-up, three.js is Y-up.  three (X, Y, Z) = Blender (x, z, -y).
Everything written to palm.json is in three.js space.  All paths are relative to this file.
Geometry is numpy -> mesh data (no operators in loops); random seeds are fixed (deterministic).
"""
import os, sys, json, math, time, struct, argparse
import numpy as np
import bpy
from mathutils import Matrix, Vector, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.normpath(os.path.join(HERE, '..', 'assets'))
T0 = time.time()
Zv = np.array([0.0, 0.0, 1.0])


def log(*a):
    print('[%6.1fs]' % (time.time() - T0), *a, flush=True)


# ----------------------------------------------------------------------------- conversions
C_MAT = Matrix.Rotation(-math.pi / 2, 4, 'X')
C_INV = C_MAT.inverted()


def to_three_matrix(M):
    """Blender (Z-up) 4x4 -> three.js (Y-up) 4x4:  C @ M @ C^-1."""
    return C_MAT @ M @ C_INV


def to_three_vec(v):
    return (float(v[0]), float(v[2]), -float(v[1]))


def r4(x):
    return round(float(x), 4)


def pack_tf(M, extra=()):
    """[x,y,z,qx,qy,qz,qw,s(,extra)] in three space from a Blender matrix."""
    loc, q, s = to_three_matrix(M).decompose()
    return [r4(loc.x), r4(loc.y), r4(loc.z), r4(q.x), r4(q.y), r4(q.z), r4(q.w), r4((s.x + s.y + s.z) / 3)] + [r4(e) for e in extra]


def mat4(pos, R=None, s=1.0):
    M = Matrix.Translation(Vector([float(x) for x in pos]))
    if R is not None:
        M = M @ Matrix([[float(R[i][j]) for j in range(3)] for i in range(3)]).to_4x4()
    if s != 1.0:
        M = M @ Matrix.Scale(float(s), 4)
    return M


# ----------------------------------------------------------------------------- numpy helpers
def norm(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def srgb2lin(c):
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def hexc(h):
    return srgb2lin(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0)


def mix(a, b, t):
    return a + (b - a) * t


def rot_axis(axis, ang):
    a = norm(np.asarray(axis, float))
    x, y, z = a
    c, s = math.cos(ang), math.sin(ang)
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s],
                     [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s],
                     [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])


def rot_from_to(a, b):
    a, b = norm(a), norm(b)
    v = np.cross(a, b)
    c = float(np.dot(a, b))
    if c < -0.9999:
        ax = norm(np.cross(a, [1, 0, 0]) if abs(a[0]) < 0.9 else np.cross(a, [0, 1, 0]))
        return rot_axis(ax, math.pi)
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def three2blender(a):
    """three (x,y,z) -> blender (x,-z,y)."""
    a = np.asarray(a, float)
    return np.stack([a[..., 0], -a[..., 2], a[..., 1]], -1)


def blender2three(a):
    a = np.asarray(a, float)
    return np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)


def interp3(sv, s, A):
    return np.stack([np.interp(sv, s, A[:, k]) for k in range(3)], -1)


# ----------------------------------------------------------------------------- mesh buffer
class MB:
    """Accumulates verts / tri faces / per-vertex attributes."""

    def __init__(self, keys=('Col',)):
        self.keys = keys
        self.V, self.F, self.A, self.n = [], [], {k: [] for k in keys}, 0

    def add(self, v, f, **attrs):
        v = np.asarray(v, float).reshape(-1, 3)
        f = np.asarray(f, np.int64).reshape(-1, 3) + self.n
        self.V.append(v)
        self.F.append(f)
        for k in self.keys:
            a = attrs.get(k)
            if k == 'Col':
                a = np.array([0.5, 0.5, 0.5, 1.0]) if a is None else np.asarray(a, float)
                if a.shape[-1] == 3:
                    a = np.concatenate([a, np.ones(a.shape[:-1] + (1,))], -1)
                a = np.broadcast_to(a.reshape(-1, 4) if a.ndim > 1 else a, (len(v), 4))
            else:
                a = np.broadcast_to(np.asarray(0.0 if a is None else a, float).reshape(-1), (len(v),))
            self.A[k].append(np.array(a))
        self.n += len(v)
        return self.n - len(v)

    def build(self):
        V = np.concatenate(self.V) if self.V else np.zeros((0, 3))
        F = np.concatenate(self.F) if self.F else np.zeros((0, 3), np.int64)
        A = {k: (np.concatenate(self.A[k]) if self.A[k] else np.zeros(0)) for k in self.keys}
        return V, F, A


def ring_faces(nr, n):
    i = np.arange(nr - 1)[:, None]
    j = np.arange(n)[None, :]
    a = i * n + j
    b = i * n + (j + 1) % n
    c = (i + 1) * n + j
    d = (i + 1) * n + (j + 1) % n
    return np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([b, d, c], -1).reshape(-1, 3)])


def tube_frames(P, hint=None):
    T = np.gradient(P, axis=0)
    T = norm(T + 1e-12 * np.array([0, 0, 1.0]))
    h = np.array([0.0, 0.0, 1.0]) if hint is None else np.asarray(hint, float)
    n0 = h - T[0] * np.dot(h, T[0])
    if np.linalg.norm(n0) < 1e-6:
        n0 = np.array([1.0, 0, 0]) - T[0] * T[0][0]
    N = np.zeros_like(P)
    N[0] = norm(n0)
    for i in range(1, len(P)):
        n = N[i - 1] - T[i] * np.dot(N[i - 1], T[i])
        N[i] = norm(n) if np.linalg.norm(n) > 1e-9 else N[i - 1]
    B = np.cross(T, N)
    return T, N, B


def tube(P, r1, r2=None, n=8, hint=None, phase=0.0):
    """Generalised tube along polyline P; returns verts, faces, axis point per vertex."""
    P = np.asarray(P, float)
    r1 = np.broadcast_to(np.asarray(r1, float), (len(P),))
    r2 = r1 if r2 is None else np.broadcast_to(np.asarray(r2, float), (len(P),))
    T, N, B = tube_frames(P, hint)
    ang = np.linspace(0, 2 * np.pi, n, endpoint=False) + phase
    ring = (P[:, None, :] + r1[:, None, None] * np.cos(ang)[None, :, None] * N[:, None, :]
            + r2[:, None, None] * np.sin(ang)[None, :, None] * B[:, None, :])
    axis = np.repeat(P[:, None, :], n, 1)
    return ring.reshape(-1, 3), ring_faces(len(P), n), axis.reshape(-1, 3)


def bezier(p0, p1, p2, p3, n):
    t = np.linspace(0, 1, n)[:, None]
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


def jitter_col(rng, base, n, vj=0.12, hj=0.05):
    v = 1 + vj * rng.standard_normal(n)
    h = hj * rng.standard_normal(n)
    c = np.tile(base, (n, 1)) * v[:, None]
    c[:, 0] *= 1 + h
    c[:, 2] *= 1 - 1.6 * h
    return np.clip(c, 0, 1)


# ----------------------------------------------------------------------------- frond generator
def _leaf_faces(ns):
    f = []
    for ia in range(ns - 1):
        for c in range(2):
            A_, B_, C_, D_ = ia * 3 + c, (ia + 1) * 3 + c, (ia + 1) * 3 + c + 1, ia * 3 + c + 1
            f += [(A_, B_, C_), (A_, C_, D_)]
    return np.array(f)


LEAF_FACES_BY = {3: _leaf_faces(3), 4: _leaf_faces(4), 5: _leaf_faces(5)}
WPROFS = {5: np.array([0.50, 1.0, 0.92, 0.52, 0.05]),  # lanceolate width profile along the stations
          4: np.array([0.56, 1.0, 0.66, 0.05]),
          3: np.array([0.55, 1.0, 0.05])}


def leaflet_verts(base, d, n, L, hw, fold, twist, droop, curl, ns=5):
    """(N,ns,3,3) verts. base,d,n (N,3); others (N,). edge/mid/edge across, ns stations along."""
    N = len(base)
    out = np.zeros((N, ns, 3, 3))
    c0 = np.cross(n, d)
    for ia in range(ns):
        a = ia / (ns - 1.0)
        t = twist * a
        ct, st = np.cos(t)[:, None], np.sin(t)[:, None]
        cc = c0 * ct + n * st
        nn = n * ct - c0 * st
        mid = base + d * (L * a)[:, None] - Zv * ((droop * a ** 2 + curl * a ** 4) * L)[:, None]
        e = (hw * WPROFS[ns][ia])[:, None]
        cf, sf = np.cos(fold)[:, None], np.sin(fold)[:, None]
        out[:, ia, 0] = mid - cc * e * cf + nn * e * sf
        out[:, ia, 1] = mid
        out[:, ia, 2] = mid + cc * e * cf + nn * e * sf
    return out


def make_frond(rng, p):
    """Return dict(V, Vc, F, along, col). p: L theta bend az base nside kind yellow with_closed pw drift droopk."""
    L, th, bend, az, base = p['L'], p['theta'], p['bend'], p['az'], np.asarray(p['base'], float)
    kind = p.get('kind', 'mature')
    closed = p.get('closed', False)
    nG = 96
    sg = np.linspace(0, 1, nG)
    alpha = np.minimum(th + bend * sg ** p.get('pw', 1.5), math.radians(173))
    azs = az + p.get('drift', 0.12) * sg
    h = np.stack([np.cos(azs), np.sin(azs), np.zeros(nG)], 1)
    t = np.sin(alpha)[:, None] * h + np.cos(alpha)[:, None] * Zv
    seg = (t[:-1] + t[1:]) * 0.5 * (L / (nG - 1))
    Pg = np.vstack([[0, 0, 0], np.cumsum(seg, 0)]) + base
    sdg = np.stack([-np.sin(azs), np.cos(azs), np.zeros(nG)], 1)
    ug = norm(np.cross(t, sdg))
    roll = p.get('roll', 0.0)
    if roll:  # slow random twist of the leaflet plane around the rachis
        rl = (roll * sg ** 1.2)[:, None]
        sdg = norm(sdg * np.cos(rl) + ug * np.sin(rl))
        ug = norm(np.cross(t, sdg))
    wk = 1.0 if kind != 'mature' else max(0.8, L / 4.4)  # petiole thickness follows the frond size
    ns = p.get('lod', 5)

    def at(sv):
        return interp3(sv, sg, Pg), norm(interp3(sv, sg, t)), norm(interp3(sv, sg, sdg)), norm(interp3(sv, sg, ug))

    # ---- colours
    if kind == 'mature':
        leaf = hexc('#889a7c')
        rach = hexc('#aab27f')   # pale straw-green petiole
        spine_c = hexc('#bdb98f')
    elif kind == 'new':
        leaf = hexc('#8fae4f')
        rach = hexc('#b4c667')
        spine_c = hexc('#c3cf86')
    else:
        leaf = hexc('#b39a6a')
        rach = hexc('#a08658')
        spine_c = hexc('#8a6c42')
    brown = hexc('#7a5a3a') if kind == 'dry' else hexc('#6e5a35')

    verts, faces, along, cols = [], [], [], []
    vclosed = []
    off = 0

    def push(V, Vc, F, al, col):
        nonlocal off
        verts.append(V)
        vclosed.append(Vc)
        faces.append(F + off)
        along.append(np.broadcast_to(np.asarray(al, float), (len(V),)))
        cols.append(col)
        off += len(V)

    # ---- rachis (4-vertex diamond section, width 6cm -> 1cm)
    sr = np.linspace(0, 1, 30)
    w = (0.010 + 0.050 * (1 - sr) ** 1.3) * (0.8 if kind == 'new' else 1.0) * (0.85 if kind == 'dry' else 1.0) * wk
    Pr, Tr, Sr, Ur = at(sr)
    rv = np.stack([Pr + Ur * (0.40 * w)[:, None], Pr - Sr * (0.5 * w)[:, None],
                   Pr - Ur * (0.28 * w)[:, None], Pr + Sr * (0.5 * w)[:, None]], 1).reshape(-1, 3)
    rf = ring_faces(len(sr), 4)
    rc = np.repeat(np.tile(rach, (len(sr), 1)) * (1.1 - 0.25 * sr)[:, None], 4, 0)
    push(rv, rv, rf, np.repeat(sr, 4), rc)

    # ---- spines (pairs of stiff cones along first ~26 %)
    K = 16
    ss = np.linspace(0.012, 0.27, K)
    Ps, Ts, Ss, Us = at(ss)
    lsp = (0.05 + 0.095 * np.sin(np.pi * np.clip(ss / 0.27, 0, 1) ** 0.9)) * (L / 4.0) * (0.7 if kind == 'new' else 1.0)
    ws = (0.010 + 0.050 * (1 - ss) ** 1.3) * wk
    sv, svc, sf, sal, sc = [], [], [], [], []
    k0 = 0
    for sgn in (1, -1):
        for i in range(K):
            dr = norm(np.cos(0.45) * sgn * Ss[i] + 0.38 * Us[i] * rng.uniform(0.5, 1.2) + 0.45 * Ts[i])
            drc = norm(Ts[i] + 0.06 * sgn * Ss[i])
            pos = Ps[i] + sgn * Ss[i] * 0.4 * ws[i]
            ln = lsp[i] * rng.uniform(0.75, 1.2)
            for (dd, store) in ((dr, sv), (drc, svc)):
                e1 = norm(np.cross(dd, Ts[i]))
                e2 = np.cross(dd, e1)
                rb = 0.0045 * (0.8 if kind == 'new' else 1.0)
                b = [pos + rb * (np.cos(a) * e1 + np.sin(a) * e2) for a in (0, 2.094, 4.189)]
                store.append(np.array([pos + dd * ln] + b))
            sf.append(np.array([[0, 1, 2], [0, 2, 3], [0, 3, 1]]) + 4 * k0)
            k0 += 1
    sv = np.concatenate(sv)
    svc = np.concatenate(svc)
    sf = np.concatenate(sf)
    scol = np.tile(spine_c, (len(sv), 1)) * rng.uniform(0.85, 1.1)
    push(sv, svc, sf, np.repeat(np.tile(ss, 2), 4), scol)

    # ---- leaflets
    nside = p['nside']
    lo, hi = 0.22, 0.985
    recs = []  # per leaflet: s, sgn, elev, off
    for sgn in (1, -1):
        s_cur = lo + rng.uniform(0, 0.004)
        node = 0
        step = (hi - lo) / (nside / 2.45)
        while s_cur < hi:
            g = 3 if rng.random() < 0.55 else 2
            pat = [46, 0, -40] if g == 3 else [46, -38]
            if (node + (0 if sgn > 0 else 1)) % 2:
                pat = pat[::-1]
            if g == 3 and rng.random() < 0.5:
                pat = [pat[1], pat[0], pat[2]]
            for m in range(g):
                recs.append((s_cur, sgn, math.radians(pat[m] + rng.uniform(-6, 6)), m * 0.006 * (L / 4)))
            s_cur += step * rng.uniform(0.85, 1.15)
            node += 1
    recs = np.array(recs)
    sl, sgn, elev, offs = recs[:, 0], recs[:, 1], recs[:, 2], recs[:, 3]
    if kind == 'dry':
        keep = rng.random(len(sl)) > 0.10
        sl, sgn, elev, offs = sl[keep], sgn[keep], elev[keep], offs[keep]
    N = len(sl)
    Pl, Tl, Sl, Ul = at(sl)
    wl = (0.010 + 0.050 * (1 - sl) ** 1.3) * wk
    pb = Pl + sgn[:, None] * Sl * (0.35 * wl)[:, None] + Tl * offs[:, None]
    sn = np.clip((sl - lo) / (hi - lo), 0, 1)
    prof = 0.40 + 0.60 * np.sin(np.pi * sn ** 0.78) ** 0.7
    lmax = p.get('leaf', 0.38 * (L / 4.0) ** 0.75)
    Lf = lmax * prof * rng.uniform(0.9, 1.1, N)
    hw = (0.026 if kind == 'mature' else 0.0215) * (L / 4.0) ** 0.5 * rng.uniform(0.9, 1.15, N) * (0.8 if kind == 'new' else 1.0)
    fold = np.radians(rng.uniform(27, 38, N))
    phi = np.radians(rng.uniform(28, 44, N))
    twist = rng.choice([-1, 1], N) * (0.08 + 0.35 * sn) * rng.uniform(0.5, 1.2, N)
    droop = (0.07 + 0.22 * sn) * p.get('droopk', 1.0) * (0.6 if kind == 'mature' else 1.0)
    curl = rng.uniform(0.03, 0.10, N)
    if kind == 'dry':
        phi = np.radians(rng.uniform(8, 22, N))
        elev = np.radians(rng.uniform(-70, -25, N))
        droop = rng.uniform(0.25, 0.6, N)
        Lf = Lf * rng.uniform(0.55, 1.0, N)
        broken = rng.random(N) < 0.18
        Lf = np.where(broken, Lf * rng.uniform(0.2, 0.5, N), Lf)
        twist = twist * 2.5
        curl = rng.uniform(0.1, 0.3, N)
    # open orientation
    d0 = np.cos(phi)[:, None] * Tl + np.sin(phi)[:, None] * sgn[:, None] * Sl
    d_open = norm(np.cos(elev)[:, None] * d0 + np.sin(elev)[:, None] * Ul)
    n_open = norm(-np.sin(elev)[:, None] * d0 + np.cos(elev)[:, None] * Ul)
    Vo = leaflet_verts(pb, d_open, n_open, Lf, hw, fold, twist, droop, curl, ns)
    # closed (spear): every leaflet along the rachis, tightly V-folded
    d_c = norm(Tl + 0.07 * sgn[:, None] * Sl + 0.02 * (elev / 0.6)[:, None] * Ul)
    n_c = norm(Ul - np.sum(Ul * d_c, -1, keepdims=True) * d_c)
    Vc = leaflet_verts(pb, d_c, n_c, Lf * 0.93, hw, np.full(N, math.radians(76)), twist * 0, droop * 0, curl * 0, ns)
    # colours
    if kind == 'mature':  # glaucous grey-green, slight blue-grey tint, no yellowing
        tm = rng.random(N)[:, None]
        c0 = mix(hexc('#7f8f72'), hexc('#95a487'), tm)
        c0 = mix(c0, hexc('#7d939c'), rng.uniform(0.0, 0.2, N)[:, None])
        c0 = np.clip(c0 * (1 + 0.07 * rng.standard_normal((N, 1))) * p.get('shade', 1.0), 0, 1)
    else:
        c0 = jitter_col(rng, leaf, N, 0.13, 0.06)
    if kind == 'dry':
        c0 = np.array([mix(hexc('#b8a06e'), hexc('#7a5a3a'), t) for t in rng.uniform(0, 0.85, N)]) * rng.uniform(0.85, 1.1, (N, 1))
    flag = (rng.random(N) < 0.35).astype(float) * rng.uniform(0.4, 1.0, N)
    if kind == 'mature':
        flag = flag * 0.0
    fac = np.array([[0.92, 1.18, 0.92]] * ns if kind == 'mature' else [[0.93, 1.22, 0.93]] * ns)
    fac[0] *= 0.96
    tipmix = {5: np.array([0, 0, 0.0, 0.18, 0.55]), 4: np.array([0, 0, 0.3, 0.6]), 3: np.array([0, 0.1, 0.6])}[ns]
    col = c0[:, None, None, :] * fac[None, :, :, None]
    col = mix(col, brown, (flag[:, None] * tipmix[None, :])[:, :, None, None])
    col = np.clip(col, 0, 1)
    colf = np.concatenate([col.reshape(N, 3 * ns, 3), np.ones((N, 3 * ns, 1))], -1).reshape(-1, 4)
    F = (LEAF_FACES_BY[ns][None] + (np.arange(N) * 3 * ns)[:, None, None]).reshape(-1, 3)
    leaf_off = off
    verts.append(Vo.reshape(-1, 3))
    vclosed.append(Vc.reshape(-1, 3))
    faces.append(F + off)
    along.append(np.repeat(sl, 3 * ns))
    cols.append(colf)
    V = np.concatenate(verts)
    Vcl = np.concatenate(vclosed)
    return dict(V=V, Vc=Vcl, F=np.concatenate(faces), along=np.concatenate(along),
                col=np.concatenate([c if c.shape[-1] == 4 else np.concatenate([c, np.ones((len(c), 1))], -1) for c in cols]),
                P=Pg, t=t, nleaf=N, leaf_off=leaf_off, ns=ns, lfc=Vo.reshape(N, -1, 3).mean(1))


def crown_base(az, z, r=0.2):
    return np.array([r * math.cos(az), r * math.sin(az), z])


# ----------------------------------------------------------------------------- trunk
TRUNK_H = 9.0


def trunk_center(z):
    z = np.asarray(z, float)
    return np.stack([0.12 * np.sin(np.pi * z / TRUNK_H) + 0.03 * np.sin(3 * np.pi * z / TRUNK_H),
                     0.06 * np.sin(2 * np.pi * z / TRUNK_H)], -1)


def trunk_radius(z):
    z = np.asarray(z, float)
    # mid O ~0.59 m, 0.50 m under the crown, flaring to ~1.1 m at the ground (root zone, lowest ~0.8 m)
    r = 0.322 - 0.072 * np.clip(z / TRUNK_H, 0, 1) ** 1.5
    flare = 0.20 * np.exp(-z / 0.26) + 0.03 * np.exp(-z / 0.9)
    return r + flare


def texture_arrays(rng, W=1024, H=512):
    """Periodic procedural trunk textures (numpy): base colour, roughness, tangent-space normal.
    Leaf-scar diamond lattice + vertical fibres + noise; tile = 1.15 m of trunk height."""
    def pnoise(su, sv, amp=1.0):
        su, sv = su * W / 2048.0, sv * W / 2048.0
        n = rng.standard_normal((H, W))
        Fq = np.fft.rfft2(n)
        fy = np.fft.fftfreq(H)[:, None]
        fx = np.fft.rfftfreq(W)[None, :]
        g = np.exp(-2 * np.pi ** 2 * ((fx * su) ** 2 + (fy * sv) ** 2))
        o = np.fft.irfft2(Fq * g, s=(H, W))
        return amp * (o - o.mean()) / (o.std() + 1e-9)

    Nc, Nr = 12, 10
    yy, xx = np.mgrid[0:H, 0:W]
    wx = pnoise(160, 160, 0.22)  # low-frequency domain warp (periodic) -> irregular scars
    wy = pnoise(160, 160, 0.22)
    x = xx / W * Nc + wx * 0.8
    y = yy / H * Nr + wy * 0.8
    m = x - 0.5 * y
    n_ = y
    best = np.full(m.shape, 1e9)
    ci = np.zeros(m.shape)
    cj = np.zeros(m.shape)
    for da in (-1, 0, 1):
        for db in (-1, 0, 1):
            cm = np.round(m) + da
            cn = np.round(n_) + db
            dd = np.abs((m - cm) + 0.5 * (n_ - cn)) / 0.5 + np.abs(n_ - cn)
            sel = dd < best
            best = np.where(sel, dd, best)
            ci = np.where(sel, cm, ci)
            cj = np.where(sel, cn, cj)
    d = best
    cx2 = (2 * ci + cj).astype(int)
    tab = rng.random((2 * Nc, Nr))
    tab2 = rng.random((2 * Nc, Nr))
    rnd = tab[cx2 % (2 * Nc), cj.astype(int) % Nr]
    rnd2 = tab2[cx2 % (2 * Nc), cj.astype(int) % Nr]
    mask = 1 - smoothstep(0.6, 1.0, d)
    scar = 1 - smoothstep(0.45, 1.0, d + 0.18 * pnoise(5, 5))
    fib = pnoise(2.0, 36.0)
    fib2 = pnoise(1.0, 12.0)
    fine = pnoise(1.2, 1.2)
    large = pnoise(60, 60)
    Hh = 0.75 * scar * (0.6 + 0.8 * rnd) + 0.34 * fib * (0.5 + 0.8 * (1 - mask)) + 0.16 * fib2 + 0.12 * fine + 0.06 * large
    # normal
    k = 26.0
    dHx = (np.roll(Hh, -1, 1) - np.roll(Hh, 1, 1)) * 0.5
    dHy = (np.roll(Hh, -1, 0) - np.roll(Hh, 1, 0)) * 0.5
    nrm = np.stack([-dHx * k, -dHy * k, np.ones_like(Hh)], -1)
    nrm = nrm / np.linalg.norm(nrm, axis=-1, keepdims=True)
    normal = 0.5 + 0.5 * nrm
    # colour (sRGB encoded directly)
    base = np.array([0x6b, 0x5a, 0x48]) / 255.0
    dark = np.array([0x3a, 0x2f, 0x24]) / 255.0
    light = np.array([0x9a, 0x86, 0x68]) / 255.0
    t_l = np.clip(0.48 + 0.22 * fib + 0.22 * (scar - 0.4) + 0.10 * fine + 0.18 * (rnd - 0.5) * mask, 0, 1)[..., None]
    col = np.where(t_l < 0.5, mix(dark, base, t_l * 2), mix(base, light, (t_l - 0.5) * 2))
    groove = smoothstep(0.70, 1.0, d)[..., None]
    col = col * (1 - 0.6 * groove)
    col = col * (1 + mask[..., None] * (rnd2[..., None] - 0.5) * 0.45)
    col = col * (1 + 0.06 * large[..., None])
    rough = np.clip(0.9 - 0.12 * np.clip(fib, -1, 1) - 0.08 * scar, 0.55, 1.0)
    return np.clip(col, 0, 1), rough, normal, Hh


TRUNK_SEG = 64
TRUNK_DZ = 0.055
TRUNK_SURF = {}


def sample_periodic(Hh, u, v):
    """Bilinear sample of a periodic (H,W) height field at texture coords u,v in [0,1) tiles."""
    H, W = Hh.shape
    x = (np.asarray(u, float) % 1.0) * W
    y = (np.asarray(v, float) % 1.0) * H
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    x0, x1 = x0 % W, (x0 + 1) % W
    y0, y1 = y0 % H, (y0 + 1) % H
    return (Hh[y0, x0] * (1 - fx) * (1 - fy) + Hh[y0, x1] * fx * (1 - fy)
            + Hh[y1, x0] * (1 - fx) * fy + Hh[y1, x1] * fx * fy)


def build_trunk(rng, Hh):
    """Thick, rough trunk: 64 segments, a ring every 4 cm; displacement = leaf-scar relief sampled from the
    texture height field (so geometry and normal map agree) + annular leaf-base ridges + low-frequency lumps."""
    nr = int(round(TRUNK_H / TRUNK_DZ)) + 1
    nseg = TRUNK_SEG
    z = np.linspace(0, TRUNK_H, nr)
    ctr = trunk_center(z)
    rad = trunk_radius(z)
    ang = np.linspace(0, 2 * np.pi, nseg, endpoint=False)
    u = np.arange(nseg) / nseg
    vtex = z / 1.15
    Hs = sample_periodic(Hh, u[None, :] + 0 * vtex[:, None], vtex[:, None] + 0 * u[None, :])
    Hs = Hs - Hs.mean()
    Hs = Hs / (Hs.std() + 1e-9)
    # annular ridges: one per leaf-scar row (period 1.15/10 m), irregular and broken
    ph = rng.uniform(0, 2 * np.pi, nseg // 4)
    ridge_phase = np.repeat(ph, 4)[:nseg]
    ridge = np.cos(2 * np.pi * (z[:, None] / 0.115) + 1.5 * np.sin(ang[None, :] * 3 + ridge_phase[None, :]))
    ridge = ridge * (0.5 + 0.5 * np.sin(ang[None, :] * 5 + 6.2 * z[:, None]))
    lump = rng.standard_normal((nr // 8 + 3, nseg // 4))
    lump = np.kron(lump, np.ones((8, 4)))[:nr, :nseg]
    k = np.ones(5) / 5
    lump = np.apply_along_axis(lambda a: np.convolve(np.pad(a, 3, mode='wrap'), k, 'same')[3:-3], 1, lump)
    lump = np.apply_along_axis(lambda a: np.convolve(np.pad(a, 3, mode='edge'), k, 'same')[3:-3], 0, lump)
    fine = 0.004 * rng.standard_normal((nr, nseg))
    # roughness fades slightly toward the very top; the flare zone gets buttress lobes instead of scars
    zf = np.exp(-z / 0.7)[:, None]
    disp = 0.016 * Hs + 0.007 * ridge + 0.012 * lump + fine
    disp = disp * (1 - 0.35 * zf)
    buttress = 0.05 * np.exp(-z / 0.35)[:, None] * np.sin(ang[None, :] * 9 + 1.7 * np.sin(ang[None, :] * 4))
    R = rad[:, None] + disp + buttress
    V = np.zeros((nr, nseg, 3))
    V[..., 0] = ctr[:, None, 0] + R * np.cos(ang)[None]
    V[..., 1] = ctr[:, None, 1] + R * np.sin(ang)[None]
    V[..., 2] = z[:, None]
    TRUNK_SURF.update(z=z, R=R, ang=ang)
    F = ring_faces(nr, nseg)
    # per-loop cylindrical UV  (u around, v up; v tiles every 1.15 m)
    vert_j = (np.arange(nr * nseg) % nseg)
    vert_i = (np.arange(nr * nseg) // nseg)
    fj = vert_j[F]
    wrap = (fj.max(1) == nseg - 1) & (fj.min(1) == 0)
    uu = fj / nseg
    uu = np.where(wrap[:, None] & (fj == 0), 1.0, uu)
    vv = z[vert_i[F]] / 1.15
    uv = np.stack([uu, vv], -1).reshape(-1, 2)
    return V.reshape(-1, 3), F, uv


def trunk_surface_radius(z, phi):
    """Actual (displaced) trunk radius at height z, azimuth phi (bilinear on the mesh ring grid)."""
    zs, R, ang = TRUNK_SURF['z'], TRUNK_SURF['R'], TRUNK_SURF['ang']
    nseg = len(ang)
    fz = np.clip((z - zs[0]) / (zs[1] - zs[0]), 0, len(zs) - 1.001)
    i0 = int(fz)
    tz = fz - i0
    fa = (phi % (2 * np.pi)) / (2 * np.pi) * nseg
    j0 = int(fa) % nseg
    j1 = (j0 + 1) % nseg
    ta = fa - int(fa)
    r0 = R[i0, j0] * (1 - ta) + R[i0, j1] * ta
    r1 = R[i0 + 1, j0] * (1 - ta) + R[i0 + 1, j1] * ta
    return r0 * (1 - tz) + r1 * tz


# ----------------------------------------------------------------------------- armour (leaf-base boot), three-like local frame
def build_armor_base():
    """Boot stub, built in three-like local axes (X lateral, Y up, Z outward) then converted to Blender."""
    a = norm(np.array([0.0, 0.45, 0.89]))
    e1 = np.array([1.0, 0, 0])
    e2 = norm(np.cross(a, e1)) * -1  # up-and-back, perpendicular to a
    if e2[1] < 0:
        e2 = -e2
    kA = np.linspace(0, 2 * np.pi, 8, endpoint=False)

    def sq(phi, ex):  # super-ellipse (diamond-ish)
        c, s = np.cos(phi), np.sin(phi)
        return np.sign(c) * np.abs(c) ** (2 / ex), np.sign(s) * np.abs(s) ** (2 / ex)

    cx, cy = sq(kA, 1.5)
    rings = []
    spec = [(0.0, 1.0, 0.0), (0.05, 0.96, 0.0), (0.10, 0.84, 1.0)]
    for t, sc, slant in spec:
        pts = []
        for k in range(8):
            off = t + slant * 0.045 * (cy[k] + 0.35)
            pts.append(a * off + e1 * 0.125 * sc * cx[k] + e2 * 0.075 * sc * cy[k])
        rings.append(np.array(pts))
    cap = rings[2].copy()
    ctr = rings[2].mean(0) - a * 0.012
    V = np.concatenate([rings[0], rings[1], rings[2], cap, ctr[None]])
    F = ring_faces(3, 8)
    cf = np.array([[24 + k, 24 + (k + 1) % 8, 32] for k in range(8)])
    F = np.concatenate([F, cf])
    col = np.zeros((len(V), 4))
    col[:, 3] = 1
    col[:24] = np.append(hexc('#4a3a2a'), 1)
    col[:8] = np.append(hexc('#3a2d20'), 1)
    col[24:32] = np.append(hexc('#a68e68'), 1)
    col[32] = np.append(hexc('#7a6448'), 1)
    return three2blender(V), F, col


def armor_instances(rng, n=320):
    """Spiral phyllotaxis (137.5 deg) 0.3 -> 8.8 m, each facing radially outward. Returns list of 4x4 + order."""
    out = []
    for i in range(n):
        o = i / (n - 1)
        z = 0.3 + (8.8 - 0.3) * o
        phi = math.radians(137.508) * i
        c = trunk_center(z)
        r = float(trunk_surface_radius(z, phi)) - 0.024  # boot base slightly sunk into the displaced surface
        pos = np.array([c[0] + r * math.cos(phi), c[1] + r * math.sin(phi), z])
        psi = phi + math.pi / 2 + rng.uniform(-0.12, 0.12)
        R = rot_axis([0, 0, 1], psi) @ rot_axis([1, 0, 0], rng.uniform(-0.06, 0.06))
        s = rng.uniform(1.0, 1.22) * (1.18 - 0.14 * o)
        out.append((mat4(pos, R, s), o))
    return out


# ----------------------------------------------------------------------------- crown heart + fibre
def build_crown_heart(rng, frond_specs):
    mb = MB(('Col',))
    green = hexc('#8a8658')
    for sp in frond_specs:
        az, zt = sp['az'], sp['base'][2]
        A = np.asarray(sp['base'])
        al = sp['theta']
        t0 = np.array([math.sin(al) * math.cos(az), math.sin(al) * math.sin(az), math.cos(al)])
        c = trunk_center(zt - 0.5)
        low = np.array([c[0] + (float(trunk_radius(zt - 0.5)) - 0.01) * math.cos(az), c[1] + (float(trunk_radius(zt - 0.5)) - 0.01) * math.sin(az), zt - 0.5])
        pts = bezier(low, low + np.array([0, 0, 0.2]) + 0.05 * t0, A - 0.15 * t0, A + 0.32 * t0, 9)
        rr = np.linspace(0.062, 0.036, 9) * rng.uniform(0.9, 1.1) * (0.85 if len(frond_specs) > 50 else 1.0)
        sidev = np.array([-math.sin(az), math.cos(az), 0])
        V, F, _ = tube(pts, rr * 1.7, rr * 0.75, n=6, hint=sidev)
        mb.add(V, F, Col=jitter_col(rng, green, len(V), 0.1, 0.04))
    # dome cap
    nu, nv = 14, 8
    th = np.linspace(0, np.pi / 2, nv)
    ph = np.linspace(0, 2 * np.pi, nu, endpoint=False)
    V = np.stack([0.30 * np.sin(th)[:, None] * np.cos(ph)[None] * np.ones((nv, nu)),
                  0.30 * np.sin(th)[:, None] * np.sin(ph)[None] * np.ones((nv, nu)),
                  9.0 + 0.35 * np.cos(th)[:, None] * np.ones((nv, nu))], -1).reshape(-1, 3)
    # reverse ordering so that top is first ring (apex)
    V = V.reshape(nv, nu, 3)[::-1].reshape(-1, 3)
    mb.add(V, ring_faces(nv, nu), Col=jitter_col(rng, hexc('#4a3523'), len(V), 0.2, 0.05))
    # fibres: thin tapered triangles hanging between petioles
    nf = 950
    Vf, Ff, Cf = [], [], []
    for i in range(nf):
        zz = rng.uniform(8.3, 9.7)
        az = rng.uniform(0, 2 * np.pi)
        r = float(trunk_radius(zz)) + rng.uniform(-0.01, 0.11)
        c = trunk_center(zz)
        p0 = np.array([c[0] + r * math.cos(az), c[1] + r * math.sin(az), zz])
        out = np.array([math.cos(az), math.sin(az), 0])
        dr = norm(out * rng.uniform(0.2, 0.9) + Zv * rng.uniform(-1.0, 0.5))
        ln = rng.uniform(0.12, 0.34)
        side = norm(np.cross(dr, Zv) + 1e-6)
        bw = 0.006
        k = len(Vf)
        Vf += [p0 - side * bw, p0 + side * bw, p0 + dr * ln + Zv * -0.05 * ln]
        Ff.append([k, k + 1, k + 2])
        Cf += [jitter_col(rng, hexc('#4d3824'), 1, 0.25, 0.05)[0]] * 2 + [jitter_col(rng, hexc('#7a5e3a'), 1, 0.25, 0.05)[0]]
    mb.add(np.array(Vf), np.array(Ff), Col=np.array(Cf))
    return mb


# ----------------------------------------------------------------------------- inflorescence / bunches
def thin_strand(p0, d0, ln, sag, n=6, r=0.0016, sideb=None):
    """Curved thin strand (3-sided tube). Returns pts, verts, faces."""
    t = np.linspace(0, 1, n)[:, None]
    pts = p0 + d0 * ln * t - Zv * (sag * ln * t ** 2)
    rr = r * (1 - 0.55 * t[:, 0])
    V, F, _ = tube(pts, rr, rr, n=3)
    return pts, V, F


def spathe_halves(P_att, d, b, Ls, rng):
    """Boat-shaped woody spathe split in two halves (outer+inner shell). Returns (Q pivot, [VL,FL,CL],[VR,FR,CR], hinge axis)."""
    w = np.cross(d, b)
    A_max, B_max = 0.056, 0.040
    ns = 14
    s = np.linspace(0, 1, ns)
    prof = (0.55 + 0.45 * smoothstep(0, 0.35, s)) * (1 - s ** 2.2) ** 0.55
    bow = 0.035 * np.sin(np.pi * s) * Ls / 0.6
    ctr = P_att + d[None] * (Ls * s)[:, None] + b[None] * bow[:, None]
    Q = P_att - b * (B_max * prof[0])
    out_c = hexc('#6e6a3f')
    in_c = hexc('#d8c99c')
    res = []
    for half in ('L', 'R'):
        th = np.linspace(np.pi / 2, 3 * np.pi / 2, 9) if half == 'L' else np.linspace(-np.pi / 2, np.pi / 2, 9)
        th = th[::-1] if half == 'L' else th
        def shell(sc_a, sc_b, shrink):
            a = (A_max * prof - shrink) * sc_a
            bb = (B_max * prof - shrink * 0.8) * sc_b
            a = np.maximum(a, 0.0005)
            bb = np.maximum(bb, 0.0005)
            V = (ctr[:, None, :] + a[:, None, None] * np.cos(th)[None, :, None] * w[None, None, :]
                 + bb[:, None, None] * np.sin(th)[None, :, None] * b[None, None, :])
            return V.reshape(-1, 3)
        Vo = shell(1, 1, 0.0)
        Vi = shell(1, 1, 0.0045)
        Fo = ring_faces(ns, 9)  # rings along s? (ring_faces assumes ring-major with closed wrap) - build open strip below
        # open strip faces
        i = np.arange(ns - 1)[:, None]
        j = np.arange(8)[None, :]
        a_ = i * 9 + j
        b_ = i * 9 + j + 1
        c_ = (i + 1) * 9 + j
        d_ = (i + 1) * 9 + j + 1
        Fs = np.concatenate([np.stack([a_, b_, c_], -1).reshape(-1, 3), np.stack([b_, d_, c_], -1).reshape(-1, 3)])
        # orientation: outward = away from ctr; test one face
        def flip_if_inward(V, F, centers_rep):
            fc = V[F].mean(1)
            nrm = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
            return F if np.mean(np.sum(nrm * (fc - centers_rep[F[:, 0]]), 1)) > 0 else F[:, ::-1]
        cr = np.repeat(ctr, 9, 0)
        Fs = flip_if_inward(Vo, Fs, cr)
        Fi = Fs[:, ::-1]
        # rim edges (ventral th end and dorsal th start): connect outer/inner along columns 0 and 8
        rim = []
        for col in (0, 8):
            for ii in range(ns - 1):
                a1, b1 = ii * 9 + col, (ii + 1) * 9 + col
                rim += [[a1, b1, len(Vo) + a1], [b1, len(Vo) + b1, len(Vo) + a1]]
        V = np.concatenate([Vo, Vi])
        F = np.concatenate([Fs, Fi + len(Vo), np.array(rim)])
        C = np.concatenate([jitter_col(rng, out_c, len(Vo), 0.12, 0.03), jitter_col(rng, in_c, len(Vi), 0.05, 0.02)])
        res.append((V - Q, F, C))
    axis = norm(ctr[-1] - b * 0.0 - Q)
    return Q, res[0], res[1], axis, w


def build_flower_unit(rng, i, n_units=7, low_az=()):
    # outer ring, spread over the front arc (Blender -Y = three +Z), in the gaps between lower frond bases
    phi0 = -math.pi / 2 + (i - 3) * math.radians(40)
    best, bs = phi0, -1
    for dphi in np.linspace(-0.22, 0.22, 23):
        c = phi0 + dphi
        sc = min(abs((c - a + math.pi) % (2 * math.pi) - math.pi) for a in low_az) if len(low_az) else 1
        if sc > bs:
            best, bs = c, sc
    phi = best
    thv = math.radians(rng.uniform(55, 66))
    d = np.array([math.sin(thv) * math.cos(phi), math.sin(thv) * math.sin(phi), math.cos(thv)])
    b = np.array([-math.cos(thv) * math.cos(phi), -math.cos(thv) * math.sin(phi), math.sin(thv)])
    P_att = crown_base(phi, 9.34 + rng.uniform(0.0, 0.15), 0.25)
    Ls = rng.uniform(0.72, 0.88)
    Q, L_, R_, axis, w = spathe_halves(P_att, d, b, Ls, rng)
    # hinge axes: velocity of ventral edge must point away from the other half
    angle = math.radians(rng.uniform(48, 62))
    axL, axR = -axis, axis
    for ax, half, sgn in ((axL, L_, -1), (axR, R_, 1)):
        vel = np.cross(ax, 2 * 0.03 * b)
        assert np.dot(vel, w) * sgn > 0, 'hinge sign'
    # strands
    pivot = P_att
    mbS = MB(('Col',))
    stalk_len = 0.38
    sp = np.array([pivot + d * stalk_len * t + b * 0.015 * np.sin(np.pi * t) for t in np.linspace(0, 1, 6)])
    V, F, _ = tube(sp, np.linspace(0.013, 0.009, 6), n=6)
    cream = hexc('#efe3c0')
    mbS.add(V - pivot, F, Col=jitter_col(rng, hexc('#d9cc9a'), len(V), 0.05, 0.02))
    E = sp[-1]
    nst = int(rng.integers(40, 53))
    strands = []
    for k in range(nst):
        al = math.radians(rng.uniform(12, 52))
        be = rng.normal(0, 1.7)  # around +b (up), wide fan
        dd = norm(d * math.cos(al) + (math.cos(be) * b + math.sin(be) * w) * math.sin(al))
        ln = rng.uniform(0.45, 0.62)
        pts, V, F = thin_strand(E, dd, ln, rng.uniform(0.15, 0.4), n=4, r=0.0026)
        mbS.add(V - pivot, F, Col=jitter_col(rng, cream, len(V), 0.06, 0.02))
        strands.append((pts, dd, ln))
    # blossoms along strands
    bl = []
    nb = int(rng.integers(110, 170))
    for k in range(nb):
        pts, dd, ln = strands[int(rng.integers(0, nst))]
        t = rng.uniform(0.25, 1.0)
        idx = t * (len(pts) - 1)
        i0 = min(int(idx), len(pts) - 2)
        p = pts[i0] + (pts[i0 + 1] - pts[i0]) * (idx - i0)
        outn = norm(np.cross(dd, rng.standard_normal(3)))
        outn = norm(outn + 0.4 * Zv)
        R = rot_from_to([0, 0, 1], outn)
        R = R @ rot_axis([0, 0, 1], rng.uniform(0, 6.28))
        bl.append(mat4(p + outn * 0.004, R, rng.uniform(0.85, 1.2)))
    return dict(phi=phi, d=d, b=b, P_att=P_att, Q=Q, L=L_, R=R_, axL=axL, axR=axR, angle=angle, pivot=pivot,
                strands=mbS, blossoms=bl, Ls=Ls)


def build_bunch(rng, j, n_units=8, low_az=()):
    phi0 = 2 * np.pi * (j + 0.5) / n_units
    phi, bs = phi0, -1
    for dphi in np.linspace(-0.3, 0.3, 25):  # sit in a gap between the lower fronds (they would hide the bunch)
        c = phi0 + dphi
        sc = min(abs((c - a + math.pi) % (2 * math.pi) - math.pi) for a in low_az) - 0.35 * abs(dphi) if len(low_az) else 1
        if sc > bs:
            phi, bs = c, sc
    out = np.array([math.cos(phi), math.sin(phi), 0])
    P0 = crown_base(phi, 8.88 + rng.uniform(-0.06, 0.1), 0.25)
    ln = rng.uniform(1.3, 1.75)
    P1 = P0 + out * 0.38 * ln + Zv * 0.28
    P2 = P0 + out * 0.80 * ln + Zv * 0.14
    P3 = P0 + out * 1.05 * ln - Zv * 0.40 * ln
    sp = bezier(P0, P1, P2, P3, 16)
    wv = np.cross(Zv, out)
    t = np.linspace(0, 1, 16)
    V, F, _ = tube(sp, 0.032 - 0.013 * t, 0.015 - 0.005 * t, n=8, hint=out)
    orange = hexc('#d79a2b')
    stalk = MB(('Col',))
    stalk.add(V - P0, F, Col=jitter_col(rng, orange, len(V), 0.1, 0.02))
    strands = MB(('Col',))
    nst = int(rng.integers(58, 70))
    dates = []
    lightor = hexc('#e2a93a')
    spts = []
    for k in range(nst):
        u = rng.uniform(0.5, 1.0)
        idx = u * 15
        i0 = min(int(idx), 14)
        p = sp[i0] + (sp[i0 + 1] - sp[i0]) * (idx - i0)
        dd = norm(out * rng.uniform(0.1, 0.55) + wv * rng.normal(0, 0.45) - Zv * 1.0)
        ln_s = rng.uniform(0.38, 0.55)
        pts, Vs, Fs = thin_strand(p, dd, ln_s, 0.12, n=4, r=0.0028)
        strands.add(Vs - P0, Fs, Col=jitter_col(rng, lightor, len(Vs), 0.08, 0.02))
        spts.append((pts, dd))
        nd = int(rng.integers(5, 8))
        ptsd = pts
        for q in range(nd):
            tq = 0.12 + 0.88 * (q + rng.uniform(0, 0.7)) / nd
            ii = tq * 3
            i1 = min(int(ii), 2)
            pp = pts[i1] + (pts[i1 + 1] - pts[i1]) * (ii - i1)
            lat = norm(np.cross(dd, Zv) + 1e-6) * (0.011 if q % 2 else -0.011)
            tilt = rng.normal(0, 0.28)
            yaw = rng.uniform(0, 6.28)
            R = rot_axis([0, 0, 1], yaw) @ rot_axis([1, 0, 0], tilt) @ rot_axis([0, 1, 0], rng.normal(0, 0.2))
            dates.append(mat4(pp + lat, R, rng.uniform(1.15, 1.45)))
    if len(dates) > 250:
        sel = np.sort(rng.choice(len(dates), 250, replace=False))
        dates = [dates[q] for q in sel]
    return dict(pivot=P0, stalk=stalk, strands=strands, dates=dates, phi=phi, end=P3)


def build_date_base():
    """Date 4.5 x 2.5 cm, origin at stem end, hanging along -Z (Blender)."""
    nr, ns = 4, 5
    t = np.linspace(0, 1, nr)
    zc = -0.045 * t
    prof = 0.0125 * np.sin(np.pi * np.clip(t, 0, 1) ** 0.85) ** 0.75 * (1.0 - 0.1 * t)
    prof[0] = 0.0022
    prof[-1] = 0.0020
    prof[1:-1] *= 1.12
    ang = np.linspace(0, 2 * np.pi, ns, endpoint=False)
    V = np.stack([prof[:, None] * np.cos(ang)[None], prof[:, None] * np.sin(ang)[None] * 0.95,
                  np.repeat(zc[:, None], ns, 1)], -1).reshape(-1, 3)
    F = ring_faces(nr, ns)
    body = np.array([0.85, 0.85, 0.85, 1.0])
    col = np.tile(body, (len(V), 1))
    col[:ns] = np.append(hexc('#6a5a3a'), 1)
    col[ns:2 * ns] = np.append(hexc('#a89a80'), 1)
    col[-ns:] = np.append(hexc('#9b8b70'), 1)
    return V, F, col


def build_blossom_base():
    """Three-petal cream flower ~1.2 cm, facing +Z (Blender) = +Y three."""
    V = [[0, 0, 0.003]]
    F = []
    C = [np.append(hexc('#e8c86a'), 1)]
    for k in range(3):
        a = 2 * np.pi * k / 3
        c, s = math.cos(a), math.sin(a)
        e = np.array([c, s, 0])
        pe = np.array([-s, c, 0])
        base = len(V)
        V += [list(e * 0.004 + pe * 0.0035 + Zv * 0.0025), list(e * 0.0075 + Zv * 0.0045), list(e * 0.004 - pe * 0.0035 + Zv * 0.0025), list(e * 0.0062 + Zv * 0.0058)]
        F += [[base, base + 1, base + 3], [base + 3, base + 1, base + 2]]
        C += [np.append(hexc('#efe3c0'), 1)] * 4
    return np.array(V), np.array(F), np.array(C)


# ----------------------------------------------------------------------------- roots
BOX = dict(x=(-8.3, 8.3), y=(-7.5, -0.02), z=(-3.7, 2.05))  # three space, tube radius margin included


def confine(p, d):
    for k, (lo, hi) in enumerate((BOX['x'], BOX['y'], BOX['z'])):
        if p[k] < lo:
            p[k] = lo
            d[k] = abs(d[k])
        elif p[k] > hi:
            p[k] = hi
            d[k] = -abs(d[k])
    return p, norm(d)


def walk(rng, p0, d0, length, step, wander, bias=None, zspring=(0.0, 0.0), yband=None, ytarget=None):
    p = np.array(p0, float)
    d = norm(d0)
    pts = [p.copy()]
    n = max(2, int(length / step))
    for i in range(n):
        d = d + rng.normal(0, wander, 3)
        if bias is not None:
            d = d + bias
        if zspring[1]:
            d[2] += (zspring[0] - p[2]) * zspring[1] * step
        if yband is not None:
            d[1] += (yband[0] - p[1]) * yband[1] * step
        d = norm(d)
        p = p + d * step
        p, d = confine(p, d)
        pts.append(p.copy())
        if ytarget is not None and p[1] <= ytarget:
            break
    return np.array(pts)


def arclen(pts):
    return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])


ROOT_SIDES = 6


class RootSys:
    def __init__(self, name):
        self.name = name
        self.br = []  # dicts(pts, rad, grow)

    def add(self, pts, r0, r1, g0, rate):
        s0 = arclen(pts)
        if len(pts) > 3:
            keep = [0]
            for q in range(1, len(pts) - 1):
                if s0[q] - s0[keep[-1]] >= 0.085:
                    keep.append(q)
            keep.append(len(pts) - 1)
            pts = pts[keep]
        s = arclen(pts)
        Lb = s[-1]
        tt = s / max(Lb, 1e-6)
        rad = r1 + (r0 - r1) * (1 - tt) ** 0.9
        grow = g0 + rate * s
        self.br.append(dict(pts=pts, rad=rad, grow=grow, L=Lb, rate=rate))
        return len(self.br) - 1

    def child(self, rng, parent, k, d_dir, length, r0, wander, step, bias=None, zspring=(0.0, 0.0), yband=None, r1=0.003):
        pb = self.br[parent]
        i = max(1, min(k, len(pb['pts']) - 1))
        p0 = pb['pts'][i]
        g0 = pb['grow'][i]
        pts = walk(rng, p0, d_dir, length, step, wander, bias, zspring, yband)
        Lc = arclen(pts)[-1]
        rate = min(pb['rate'] * rng.uniform(0.9, 1.3), (0.995 - g0) / max(Lc, 1e-6))
        rate = max(rate, 1e-4)
        return self.add(pts, min(r0, pb['rad'][i] * 0.7), r1, g0, rate)

    def build(self, rng, ring_step_by_rad=True):
        mb = MB(('Col', '_grow', '_rad'))
        dark = hexc('#8a6f50')
        pale = hexc('#c9b08a')
        for b in self.br:
            pts, rad, grow = b['pts'], b['rad'], b['grow']
            pts_b = three2blender(pts)
            V, F, ax = tube(pts_b, rad, rad, n=ROOT_SIDES)
            nrg = len(pts)
            rr = np.repeat(rad, ROOT_SIDES)
            gg = np.repeat(grow, ROOT_SIDES)
            # banded colour
            s = arclen(pts)
            band = 0.5 + 0.5 * np.sin(s * rng.uniform(5, 9) + rng.uniform(0, 6)) * 0.6 + 0.2 * rng.standard_normal(nrg)
            tcol = smoothstep(0.55, 0.85, band)[:, None]
            c = mix(pale, dark, tcol)
            c = mix(c, hexc('#e0cba2'), smoothstep(0.85, 1.0, s / max(s[-1], 1e-6))[:, None] * 0.5)
            c = np.repeat(c, ROOT_SIDES, 0) * (1 + 0.06 * rng.standard_normal((nrg * ROOT_SIDES, 1)))
            mb.add(V, F, Col=np.clip(c, 0, 1), _grow=gg, _rad=rr)
        return mb

    def longest(self, nmain):
        i = int(np.argmax([b['L'] for b in self.br[:nmain]]))
        return self.br[i]


def make_roots(rng):
    systems = {}
    # --- Root_quran : 3 deep main roots + rootlets
    S = RootSys('quran')
    mains = []
    xs = [-0.22, 0.05, 0.24]
    for m in range(3):
        p0 = np.array([xs[m], -0.15, rng.uniform(0.05, 0.5)])
        tx = (m - 1) * 0.9 + rng.uniform(-0.3, 0.3)
        tz = rng.uniform(0.2, 0.9)
        pts = None
        while True:
            pts = walk(rng, p0, [0.15 * (m - 1), -1, 0.05], 12.0, 0.05, 0.075, bias=np.array([0, -0.045, 0]),
                       zspring=(tz, 0.9), yband=None, ytarget=-6.7)
            # lateral pull toward target x
            if pts[-1][1] <= -6.69:
                break
        pts[-1][1] = -6.7
        pts = pts[:]
        L = arclen(pts)[-1]
        mains.append(S.add(pts, 0.060, 0.015, 0.0, 0.7 / L))
    tap_children = []
    for k in range(92):
        par = int(rng.integers(0, 3))
        pb = S.br[par]
        kk = int(rng.uniform(0.04, 0.95) * len(pb['pts']))
        ang = rng.uniform(0, 2 * np.pi)
        dd = np.array([math.cos(ang) * 0.8, -rng.uniform(0.2, 0.7), math.sin(ang) * 0.35])
        ci = S.child(rng, par, kk, dd, rng.uniform(0.35, 1.6), 0.020, 0.09, 0.06,
                     bias=np.array([0, -0.01, 0]), zspring=(0.6, 0.5))
        tap_children.append(ci)
    for k in range(44):
        par = tap_children[int(rng.integers(0, len(tap_children)))]
        pb = S.br[par]
        kk = int(rng.uniform(0.2, 0.9) * len(pb['pts']))
        ang = rng.uniform(0, 2 * np.pi)
        S.child(rng, par, kk, [math.cos(ang), -0.3, math.sin(ang) * 0.4], rng.uniform(0.2, 0.55), 0.009, 0.10, 0.07, zspring=(0.6, 0.5), r1=0.0025)
    systems['quran'] = (S, 3)

    def laterals(name, nroots, ybands, spread, ring, kids, grand, rad0, seedoff):
        S = RootSys(name)
        for m in range(nroots):
            side = 1 if m % 2 == 0 else -1
            y0 = rng.uniform(*ybands)
            p0 = np.array([side * 0.20, -y0, rng.uniform(0.0, 0.6)])
            reach = rng.uniform(spread[0], spread[1])
            z0 = rng.uniform(0.2, 1.4)
            while True:
                pts = walk(rng, p0, [side, rng.uniform(-0.08, 0.05), rng.uniform(-0.1, 0.1)], reach * 1.25, ring, 0.07,
                           bias=np.array([side * 0.015, 0, 0]), zspring=(z0, 0.8), yband=(-(y0 + rng.uniform(-0.12, 0.12)), 0.9))
                if abs(pts[-1][0]) > reach * 0.78:
                    break
            cut = np.where(np.abs(pts[:, 0]) > reach)[0]
            if len(cut):
                pts = pts[:cut[0] + 1]
            L = arclen(pts)[-1]
            S.add(pts, rad0, 0.012, 0.0, 0.7 / L)
        nm = nroots
        kid_ids = []
        for m in range(nm):
            for q in range(kids):
                pb = S.br[m]
                kk = int(rng.uniform(0.08, 0.95) * len(pb['pts']))
                ang = rng.uniform(-1.2, 1.2) + (math.pi if rng.random() < 0.5 else 0)
                dd = np.array([math.cos(ang) * 0.4 + 0.4 * np.sign(pb['pts'][kk][0]), -rng.uniform(-0.15, 0.55), math.sin(ang) * 0.35])
                yb = (float(pb['pts'][kk][1]) - rng.uniform(0.0, 0.5), 0.5)
                kid_ids.append(S.child(rng, m, kk, dd, rng.uniform(0.7, 2.2), 0.025, 0.09, ring * 1.3,
                                       zspring=(rng.uniform(0.0, 1.6), 0.6), yband=yb))
        for q in range(grand):
            par = kid_ids[int(rng.integers(0, len(kid_ids)))]
            pb = S.br[par]
            kk = int(rng.uniform(0.15, 0.9) * len(pb['pts']))
            ang = rng.uniform(0, 2 * np.pi)
            S.child(rng, par, kk, [math.cos(ang), -rng.uniform(-0.3, 0.8), math.sin(ang) * 0.4], rng.uniform(0.3, 0.9), 0.010, 0.10, ring * 1.5,
                    zspring=(0.8, 0.5), r1=0.0025)
        return S

    systems['kitap'] = (laterals('kitap', 6, (0.3, 1.0), (6.0, 8.3), 0.055, 5, 40, 0.035, 1), 6)
    systems['kitap2'] = (laterals('kitap2', 5, (1.0, 2.0), (6.0, 8.3), 0.055, 5, 36, 0.032, 2), 5)
    systems['rnk'] = (laterals('rnk', 5, (2.0, 3.2), (5.5, 8.3), 0.06, 5, 32, 0.025, 3), 5)
    return systems


def build_root_collar(rng):
    """Flared mound of 80 short thick surface roots (r 1.5-3 cm) gripping the ground around the trunk base."""
    mb = MB(('Col',))
    n = 84
    for k in range(n):
        a = 2 * np.pi * (k + rng.uniform(-0.35, 0.35)) / n
        y0 = rng.uniform(-0.30, 0.22)
        zc = float(np.clip(y0 + 0.02, 0.0, 0.3))
        r0 = float(trunk_surface_radius(zc, a)) - 0.06
        out = np.array([math.cos(a), math.sin(a), 0])
        c = trunk_center(0.05)
        p0 = np.array([c[0], c[1], y0]) + out * r0
        ln = rng.uniform(0.32, 0.75)
        swirl = np.array([-math.sin(a), math.cos(a), 0]) * rng.normal(0, 0.07)
        P1 = p0 + out * ln * 0.3 - Zv * 0.02
        P2 = p0 + out * ln * 0.65 - Zv * (max(y0, 0) * 0.85 + 0.05) + swirl
        P3 = p0 + out * ln * 0.95 - Zv * (max(y0, 0) + rng.uniform(0.22, 0.42))
        P3[2] = max(P3[2], -0.55)
        pts = bezier(p0, P1, P2, P3, 9)
        rr = np.linspace(0.050, 0.012, 9) * rng.uniform(0.8, 1.05)
        rr = np.maximum(rr, 0.010)
        V, F, _ = tube(pts, rr * 0.75, rr * 1.55, n=6, hint=Zv)  # flattened buttress ridge hugging the ground
        mb.add(V, F, Col=jitter_col(rng, mix(hexc('#7a6045'), hexc('#4e3a28'), rng.random()), len(V), 0.15, 0.04))
    return mb


def build_root_mass(rng):
    """Static fibrous root mat (r 1-2 cm -> 4 mm, 0.6-2.5 m): a dense cone around the trunk base, mostly in the
    top ~1.8 m, below ground.  Returns (MB, count).  All in three space -> converted to Blender here."""
    mb = MB(('Col', '_grow', '_rad'))
    tan = hexc('#b89a6a')
    brown = hexc('#6e4c30')
    nprim = 240
    nroots = 0
    for k in range(nprim):
        a = rng.uniform(0, 2 * np.pi)
        ho = np.array([math.cos(a), 0.0, 0.62 * math.sin(a)])  # flattened toward the viewing plane (z)
        ho = norm(ho)
        rs = rng.uniform(0.10, 0.50)
        y0 = -rng.uniform(0.04, 0.45)
        p0 = np.array([rs * math.cos(a), y0, 0.8 * rs * math.sin(a)])
        Lr = 0.6 + 1.9 * rng.beta(1.5, 2.0)
        d0 = norm(ho * rng.uniform(0.35, 1.0) + np.array([0, -rng.uniform(0.35, 1.0), 0]))
        ty = -(0.35 + 1.45 * rng.beta(1.3, 1.6))
        pts = walk(rng, p0, d0, Lr, 0.09, 0.15, bias=None, yband=(ty, 0.9))
        keep = [0] + [i for i in range(1, len(pts) - 1) if i % 1 == 0] + [len(pts) - 1]
        pts = pts[keep]
        s = arclen(pts)
        tt = s / max(s[-1], 1e-6)
        r0 = rng.uniform(0.010, 0.020)
        rad = 0.004 + (r0 - 0.004) * (1 - tt) ** 1.1
        cb = mix(tan, brown, rng.random() ** 1.3)
        _emit_root_tube(mb, rng, pts, rad, cb, 5)
        nroots += 1
        if Lr > 0.9 and rng.random() < 0.75:  # a fibrous side rootlet
            i = int(rng.uniform(0.25, 0.8) * (len(pts) - 1))
            ang = rng.uniform(0, 2 * np.pi)
            dd = norm(np.array([math.cos(ang), -rng.uniform(0.1, 0.7), math.sin(ang) * 0.6]))
            sp = walk(rng, pts[i], dd, rng.uniform(0.25, 0.65), 0.1, 0.15)
            if len(sp) >= 3:
                s2 = arclen(sp)
                r2 = 0.0026 + (min(rad[i] * 0.55, 0.008) - 0.0026) * (1 - s2 / max(s2[-1], 1e-6))
                _emit_root_tube(mb, rng, sp, r2, cb, 3)
    return mb, nroots


def _emit_root_tube(mb, rng, pts, rad, cb, n):
    pts_b = three2blender(pts)
    V, F, _ = tube(pts_b, rad, rad, n=n)
    s = arclen(pts)
    tt = s / max(s[-1], 1e-6)
    c = mix(cb, hexc('#d8c39a'), (0.35 * tt ** 2)[:, None])
    c = np.repeat(c, n, 0) * (1 + 0.10 * rng.standard_normal((len(pts) * n, 1)))
    mb.add(V, F, Col=np.clip(c, 0, 1), _grow=np.zeros(len(V)), _rad=np.repeat(rad, n))


def build_offshoots(seed):
    """2-3 young date palms (suckers) 1.2-2.5 m tall at r 0.6-1.0 m from the trunk base, to the sides / back
    (never within 50 deg of three +Z).  One static mesh with Col, _along, _frond."""
    rng = np.random.default_rng(seed)
    mb = MB(('Col', '_along', '_frond'))
    # (angle from three +Z toward +X [deg], radius, height)
    plan = [(78, 0.85, 2.35), (-112, 0.78, 1.65), (158, 0.95, 1.25)]
    info = []
    allf = []
    for (ad, r, H) in plan:
        th = math.radians(ad)
        bx, by = r * math.sin(th), -r * math.cos(th)  # Blender xy
        hs = 0.20 * H
        n = int(np.clip(int(round(8 + 6 * (H - 1.2) / 1.3)), 8, 14))
        sp_list = []
        for q in range(n):
            f = q / max(n - 1, 1)  # 0 inner/young -> 1 outer/old
            az = math.radians(137.508) * q + rng.uniform(-0.2, 0.2)
            Lmax = (H - hs) / 0.92
            L = Lmax * (0.80 + 0.20 * (1 - abs(f - 0.35))) * rng.uniform(0.85, 1.0)
            if f > 0.7:
                L *= 0.9
            thv = math.radians(8 + 62 * f ** 0.9 + rng.uniform(-5, 5))
            bnd = math.radians(rng.uniform(18, 38) * (0.7 + 0.5 * f))
            base = np.array([bx + 0.045 * math.cos(az), by + 0.045 * math.sin(az), hs + 0.04 * rng.random() - 0.02 * f])
            sp_list.append(dict(L=L, theta=thv, bend=bnd, az=az, base=base, nside=int(max(24, 25 * L + 4)), kind='mature', pw=1.3,
                                droopk=0.7, lod=3, roll=rng.uniform(-0.4, 0.4), drift=rng.uniform(-0.25, 0.25),
                                shade=rng.uniform(0.95, 1.06), f=f))
        allf.append((sp_list, bx, by, H, hs))
    total = sum(len(a[0]) for a in allf)
    k = 0
    for sp_list, bx, by, H, hs in allf:
        for sp in sp_list:
            fr = make_frond(np.random.default_rng(7000 + k), sp)
            ao = (0.70 + 0.30 * smoothstep(0.0, 0.5, fr['along'])) * (0.80 + 0.20 * sp['f'])
            fr['col'][:, :3] *= np.clip(ao, 0.3, 1.0)[:, None]
            mb.add(fr['V'], fr['F'], Col=fr['col'], _along=fr['along'], _frond=k / max(total - 1, 1))
            k += 1
        # short fibrous trunk stub, brown, with leaf-base rings
        zz = np.linspace(-0.12, hs + 0.05, 9)
        pts = np.stack([np.full(9, bx), np.full(9, by), zz], 1)
        rr = (0.06 + 0.02 * H) * (1 + 0.5 * np.exp(-(zz + 0.12) / 0.15)) * np.linspace(1.0, 0.85, 9)
        V, F, _ = tube(pts, rr, rr, n=10)
        zc = np.repeat(zz, 10)
        cs = mix(hexc('#6a5636'), hexc('#a08a62'), (0.5 + 0.5 * np.sin(zc * 30))[:, None])
        mb.add(V, F, Col=np.clip(cs * (1 + 0.1 * rng.standard_normal((len(V), 1))), 0, 1), _along=0.0, _frond=0.0)
        info.append(dict(pos=(bx, by), H=H, n=len(sp_list)))
    return mb, info


# ----------------------------------------------------------------------------- far palm (low poly)
def build_far_palm(rng):
    mb = MB(('Col',))
    n = 11
    z = np.linspace(0, 9, n)
    ctr = trunk_center(z)
    rad = trunk_radius(z) * 0.95
    ang = np.linspace(0, 2 * np.pi, 8, endpoint=False)
    V = np.stack([ctr[:, None, 0] + rad[:, None] * np.cos(ang)[None], ctr[:, None, 1] + rad[:, None] * np.sin(ang)[None],
                  np.repeat(z[:, None], 8, 1)], -1).reshape(-1, 3)
    dark = hexc('#2a2a28')
    mb.add(V, ring_faces(n, 8), Col=dark)
    for i in range(19):
        az = i * 2.39996
        th = math.radians(rng.uniform(35, 150))
        L = rng.uniform(3.4, 4.3)
        sg = np.linspace(0, 1, 7)
        al = th + math.radians(rng.uniform(30, 55)) * sg ** 1.5
        h = np.array([math.cos(az), math.sin(az), 0])
        t = np.sin(al)[:, None] * h + np.cos(al)[:, None] * Zv
        P = np.vstack([[0, 0, 0], np.cumsum((t[:-1] + t[1:]) * 0.5 * L / 6, 0)]) + np.array([0, 0, 9.1])
        side = np.array([-math.sin(az), math.cos(az), 0])
        for sgn in (1, -1):
            # one tapered leaf-fan strip per side: 2 tris per segment pair of verts
            tips = [P[q] + sgn * side * (0.55 * np.sin(np.pi * (q / 6.0) ** 0.8) * (L / 4)) - Zv * 0.5 * 0.55 * np.sin(np.pi * (q / 6.0) ** 0.8) * (L / 4)
                    for q in range(1, 7)]
            Vloc = np.concatenate([P, np.array(tips)])
            Fs = [[0, 1, 7]]
            for q in range(1, 6):
                Fs.append([q, q + 1, 7 + q])
                Fs.append([q, 7 + q, 6 + q])
            mb.add(Vloc, np.array(Fs), Col=dark)
    return mb


# ============================================================================= Blender objects
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for blk in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
        for b in list(blk):
            blk.remove(b)


COLL = {}


def get_coll(name):
    if name not in COLL:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
        COLL[name] = c
    return COLL[name]


def make_mesh(name, V, F, attrs=None, uv=None, mat=None, shapes=None, loc=(0, 0, 0), coll='ASSET', smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(V, np.float32).tolist(), [], np.asarray(F, np.int32).tolist())
    if smooth:
        try:
            me.shade_smooth()
        except Exception:
            me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    attrs = attrs or {}
    for k, a in attrs.items():
        if k == 'Col':
            ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
            a = np.asarray(a, np.float32)
            if a.shape[-1] == 3:
                a = np.concatenate([a, np.ones((len(a), 1), np.float32)], -1)
            ca.data.foreach_set('color', a.ravel())
            me.color_attributes.active_color = ca
            me.color_attributes.render_color_index = list(me.color_attributes).index(ca)
        else:
            at = me.attributes.new(k, 'FLOAT', 'POINT')
            at.data.foreach_set('value', np.asarray(a, np.float32))
    if uv is not None:
        ul = me.uv_layers.new(name='UVMap')
        ul.data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    if me.validate(verbose=False):
        log('mesh %s needed validation fixes' % name)
    me.update()
    obj = bpy.data.objects.new(name, me)
    get_coll(coll).objects.link(obj)
    obj.location = Vector([float(x) for x in loc])
    if mat is not None:
        obj.data.materials.append(mat)
    if shapes:
        obj.shape_key_add(name='Basis', from_mix=False)
        for sname, Vs in shapes.items():
            sk = obj.shape_key_add(name=sname, from_mix=False)
            sk.data.foreach_set('co', np.asarray(Vs, np.float32).ravel())
    return obj


def mb_obj(name, mb, mat, loc=(0, 0, 0), shapes=None, uv=None, coll='ASSET'):
    V, F, A = mb.build()
    V = V - np.asarray(loc)
    return make_mesh(name, V, F, A, uv, mat, shapes, loc, coll)


# ----------------------------------------------------------------------------- materials (export-friendly)
def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n)
    out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    return m, nt, out


def mat_vcol(name, rough, metallic=0.0, spec=0.5):
    m, nt, out = new_mat(name)
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    nt.links.new(vc.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metallic
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    m.use_backface_culling = False
    return m


def image_from_array(name, arr, srgb):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    if arr.shape[2] == 3:
        arr = np.concatenate([arr, np.ones((h, w, 1))], -1)
    img.pixels.foreach_set(np.asarray(arr, np.float32).ravel())
    chk = np.zeros(4, np.float32)
    img.update()
    img.pack()
    return img


def mat_trunk(col, rough, normal):
    m, nt, out = new_mat('M_trunk')
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    ic = nt.nodes.new('ShaderNodeTexImage')
    ic.image = image_from_array('trunk_base', col, True)
    ir = nt.nodes.new('ShaderNodeTexImage')
    r3 = np.repeat(rough[..., None], 3, -1)
    ir.image = image_from_array('trunk_rough', r3, False)
    inn = nt.nodes.new('ShaderNodeTexImage')
    inn.image = image_from_array('trunk_normal', normal, False)
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = 1.0
    for im in (ic, ir, inn):
        im.extension = 'REPEAT'
        im.interpolation = 'Linear'
    nt.links.new(ic.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(ir.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
    nt.links.new(inn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    return m


# ============================================================================= asset build
def mature_specs(rng):
    """68 mature fronds in 5 tiers (erect / rising / horizontal / drooping / hanging) on a 137.5 deg spiral.
    tier tuple: count, theta0, theta1 (deg from vertical at the base), bend0, bend1 (deg), z, L0, L1, nside."""
    tiers = [(10, 14, 30, 24, 36, 9.52, 3.0, 3.9, 62),
             (16, 40, 60, 50, 66, 9.38, 4.1, 5.0, 86),
             (18, 70, 95, 50, 66, 9.20, 4.6, 5.5, 95),
             (16, 100, 125, 36, 48, 8.98, 4.5, 5.3, 88),
             (10, 130, 150, 12, 22, 8.76, 3.8, 4.6, 66)]
    specs, i = [], 0
    for ti, (cnt, a0, a1, b0, b1, z, L0, L1, nside) in enumerate(tiers):
        for q in range(cnt):
            az = math.radians(137.508) * i + rng.uniform(-0.08, 0.08)
            i += 1
            if ti >= 3:  # keep a natural gap under the lower crown where each fruit bunch hangs
                for j in range(8):
                    ba = 2 * math.pi * (j + 0.5) / 8
                    dd = (az - ba + math.pi) % (2 * math.pi) - math.pi
                    if abs(dd) < 0.24:
                        az = ba + math.copysign(0.24, dd if dd != 0 else 1.0)
            front = 0.5 * (1 - math.sin(az))  # Blender -Y (front, three +Z) -> 1, back -> 0
            lod = 4 if (front >= 0.45 and ti < 4) else 3
            ns_ = int(nside * (0.74 + 0.26 * front) * rng.uniform(0.94, 1.06))
            z0 = z + rng.uniform(-0.06, 0.06)
            specs.append(dict(L=rng.uniform(L0, L1), theta=math.radians(rng.uniform(a0, a1)),
                              bend=math.radians(rng.uniform(b0, b1)), az=az,
                              base=crown_base(az, z0, 0.19 + 0.012 * ti), nside=ns_,
                              kind='mature', pw=1.2, droopk=0.8 + 0.25 * ti, tier=ti, lod=lod,
                              roll=rng.uniform(-0.45, 0.45), drift=rng.uniform(-0.28, 0.28),
                              shade=rng.uniform(0.93, 1.05), front=front))
    return specs


def bake_crown_ao(frs, specs):
    """Crown ambient occlusion baked into the frond colours: leaf density (voxel grid) above every vertex ->
    inner / lower / back fronds darker.  Returns the AO value arrays (also multiplied into fr['col'])."""
    allc = np.concatenate([f['lfc'] for f in frs])
    h = 0.30
    lo = allc.min(0) - 1.0
    hi = allc.max(0) + 1.0
    dims = np.ceil((hi - lo) / h).astype(int)
    D, _ = np.histogramdd(allc, bins=dims, range=[(lo[k], lo[k] + dims[k] * h) for k in range(3)])
    Dp = np.pad(D, ((1, 1), (1, 1), (0, 0)))
    B = sum(Dp[1 + a:1 + a + dims[0], 1 + b:1 + b + dims[1]] for a in (-1, 0, 1) for b in (-1, 0, 1)) / 9.0
    K = int(round(1.9 / h))
    cs = np.cumsum(B[:, :, ::-1], axis=2)[:, :, ::-1]  # cs[..., k] = sum_{k'>=k}
    cs = np.pad(cs, ((0, 0), (0, 0), (0, K + 2)))
    occ = cs[:, :, 1:dims[2] + 1] - cs[:, :, 1 + K:dims[2] + 1 + K]  # voxels k+1..k+K
    idx = lambda P: np.clip(np.floor((P - lo) / h).astype(int), 0, dims - 1)
    ii = idx(allc)
    ref = max(np.percentile(occ[ii[:, 0], ii[:, 1], ii[:, 2]], 88), 1e-6)
    tierk = [1.0, 0.97, 0.93, 0.88, 0.84]
    out = []
    for f, sp in zip(frs, specs):
        P = f['V']
        ij = idx(P)
        o = occ[ij[:, 0], ij[:, 1], ij[:, 2]]
        ao = 1 - 0.62 * smoothstep(0.0, ref, o)
        hr = np.hypot(P[:, 0], P[:, 1])
        ao = ao * (1 - 0.28 * np.exp(-(hr / 1.0) ** 2))
        ao = ao * tierk[sp['tier']] * (1 - 0.10 * max(0.0, math.sin(sp['az'])))
        ao = np.clip(ao, 0.30, 1.0)
        f['col'][:, :3] *= ao[:, None]
        out.append(ao)
    return out


NEW_NAMES = [('tahajjud', 4), ('duha', 3), ('sunnah', 3), ('tarawih', 3)]


def build_assets(args):
    """Build all geometry + Blender objects + json dict. Returns context dict."""
    G = dict(obj={}, geo={})
    rng = np.random.default_rng(20261210)

    # --- materials
    t_col, t_rough, t_norm, t_h = texture_arrays(np.random.default_rng(7))
    M_trunk = mat_trunk(t_col, t_rough, t_norm)
    M_leaf = mat_vcol('M_leaf', 0.55)
    M_org = mat_vcol('M_organic', 0.8)
    M_date = mat_vcol('M_date', 0.35)
    M_root = mat_vcol('M_root', 0.85)
    for nm_, a_ in (('base', t_col), ('rough', t_rough), ('normal', t_norm)):
        assert float(np.mean(a_)) > 0.05, nm_
        log('texture %s mean %.3f std %.3f' % (nm_, float(np.mean(a_)), float(np.std(a_))))
    G['mats'] = dict(trunk=M_trunk, leaf=M_leaf, org=M_org, date=M_date, root=M_root)
    log('textures ready')

    # --- trunk
    V, F, uv = build_trunk(np.random.default_rng(11), t_h)
    G['obj']['Trunk'] = make_mesh('Trunk', V, F, {}, uv, M_trunk)
    G['geo']['Trunk'] = (V, F)

    # --- mature crown
    specs = mature_specs(np.random.default_rng(21))
    mb = MB(('Col', '_along', '_frond'))
    frs = [make_frond(np.random.default_rng(1000 + k), sp) for k, sp in enumerate(specs)]
    bake_crown_ao(frs, specs)
    for k, fr in enumerate(frs):
        mb.add(fr['V'], fr['F'], Col=fr['col'], _along=fr['along'], _frond=k / (len(specs) - 1))
    G['obj']['Fronds'] = mb_obj('Fronds', mb, M_leaf)
    G['specs'] = specs
    log('fronds', len(specs), 'fronds', sum(f['nleaf'] for f in frs), 'leaflets', mb.n, 'verts')

    # --- crown heart
    ch = build_crown_heart(np.random.default_rng(31), specs)
    G['obj']['CrownHeart'] = mb_obj('CrownHeart', ch, M_org)

    # --- new fronds
    rngn = np.random.default_rng(41)
    k = 0
    G['new'] = {}
    for norm_id, cnt in NEW_NAMES:
        for q in range(cnt):
            az = math.radians(137.508) * (k + 3) + rngn.uniform(-0.2, 0.2)
            L = rngn.uniform(2.0, 3.5)
            base = crown_base(az, 9.50 + 0.12 * rngn.random(), 0.06)
            sp = dict(L=L, theta=math.radians(rngn.uniform(10, 35)), bend=math.radians(rngn.uniform(10, 24)), az=az, base=base,
                      nside=int(rngn.integers(40, 46)), kind='new', pw=1.4, droopk=0.8, lod=3)
            fr = make_frond(np.random.default_rng(2000 + k), sp)
            nm = 'NewFrond_%s_%d' % (norm_id, q)
            n = len(fr['V'])
            attrs = {'Col': fr['col'], '_along': fr['along'], '_frond': np.full(n, k / 12.0)}
            ob = make_mesh(nm, fr['V'] - base, fr['F'], attrs, None, M_leaf, shapes={'Spear': fr['Vc'] - base}, loc=base)
            G['obj'][nm] = ob
            G['new'][nm] = dict(base=base, L=L)
            k += 1
    log('new fronds done')

    # --- dry fronds
    rngd = np.random.default_rng(51)
    G['dry'] = {}
    for k in range(10):
        az = math.radians(137.508) * (k + 1) + rngd.uniform(-0.3, 0.3)
        base = crown_base(az, rngd.uniform(8.2, 8.85), 0.27)
        sp = dict(L=rngd.uniform(2.6, 3.6), theta=math.radians(rngd.uniform(150, 175)), bend=math.radians(rngd.uniform(-4, 6)), az=az,
                  base=base, nside=int(rngd.integers(34, 42)), kind='dry', pw=1.2, drift=rngd.uniform(-0.2, 0.2), lod=4)
        fr = make_frond(np.random.default_rng(3000 + k), sp)
        nm = 'DryFrond_%d' % k
        n = len(fr['V'])
        G['obj'][nm] = make_mesh(nm, fr['V'] - base, fr['F'], {'Col': fr['col'], '_along': fr['along'], '_frond': np.full(n, rngd.random())}, None, M_leaf, loc=base)
        G['dry'][nm] = dict(base=base)
    log('dry fronds done')

    # --- offshoots (static young palms at the base)
    om, oinfo = build_offshoots(8000)
    G['obj']['Offshoots'] = mb_obj('Offshoots', om, M_leaf)
    G['offshoots'] = oinfo
    log('offshoots', om.n, 'verts', oinfo)

    # --- armour
    Vb, Fb, Cb = build_armor_base()
    G['obj']['Armor'] = make_mesh('Armor', Vb, Fb, {'Col': Cb}, None, M_org)
    G['geo']['Armor'] = (Vb, Fb, Cb)
    G['armor'] = armor_instances(np.random.default_rng(61))
    # armour check: stub bases must sit on the displaced trunk MESH (embedded by a few cm, never floating)
    Vt, Ft = G['geo']['Trunk']
    TR = Vt.reshape(len(TRUNK_SURF['z']), TRUNK_SEG, 3)
    dev = []
    for M, o in G['armor']:
        p = np.array(M.translation)
        zi = int(np.clip(round(p[2] / TRUNK_DZ), 0, TR.shape[0] - 1))
        ctr_ = trunk_center(p[2])
        ph = math.atan2(p[1] - ctr_[1], p[0] - ctr_[0])
        j = int(round((ph % (2 * np.pi)) / (2 * np.pi) * TRUNK_SEG)) % TRUNK_SEG
        r_mesh = float(np.hypot(TR[zi, j, 0] - trunk_center(TR[zi, j, 2])[0], TR[zi, j, 1] - trunk_center(TR[zi, j, 2])[1]))
        dev.append(r_mesh - math.hypot(p[0] - ctr_[0], p[1] - ctr_[1]))
    log('armour embed depth vs mesh (m): min %.3f max %.3f' % (min(dev), max(dev)))
    assert -0.03 <= min(dev) and max(dev) < 0.06, (min(dev), max(dev))

    # --- inflorescences
    Vbl, Fbl, Cbl = build_blossom_base()
    G['obj']['Blossom'] = make_mesh('Blossom', Vbl, Fbl, {'Col': Cbl}, None, M_org)
    G['geo']['Blossom'] = (Vbl, Fbl, Cbl)
    G['flowers'] = []
    for i in range(7):
        u = build_flower_unit(np.random.default_rng(4000 + i), i, low_az=[s['az'] for s in specs if s['tier'] >= 1])
        for hn in ('L', 'R'):
            Vh, Fh, Ch = u[hn]
            G['obj']['Spathe_%d_%s' % (i, hn)] = make_mesh('Spathe_%d_%s' % (i, hn), Vh, Fh, {'Col': Ch}, None, M_org, loc=u['Q'])
        sV, sF, sA = u['strands'].build()
        G['obj']['Strands_%d' % i] = make_mesh('Strands_%d' % i, sV, sF, sA, None, M_org, loc=u['pivot'])
        G['flowers'].append(u)
    # --- bunches
    Vd, Fd, Cd = build_date_base()
    G['obj']['DateFruit'] = make_mesh('DateFruit', Vd, Fd, {'Col': Cd}, None, M_date)
    G['geo']['DateFruit'] = (Vd, Fd, Cd)
    G['bunches'] = []
    for j in range(8):
        bu = build_bunch(np.random.default_rng(5000 + j), j, low_az=[sp_['az'] for sp_ in specs if sp_['tier'] >= 3])
        G['obj']['Stalk_%d' % j] = mb_obj('Stalk_%d' % j, bu['stalk'], M_org, loc=bu['pivot'])
        G['obj']['BunchStrands_%d' % j] = mb_obj('BunchStrands_%d' % j, bu['strands'], M_org, loc=bu['pivot'])
        G['bunches'].append(bu)
    log('flowers/bunches done')

    # --- roots
    rr = np.random.default_rng(71)
    systems = make_roots(rr)
    G['roots'] = {}
    for key, (S, nmain) in systems.items():
        mbr = S.build(np.random.default_rng(72))
        nm = 'Root_' + key
        V, F, A = mbr.build()
        G['obj'][nm] = make_mesh(nm, V, F, A, None, M_root)
        G['roots'][key] = dict(S=S, nmain=nmain, buf=(V, F, A))
    ctr = build_root_collar(np.random.default_rng(73))
    G['obj']['RootCollar'] = mb_obj('RootCollar', ctr, M_root)
    rm, nrm = build_root_mass(np.random.default_rng(74))
    G['obj']['RootMass'] = mb_obj('RootMass', rm, M_root)
    G['rootmass'] = dict(buf=rm.build(), n=nrm)
    log('root mass: %d primary roots' % nrm)
    log('roots done')

    # --- far palm
    fp = build_far_palm(np.random.default_rng(81))
    M_far = mat_vcol('M_far', 0.9)
    G['obj']['PalmFar'] = mb_obj('PalmFar', fp, M_far)
    G['far'] = [dict(pos=(-38, 0, -55), yaw=0.4, s=1.0), dict(pos=(42, 0, -46), yaw=2.0, s=1.1), dict(pos=(-62, 0, -30), yaw=3.5, s=0.95),
                dict(pos=(26, 0, -68), yaw=5.0, s=1.05), dict(pos=(64, 0, -22), yaw=1.2, s=0.9), dict(pos=(-18, 0, -40), yaw=2.7, s=0.8)]
    return G


def three_bounds_check(G):
    """All roots must stay inside the soil box (three space)."""
    lo = np.array([-8.5, -7.6, -4.0])
    hi = np.array([8.5, 0.0, 2.2])
    worst = []
    for key, r in G['roots'].items():
        V = blender2three(r['buf'][0])
        assert (V.min(0) >= lo - 1e-6).all() and (V.max(0) <= hi + 1e-6).all(), (key, V.min(0), V.max(0))
        worst.append((key, V.min(0).round(2).tolist(), V.max(0).round(2).tolist()))
    V = blender2three(G['rootmass']['buf'][0])
    assert (V.min(0) >= lo - 1e-6).all() and (V.max(0) <= hi + 1e-6).all(), ('RootMass', V.min(0), V.max(0))
    worst.append(('RootMass', V.min(0).round(2).tolist(), V.max(0).round(2).tolist(),
                  'frac of verts above y=-1.8: %.2f' % float((V[:, 1] > -1.8).mean())))
    return worst


def build_json(G):
    J = dict(version=1, units='m', up='Y')
    J['armor'] = [pack_tf(M, (o,)) for M, o in G['armor']]
    fl = []
    for u in G['flowers']:
        hL = to_three_vec(norm(u['axL']))
        hR = to_three_vec(norm(u['axR']))
        fl.append(dict(pivot=[r4(x) for x in to_three_vec(u['pivot'])],
                       hinge=dict(L=[r4(x) for x in hL], R=[r4(x) for x in hR]),
                       angle=r4(u['angle']),
                       blossoms=[pack_tf(M) for M in u['blossoms']]))
    J['flowers'] = fl
    J['bunches'] = [dict(pivot=[r4(x) for x in to_three_vec(b['pivot'])], dates=[pack_tf(M) for M in b['dates']]) for b in G['bunches']]
    # anchors (three space)
    def t(p):
        return [r4(x) for x in to_three_vec(p)]
    fpiv = np.mean([u['P_att'] + u['d'] * 0.35 for u in G['flowers']], 0)
    dpiv = np.mean([b['end'] for b in G['bunches']], 0) - Zv * 0.25
    rb = {k: blender2three(r['buf'][0]) for k, r in G['roots'].items()}
    def ctr(k):
        v = rb[k]
        return [r4((v[:, 0].min() + v[:, 0].max()) / 2), r4(v[:, 1].mean()), r4(v[:, 2].mean())]
    qpts = rb['quran']
    tip = [r4(0.0), r4(qpts[:, 1].min()), r4(qpts[np.argmin(qpts[:, 1]), 2])]
    J['anchors'] = dict(crown=[0.0, 9.3, 0.0], spear=[0.0, 10.0, 0.0], flowers=t(np.array([0, 0, 9.55])), dates=t(dpiv),
                        dry=t(np.array([0, 0, 7.4])), trunkMid=[0.0, 4.5, 0.0], trunkBase=[0.0, 0.6, 0.0],
                        laterals_kitap=ctr('kitap'), laterals_kitap2=ctr('kitap2'), laterals_rnk=ctr('rnk'),
                        taprootTop=[0.0, -0.5, 0.0], taprootTip=tip, water=[0.0, -7.2, 0.0], sky=[0.0, 16.0, -4.0])
    # fine-tune: flowers anchor = mean of spathe mid points
    J['anchors']['flowers'] = t(fpiv)
    # additive anchors (v3)
    J['anchors']['offshoots'] = [r4(np.mean([o['pos'][0] for o in G['offshoots']])), 0.9, r4(np.mean([-o['pos'][1] for o in G['offshoots']]))]
    J['anchors']['rootMass'] = [0.0, -0.8, 0.0]
    J['anchors']['trunkTop'] = [0.0, 8.6, 0.0]
    paths = {}
    for k, r in G['roots'].items():
        S = r['S']
        b = S.longest(r['nmain'])
        s = arclen(b['pts'])
        idx = np.unique(np.concatenate([np.arange(0, len(s), max(1, int(round(0.5 / np.mean(np.diff(s)))))), [len(s) - 1]]))
        paths[k] = [[r4(b['pts'][i][0]), r4(b['pts'][i][1]), r4(b['pts'][i][2]), r4(b['grow'][i])] for i in idx]
    J['paths'] = paths
    fpal = []
    for f in G['far']:
        pos = np.array(f['pos'], float)  # given in three space
        pb = three2blender(pos)
        M = mat4(pb, rot_axis([0, 0, 1], f['yaw']), f['s'])
        fpal.append(pack_tf(M))
    J['farPalms'] = fpal
    return J


def verify_glb(path, J, G):
    """Parse the GLB JSON chunk and check the contract. Returns summary dict."""
    with open(path, 'rb') as fh:
        data = fh.read()
    magic, ver, ln = struct.unpack('<4sII', data[:12])
    assert magic == b'glTF'
    clen, ctype = struct.unpack('<I4s', data[12:20])
    gj = json.loads(data[20:20 + clen])
    nodes = gj['nodes']
    by = {n.get('name'): n for n in nodes}
    meshes = gj['meshes']
    acc = gj['accessors']
    tris = 0
    rep = dict(size=len(data))
    for m in meshes:
        for p in m['primitives']:
            if 'indices' in p:
                tris += acc[p['indices']]['count'] // 3
    rep['triangles'] = tris
    rep['nodes'] = len(nodes)
    rep['meshes'] = len(meshes)
    rep['materials'] = len(gj.get('materials', []))
    rep['images'] = len(gj.get('images', []))
    rep['extensionsUsed'] = gj.get('extensionsUsed')
    need = [o for o in G['obj']]
    missing = [n for n in need if n not in by]
    rep['missing_nodes'] = missing
    assert not missing, missing
    # stalk pivot
    st = by['Stalk_0'].get('translation')
    piv = J['bunches'][0]['pivot']
    assert st and max(abs(st[i] - piv[i]) for i in range(3)) < 1e-3, (st, piv)
    rep['stalk0_translation'] = st
    # morph targets
    for n in G['obj']:
        if n.startswith('NewFrond_'):
            m = meshes[by[n]['mesh']]
            tn = (m.get('extras') or {}).get('targetNames')
            assert tn and 'Spear' in tn, (n, m.get('extras'))
            assert 'targets' in m['primitives'][0]
    attr_names = {}
    for n in ('Fronds', 'Offshoots', 'NewFrond_duha_0', 'DryFrond_0', 'Root_quran', 'Root_kitap', 'Root_kitap2', 'Root_rnk', 'RootMass', 'RootCollar', 'Trunk', 'Armor'):
        m = meshes[by[n]['mesh']]
        attr_names[n] = sorted(m['primitives'][0]['attributes'].keys())
    rep['attributes'] = attr_names
    for n, need_a in (('Fronds', ['_ALONG', '_FROND', 'COLOR_0']), ('Offshoots', ['_ALONG', '_FROND', 'COLOR_0']),
                      ('Root_quran', ['_GROW', '_RAD', 'COLOR_0']), ('Root_kitap2', ['_GROW', '_RAD', 'COLOR_0']),
                      ('RootMass', ['_GROW', '_RAD', 'COLOR_0'])):
        for a in need_a:
            assert a in attr_names[n], (n, a, attr_names[n])
    rep['morph'] = 'ok'
    draw = sum(len(m['primitives']) for m in meshes)
    rep['draw_calls'] = draw
    # triangle breakdown (instances counted)
    def ntri(n):
        m = meshes[by[n]['mesh']]
        return sum(acc[p['indices']]['count'] // 3 for p in m['primitives'])
    inst = dict(DateFruit=sum(len(b['dates']) for b in J['bunches']), Blossom=sum(len(f['blossoms']) for f in J['flowers']),
                Armor=len(J['armor']), PalmFar=len(J['farPalms']))
    br, tot = {}, 0
    for n in G['obj']:
        k = inst.get(n, 1)
        c = ntri(n) * k
        grp = n.split('_')[0] if n.split('_')[0] in ('NewFrond', 'DryFrond', 'Spathe', 'Strands', 'Stalk', 'BunchStrands', 'Root') else n
        br[grp] = br.get(grp, 0) + c
        tot += c
    rep['tri_breakdown'] = dict(sorted(br.items(), key=lambda kv: -kv[1]))
    rep['tri_total_with_instances'] = tot
    rep['instances'] = inst
    return rep, gj


def export_glb(G, path):
    for o in bpy.data.objects:
        o.select_set(False)
    for ob in G['obj'].values():
        ob.select_set(True)
    bpy.context.view_layer.objects.active = G['obj']['Trunk']
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_attributes=True, export_morph=True, export_apply=False, export_extras=True,
                              export_materials='EXPORT', export_image_format='WEBP', export_image_quality=60,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=True,
                              export_meshopt_compression_enable=True, export_cameras=False, export_lights=False,
                              export_animations=False, export_gpu_instances=False, export_texcoords=True, export_normals=True,
                              export_tangents=False)


def pack_glb(path):
    """Meshopt-compress the exported GLB with glTF-Transform (pip bpy ships no meshopt bridge).
    Positions and custom attributes stay float32 so pivots (node translations) are exact.
    Needs node + npm (+ network on the first run: deps are installed into blender/.node/)."""
    import shutil, subprocess
    node, npm = shutil.which('node'), shutil.which('npm')
    if not node or not npm:
        log('WARNING: node/npm not found - palm.glb stays UNCOMPRESSED')
        return False
    cache = os.path.join(HERE, '.node')
    os.makedirs(cache, exist_ok=True)
    if not os.path.isdir(os.path.join(cache, 'node_modules', 'meshoptimizer')):
        with open(os.path.join(cache, 'package.json'), 'w') as fh:
            json.dump({'name': 'pack', 'private': True, 'type': 'module'}, fh)
        subprocess.check_call([npm, 'install', '--no-audit', '--no-fund', '@gltf-transform/core@4.5.1',
                               '@gltf-transform/extensions@4.5.1', '@gltf-transform/functions@4.5.1', 'meshoptimizer@1.3.0'], cwd=cache)
    shutil.copy(os.path.join(HERE, 'pack_glb.mjs'), os.path.join(cache, 'pack_glb.mjs'))
    tmp = path[:-4] + '_packed.glb'
    subprocess.check_call([node, 'pack_glb.mjs', path, tmp], cwd=cache)
    os.replace(tmp, path)
    return True


# ============================================================================= render-only environment (NOT exported)
def srgb_rgba(h):
    c = hexc(h)
    return (float(c[0]), float(c[1]), float(c[2]), 1.0)


def inst_buf(base, tfs, colfn=None, rng=None):
    """Merge instances of a base mesh (V,F,C) with 4x4 Blender matrices (list of Matrix) into one buffer."""
    Vb, Fb, Cb = base
    V, F, C = [], [], []
    off = 0
    for i, M in enumerate(tfs):
        Mn = np.array(M)
        V.append(Vb @ Mn[:3, :3].T + Mn[:3, 3])
        F.append(Fb + off)
        c = Cb.copy()
        if colfn is not None:
            c = colfn(i, c)
        C.append(c)
        off += len(Vb)
    return np.concatenate(V), np.concatenate(F), np.concatenate(C)


def cuboid(lo, hi):
    lo, hi = np.array(lo, float), np.array(hi, float)
    V = np.array([[x, y, z] for z in (lo[2], hi[2]) for y in (lo[1], hi[1]) for x in (lo[0], hi[0])])
    F = np.array([[0, 2, 1], [1, 2, 3], [4, 5, 6], [5, 7, 6], [0, 1, 4], [1, 5, 4], [2, 6, 3], [3, 6, 7], [0, 4, 2], [2, 4, 6], [1, 3, 5], [3, 7, 5]])
    return V, F


def node_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n)
    out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    return m, nt, out


def N(nt, kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items():
        try:
            setattr(n, k, v)
        except Exception:
            pass
    return n


def upgrade_render_mats(G):
    """Swap export materials' look for Cycles: translucent leaves, SSS-ish organics."""
    for key, trans in (('leaf', 0.30), ('org', 0.10), ('date', 0.0), ('root', 0.0)):
        m = G['mats'][key]
        nt = m.node_tree
        out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
        b = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
        vc = [n for n in nt.nodes if n.type == 'VERTEX_COLOR'][0]
        if key == 'root':
            hs = nt.nodes.new('ShaderNodeHueSaturation')
            hs.inputs['Value'].default_value = 0.62
            hs.inputs['Saturation'].default_value = 1.1
            nt.links.new(vc.outputs['Color'], hs.inputs['Color'])
            nt.links.new(hs.outputs['Color'], b.inputs['Base Color'])
        try:
            b.inputs['Specular IOR Level'].default_value = 0.35
            b.inputs['Sheen Weight'].default_value = 0.25 if key == 'leaf' else 0.0
            b.inputs['Sheen Roughness'].default_value = 0.5
        except Exception:
            pass
        if trans > 0:
            tr = nt.nodes.new('ShaderNodeBsdfTranslucent')
            hsv = nt.nodes.new('ShaderNodeHueSaturation')
            hsv.inputs['Saturation'].default_value = 0.9
            hsv.inputs['Value'].default_value = 1.05
            nt.links.new(vc.outputs['Color'], hsv.inputs['Color'])
            nt.links.new(hsv.outputs['Color'], tr.inputs['Color'])
            mx = nt.nodes.new('ShaderNodeMixShader')
            mx.inputs['Fac'].default_value = trans
            nt.links.new(b.outputs['BSDF'], mx.inputs[1])
            nt.links.new(tr.outputs['BSDF'], mx.inputs[2])
            nt.links.new(mx.outputs['Shader'], out.inputs['Surface'])


def world_night(scene, stars=1.0, horizon='#27386e', zenith='#030720'):
    w = bpy.data.worlds.new('Night')
    scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_WORLD':
            nt.nodes.remove(n)
    out = [n for n in nt.nodes if n.type == 'OUTPUT_WORLD'][0]
    tc = N(nt, 'ShaderNodeTexCoord')
    mp = N(nt, 'ShaderNodeVectorMath', operation='MULTIPLY_ADD')
    mp.inputs[1].default_value = (1, 1, 1)
    mp.inputs[2].default_value = (0, 0, 0)
    nt.links.new(tc.outputs['Object'], mp.inputs[0])
    sep2 = N(nt, 'ShaderNodeSeparateXYZ')
    nt.links.new(mp.outputs['Vector'], sep2.inputs['Vector'])
    ramp = N(nt, 'ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.38
    ramp.color_ramp.elements[0].color = srgb_rgba('#04060c')
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = srgb_rgba(zenith)
    e = ramp.color_ramp.elements.new(0.5)
    e.color = srgb_rgba(horizon)
    e2 = ramp.color_ramp.elements.new(0.62)
    e2.color = srgb_rgba('#15215a')
    e3 = ramp.color_ramp.elements.new(0.8)
    e3.color = srgb_rgba('#08123c')
    mr = N(nt, 'ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = -1
    mr.inputs['From Max'].default_value = 1
    nt.links.new(sep2.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], ramp.inputs['Fac'])
    # stars
    vor = N(nt, 'ShaderNodeTexVoronoi', voronoi_dimensions='3D', feature='F1')
    vor.inputs['Scale'].default_value = 140
    nt.links.new(mp.outputs['Vector'], vor.inputs['Vector'])
    sr = N(nt, 'ShaderNodeValToRGB')
    sr.color_ramp.elements[0].position = 0.0
    sr.color_ramp.elements[0].color = (1, 1, 1, 1)
    sr.color_ramp.elements[1].position = 0.16
    sr.color_ramp.elements[1].color = (0, 0, 0, 1)
    nt.links.new(vor.outputs['Distance'], sr.inputs['Fac'])
    vor2 = N(nt, 'ShaderNodeTexVoronoi', voronoi_dimensions='3D', feature='F1')
    vor2.inputs['Scale'].default_value = 140
    nt.links.new(mp.outputs['Vector'], vor2.inputs['Vector'])
    rr = N(nt, 'ShaderNodeMapRange')
    rr.inputs['From Min'].default_value = 0.9
    rr.inputs['From Max'].default_value = 1.0
    rr.clamp = True
    nt.links.new(vor2.outputs['Color'], N(nt, 'ShaderNodeSeparateColor').inputs['Color'])
    sc = [n for n in nt.nodes if n.type == 'SEPARATE_COLOR'][-1]
    nt.links.new(sc.outputs['Red'], rr.inputs['Value'])
    mulbr = N(nt, 'ShaderNodeMath', operation='MULTIPLY')
    nt.links.new(sr.outputs['Color'], mulbr.inputs[0])
    nt.links.new(rr.outputs['Result'], mulbr.inputs[1])
    # fade stars near horizon
    fade = N(nt, 'ShaderNodeMapRange')
    fade.inputs['From Min'].default_value = 0.02
    fade.inputs['From Max'].default_value = 0.35
    nt.links.new(sep2.outputs['Z'], fade.inputs['Value'])
    mul2 = N(nt, 'ShaderNodeMath', operation='MULTIPLY')
    nt.links.new(mulbr.outputs['Value'], mul2.inputs[0])
    nt.links.new(fade.outputs['Result'], mul2.inputs[1])
    mul3 = N(nt, 'ShaderNodeMath', operation='MULTIPLY')
    mul3.inputs[1].default_value = 40.0 * stars
    nt.links.new(mul2.outputs['Value'], mul3.inputs[0])
    starc = N(nt, 'ShaderNodeEmission')
    starc.inputs['Color'].default_value = (0.8, 0.88, 1.0, 1)
    nt.links.new(mul3.outputs['Value'], starc.inputs['Strength'])
    bg = N(nt, 'ShaderNodeBackground')
    bg.inputs['Strength'].default_value = 0.8
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    add = N(nt, 'ShaderNodeAddShader')
    nt.links.new(bg.outputs['Background'], add.inputs[0])
    nt.links.new(starc.outputs['Emission'], add.inputs[1])
    nt.links.new(add.outputs['Shader'], out.inputs['Surface'])


def mat_sand():
    m, nt, out = node_mat('Sand')
    b = N(nt, 'ShaderNodeBsdfPrincipled')
    tc = N(nt, 'ShaderNodeTexCoord')
    n1 = N(nt, 'ShaderNodeTexNoise')
    n1.inputs['Scale'].default_value = 3.0
    n2 = N(nt, 'ShaderNodeTexNoise')
    n2.inputs['Scale'].default_value = 60.0
    nt.links.new(tc.outputs['Object'], n1.inputs['Vector'])
    nt.links.new(tc.outputs['Object'], n2.inputs['Vector'])
    ramp = N(nt, 'ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = srgb_rgba('#463a27')
    ramp.color_ramp.elements[1].color = srgb_rgba('#85734f')
    nt.links.new(n1.outputs['Fac'], ramp.inputs['Fac'])
    mixc = N(nt, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    mixc.inputs['Factor'].default_value = 0.35
    nt.links.new(ramp.outputs['Color'], mixc.inputs['A'])
    nt.links.new(n2.outputs['Color'], mixc.inputs['B'])
    nt.links.new(mixc.outputs['Result'], b.inputs['Base Color'])
    bump = N(nt, 'ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.5
    bump.inputs['Distance'].default_value = 0.05
    nt.links.new(n2.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = 0.92
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    return m


def mat_strata(rim=False):
    m, nt, out = node_mat('Strata' if not rim else 'Rim')
    b = N(nt, 'ShaderNodeBsdfPrincipled')
    b.inputs['Roughness'].default_value = 0.95
    tc = N(nt, 'ShaderNodeTexCoord')
    sep = N(nt, 'ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], sep.inputs['Vector'])
    nz = N(nt, 'ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 0.9
    nz.inputs['Detail'].default_value = 3
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    # depth value with wobble
    wob = N(nt, 'ShaderNodeMath', operation='MULTIPLY_ADD')
    wob.inputs[1].default_value = 0.7
    nt.links.new(nz.outputs['Fac'], wob.inputs[0])
    wob.inputs[2].default_value = -0.35
    dsum = N(nt, 'ShaderNodeMath', operation='ADD')
    nt.links.new(sep.outputs['Z'], dsum.inputs[0])
    nt.links.new(wob.outputs['Value'], dsum.inputs[1])
    dep = N(nt, 'ShaderNodeMapRange')
    dep.inputs['From Min'].default_value = 0.0
    dep.inputs['From Max'].default_value = -8.0
    nt.links.new(dsum.outputs['Value'], dep.inputs['Value'])
    ramp = N(nt, 'ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    cols = [(0.0, '#9a8558'), (0.075, '#5e4430'), (0.31, '#6a4636'), (0.62, '#5f5a50'), (0.83, '#34332f')]
    ramp.color_ramp.elements[0].position = cols[0][0]
    ramp.color_ramp.elements[0].color = srgb_rgba(cols[0][1])
    ramp.color_ramp.elements[1].position = cols[1][0]
    ramp.color_ramp.elements[1].color = srgb_rgba(cols[1][1])
    for p, c in cols[2:]:
        e = ramp.color_ramp.elements.new(p)
        e.color = srgb_rgba(c)
    nt.links.new(dep.outputs['Result'], ramp.inputs['Fac'])
    fine = N(nt, 'ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value = 28
    fine.inputs['Detail'].default_value = 6
    nt.links.new(tc.outputs['Object'], fine.inputs['Vector'])
    peb = N(nt, 'ShaderNodeTexVoronoi', voronoi_dimensions='3D')
    peb.inputs['Scale'].default_value = 14
    nt.links.new(tc.outputs['Object'], peb.inputs['Vector'])
    pr = N(nt, 'ShaderNodeValToRGB')
    pr.color_ramp.elements[0].position = 0.12
    pr.color_ramp.elements[0].color = (0.55, 0.5, 0.45, 1)
    pr.color_ramp.elements[1].position = 0.2
    pr.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(peb.outputs['Distance'], pr.inputs['Fac'])
    m1 = N(nt, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    m1.inputs['Factor'].default_value = 0.5
    nt.links.new(ramp.outputs['Color'], m1.inputs['A'])
    nt.links.new(fine.outputs['Color'], m1.inputs['B'])
    m2 = N(nt, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    m2.inputs['Factor'].default_value = 0.5
    nt.links.new(m1.outputs['Result'], m2.inputs['A'])
    nt.links.new(pr.outputs['Color'], m2.inputs['B'])
    dk = N(nt, 'ShaderNodeMapRange')
    dk.inputs['From Min'].default_value = 0.0
    dk.inputs['From Max'].default_value = -8.0
    dk.inputs['To Min'].default_value = 1.0
    dk.inputs['To Max'].default_value = 0.45
    nt.links.new(sep.outputs['Z'], dk.inputs['Value'])
    m3 = N(nt, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    m3.inputs['Factor'].default_value = 1.0
    nt.links.new(m2.outputs['Result'], m3.inputs['A'])
    nt.links.new(dk.outputs['Result'], m3.inputs['B'])
    nt.links.new(m3.outputs['Result'], b.inputs['Base Color'])
    bump = N(nt, 'ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.6
    bump.inputs['Distance'].default_value = 0.08
    nt.links.new(fine.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    if rim:
        b.inputs['Base Color'].default_value = srgb_rgba('#b7a174')
        for l in list(b.inputs['Base Color'].links):
            nt.links.remove(l)
    return m


def mat_simple(name, hexcol, rough=0.5, emission=None, strength=1.0, **kw):
    m, nt, out = node_mat(name)
    if emission:
        e = N(nt, 'ShaderNodeEmission')
        e.inputs['Color'].default_value = srgb_rgba(emission)
        e.inputs['Strength'].default_value = strength
        e2 = N(nt, 'ShaderNodeEmission')
        e2.inputs['Color'].default_value = srgb_rgba(emission)
        e2.inputs['Strength'].default_value = strength
        gm = N(nt, 'ShaderNodeNewGeometry')
        mx = N(nt, 'ShaderNodeMixShader')
        nt.links.new(gm.outputs['Backfacing'], mx.inputs['Fac'])
        nt.links.new(e.outputs['Emission'], mx.inputs[1])
        nt.links.new(e2.outputs['Emission'], mx.inputs[2])
        nt.links.new(mx.outputs['Shader'], out.inputs['Surface'])
        return m
    b = N(nt, 'ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = srgb_rgba(hexcol)
    b.inputs['Roughness'].default_value = rough
    for k, v in kw.items():
        try:
            b.inputs[k].default_value = v
        except Exception:
            pass
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    return m


def mat_water():
    m, nt, out = node_mat('Water')
    b = N(nt, 'ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = srgb_rgba('#14485c')
    b.inputs['Roughness'].default_value = 0.12
    b.inputs['Transmission Weight'].default_value = 0.85
    b.inputs['IOR'].default_value = 1.33
    b.inputs['Emission Color'].default_value = srgb_rgba('#3aa8cc')
    b.inputs['Emission Strength'].default_value = 0.05
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    return m


def build_env(G):
    ENV = {}
    scene = bpy.context.scene
    world_night(scene)
    coll = get_coll('ENV')
    # ---- ground (dunes) : y in [-2.5, 120], x in [-120,120]
    rng = np.random.default_rng(5)
    nx, ny = 241, 140
    xs = np.linspace(-120, 120, nx)
    ys = np.linspace(-2.5, 130, ny)
    X, Y = np.meshgrid(xs, ys)
    # distance from box footprint (x +-9, y -2.5..4.5)
    dxb = np.maximum(np.abs(X) - 9.0, 0)
    dyb = np.maximum(Y - 4.5, 0)
    dist = np.hypot(dxb, dyb)
    amp = smoothstep(2.0, 28.0, dist)
    h = (3.2 * np.sin(X * 0.045 + 0.6 * np.sin(Y * 0.03)) * np.cos(Y * 0.035 + 1.3) + 2.0 * np.sin(X * 0.09 + Y * 0.07 + 2.0)
         + 0.8 * np.sin(X * 0.21 - Y * 0.17) + 0.18 * np.sin(Y * 1.7 + 0.8 * np.sin(X * 0.4)) + 5.0 * smoothstep(40, 100, Y))
    h = h * amp
    Z = h
    Vg = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i = np.arange(ny - 1)[:, None]
    j = np.arange(nx - 1)[None, :]
    a = i * nx + j
    Fg = np.concatenate([np.stack([a, a + 1, a + nx], -1).reshape(-1, 3), np.stack([a + 1, a + nx + 1, a + nx], -1).reshape(-1, 3)])
    sand = mat_sand()
    ENV['ground'] = make_mesh('Ground', Vg, Fg, {}, None, sand, coll='ENV')
    # front sand (poster only): covers the open front so the START view sees plain dunes
    ysf = np.linspace(-140, -2.5, 100)
    Xf, Yf = np.meshgrid(xs, ysf)
    distf = np.hypot(np.maximum(np.abs(Xf) - 9.0, 0), -2.5 - Yf)
    hf = (3.2 * np.sin(Xf * 0.045 + 0.6 * np.sin(Yf * 0.03)) * np.cos(Yf * 0.035 + 1.3) + 2.0 * np.sin(Xf * 0.09 + Yf * 0.07 + 2.0)
          + 0.8 * np.sin(Xf * 0.21 - Yf * 0.17) + 0.18 * np.sin(Yf * 1.7 + 0.8 * np.sin(Xf * 0.4))) * smoothstep(2.0, 28.0, distf)
    Vf = np.stack([Xf, Yf, hf], -1).reshape(-1, 3)
    i2 = np.arange(len(ysf) - 1)[:, None]
    j2 = np.arange(nx - 1)[None, :]
    a2 = i2 * nx + j2
    Ff = np.concatenate([np.stack([a2, a2 + 1, a2 + nx], -1).reshape(-1, 3), np.stack([a2 + 1, a2 + nx + 1, a2 + nx], -1).reshape(-1, 3)])
    ENV['frontsand'] = make_mesh('FrontSand', Vf, Ff, {}, None, sand, coll='ENV')
    # ---- soil cut-away cavity (inside faces) x +-9, y -2.5..4.5, z -8..0
    M_str = mat_strata()
    walls = []
    # back wall, left, right, floor, ceiling (underside of ground) as quads facing inside
    def quad(p0, p1, p2, p3):
        return np.array([p0, p1, p2, p3]), np.array([[0, 1, 2], [0, 2, 3]])
    bx, by0, by1, bz = 9.0, -2.5, 4.5, -8.0
    parts = [quad((-bx, by1, bz), (bx, by1, bz), (bx, by1, 0), (-bx, by1, 0)),
             quad((-bx, by0, bz), (-bx, by1, bz), (-bx, by1, 0), (-bx, by0, 0)),
             quad((bx, by1, bz), (bx, by0, bz), (bx, by0, 0), (bx, by1, 0)),
             quad((-bx, by0, bz), (bx, by0, bz), (bx, by1, bz), (-bx, by1, bz)),
             quad((-bx, by0, -0.001), (-bx, by1, -0.001), (bx, by1, -0.001), (bx, by0, -0.001))]
    mbw = MB(('Col',))
    for V, F in parts:
        mbw.add(V, F)
    Vw, Fw, _ = mbw.build()
    ENV['cavity'] = make_mesh('Cavity', Vw, Fw, {}, None, M_str, coll='ENV', smooth=False)
    # cut rim (lighter) around the open front
    M_rim = mat_simple('Rim', '#b9a577', 0.9)
    rimb = MB(('Col',))
    t = 0.16
    for lo, hi in (((-bx - 0.3, by0 - t, -bz_ if False else -8.0 - 0.3), (-bx + 0.0, by0, 0.0)),
                   ((bx, by0 - t, -8.3), (bx + 0.3, by0, 0.0)),
                   ((-bx, by0 - t, -8.3), (bx, by0, -8.0))):
        rimb.add(*cuboid(lo, hi))
    Vr, Fr, _ = rimb.build()
    ENV['rim'] = make_mesh('Rim', Vr, Fr, {}, None, M_rim, coll='ENV', smooth=False)
    # sand top lip over the front edge (box top continues to the ground)
    lip = cuboid((-bx - 0.3, by0 - 0.16, -0.5), (bx + 0.3, by0, 0.02))
    ENV['lip'] = make_mesh('Lip', lip[0], lip[1], {}, None, M_rim, coll='ENV', smooth=False)
    # ---- water band
    wv = cuboid((-bx, by0, -8.0), (bx, by1, -6.8))
    ENV['water'] = make_mesh('Water', wv[0], wv[1], {}, None, mat_water(), coll='ENV', smooth=False)
    # ---- moon: flat emissive crescent (outer disc minus offset disc), built in a camera-facing local frame
    def crescent(R=5.0, rb=4.6, off=(2.6, 0.8), N=72):
        ang = np.linspace(0, 2 * np.pi, 4000, endpoint=False)
        A = np.stack([R * np.cos(ang), R * np.sin(ang)], 1)
        out_b = np.linalg.norm(A - np.array(off), axis=1) > rb
        idx = np.where(out_b)[0]
        # contiguous arc (handle wrap)
        gaps = np.where(np.diff(idx) > 1)[0]
        if len(gaps):
            k = gaps[0] + 1
            idx = np.concatenate([idx[k:], idx[:k]])
        O = A[idx]
        angb = np.linspace(0, 2 * np.pi, 4000, endpoint=False)
        B = np.array(off) + rb * np.stack([np.cos(angb), np.sin(angb)], 1)
        inB = np.linalg.norm(B, axis=1) < R
        jb = np.where(inB)[0]
        gaps = np.where(np.diff(jb) > 1)[0]
        if len(gaps):
            k = gaps[0] + 1
            jb = np.concatenate([jb[k:], jb[:k]])
        I = B[jb]
        if np.linalg.norm(I[0] - O[0]) > np.linalg.norm(I[-1] - O[0]):
            I = I[::-1]
        def rs(P):
            t = np.linspace(0, len(P) - 1, N)
            return np.stack([np.interp(t, np.arange(len(P)), P[:, 0]), np.interp(t, np.arange(len(P)), P[:, 1])], 1)
        O, I = rs(O), rs(I)
        V = np.concatenate([O, I])
        V3 = np.stack([V[:, 0], np.zeros(len(V)), V[:, 1]], 1)
        F = []
        for i in range(N - 1):
            F += [[i, i + 1, N + i + 1], [i, N + i + 1, N + i]]
        return V3, np.array(F)
    cv, cf = crescent()
    moonmat = mat_simple('MoonMat', '#f4ecd2', emission='#f8f0d6', strength=7.0)
    moon = make_mesh('Moon', cv, cf, {}, None, moonmat, coll='ENV', smooth=False)
    ENV['moon'] = moon
    ENV['moon_c'] = cv.mean(0)
    # soft halo (camera facing disc, radial gradient emission)
    hm, hnt, hout = node_mat('MoonHalo')
    hc = N(hnt, 'ShaderNodeTexCoord')
    hmp = N(hnt, 'ShaderNodeMapping')
    hmp.inputs['Location'].default_value = (-1.0, -1.0, 0)
    hmp.inputs['Scale'].default_value = (2, 2, 2)
    hnt.links.new(hc.outputs['UV'], hmp.inputs['Vector'])
    hg = N(hnt, 'ShaderNodeTexGradient', gradient_type='QUADRATIC_SPHERE')
    hnt.links.new(hmp.outputs['Vector'], hg.inputs['Vector'])
    hr = N(hnt, 'ShaderNodeMapRange')
    hr.inputs['From Min'].default_value = 0.3
    hr.inputs['From Max'].default_value = 1.0
    hr.interpolation_type = 'SMOOTHSTEP'
    hr.inputs['To Min'].default_value = 0.0
    hr.inputs['To Max'].default_value = 1.0
    hr.clamp = True
    hnt.links.new(hg.outputs['Fac'], hr.inputs['Value'])
    he = N(hnt, 'ShaderNodeEmission')
    he.inputs['Color'].default_value = srgb_rgba('#8fa8e8')
    hmul = N(hnt, 'ShaderNodeMath', operation='MULTIPLY')
    hmul.inputs[1].default_value = 0.55
    hnt.links.new(hr.outputs['Result'], hmul.inputs[0])
    hnt.links.new(hmul.outputs['Value'], he.inputs['Strength'])
    ht = N(hnt, 'ShaderNodeBsdfTransparent')
    hmix = N(hnt, 'ShaderNodeMixShader')
    hnt.links.new(hr.outputs['Result'], hmix.inputs['Fac'])
    hnt.links.new(ht.outputs['BSDF'], hmix.inputs[1])
    hnt.links.new(he.outputs['Emission'], hmix.inputs[2])
    hnt.links.new(hmix.outputs['Shader'], hout.inputs['Surface'])
    bpy.ops.mesh.primitive_plane_add(size=60.0, location=(0, 0, 0))
    halo = bpy.context.active_object
    halo.name = 'MoonHalo'
    halo.rotation_euler = (math.pi / 2, 0, 0)  # plane normal along -Y/+Y (faces camera in local frame)
    bpy.ops.object.transform_apply(rotation=True)
    halo.data.materials.append(hm)
    halo.visible_shadow = False
    halo.visible_glossy = False
    for c in halo.users_collection:
        c.objects.unlink(halo)
    coll.objects.link(halo)
    ENV['halo'] = halo
    # ---- lights
    def mklight(name, kind, loc, energy, color, size=None, rot=None):
        ld = bpy.data.lights.new(name, kind)
        ld.energy = energy
        ld.color = color
        if kind == 'AREA' and size:
            ld.size = size[0]
            ld.size_y = size[1]
            ld.shape = 'RECTANGLE'
        if kind == 'SUN':
            ld.angle = math.radians(2.0)
        ob = bpy.data.objects.new(name, ld)
        ob.location = loc
        coll.objects.link(ob)
        if rot is not None:
            ob.rotation_euler = rot
        return ob
    to_light = norm(np.array([-0.55, 0.62, 0.56]))
    q = Vector((-to_light).tolist()).to_track_quat('-Z', 'Y')
    sun = mklight('MoonSun', 'SUN', (0, 0, 30), 2.6, (0.58, 0.72, 1.0))
    sun.rotation_euler = q.to_euler()
    ENV['sun'] = sun
    gold = mklight('NurLight', 'AREA', (0, 0.5, 16.5), 1500, (1.0, 0.87, 0.68), size=(7, 7), rot=(0, 0, 0))
    ENV['gold'] = gold
    fill = mklight('SoilFill', 'AREA', (0, -2.3, -3.0), 2200, (1.0, 0.68, 0.38), size=(14, 6), rot=(math.radians(-90), 0, 0))
    fill.rotation_euler = (math.radians(-90), 0, 0)  # area light points along -Z local; rotate to shine toward +Y
    fill.rotation_euler = Vector((0, 1, 0)).to_track_quat('-Z', 'Y').to_euler()
    ENV['fill'] = fill
    rimlight = mklight('CrownRim', 'AREA', (-16, 10, 15), 1500, (0.5, 0.65, 1.0), size=(8, 8))
    rimlight.rotation_euler = Vector((16, -10, -9)).to_track_quat('-Z', 'Y').to_euler()
    ENV['rim_light'] = rimlight
    acc = mklight('GoldAccent', 'POINT', (1.2, -6.0, 8.8), 450, (1.0, 0.68, 0.32))
    acc.data.shadow_soft_size = 0.8
    ENV['accent'] = acc
    # ---- far palms (shared mesh)
    G['obj']['PalmFar'].hide_render = True
    for k, f in enumerate(G['far']):
        ob = bpy.data.objects.new('FarPalm%d' % k, G['obj']['PalmFar'].data)
        pb = three2blender(np.array(f['pos'], float))
        ob.location = Vector(pb.tolist())
        ob.rotation_euler = (0, 0, f['yaw'])
        ob.scale = (f['s'],) * 3
        ob.visible_shadow = False
        coll.objects.link(ob)
        ENV.setdefault('far', []).append(ob)
    return ENV


# ----------------------------------------------------------------------------- render states
def smooth01(x):
    return smoothstep(0, 1, x)


def make_render_extras(G):
    """Render-only merged instance meshes (armour, blossoms, dates) + truncated root meshes are created lazily."""
    X = {}
    coll = get_coll('RENDER')
    Mo = G['mats']['org']
    Md = G['mats']['date']
    rng = np.random.default_rng(99)
    # armour
    Vb, Fb, Cb = G['geo']['Armor']
    tfs = [M for M, o in G['armor']]

    def jit(i, c):
        c = c.copy()
        c[:, :3] *= 0.85 + 0.3 * rng.random()
        return c
    V, F, C = inst_buf((Vb, Fb, Cb), tfs, jit)
    X['armor'] = make_mesh('R_Armor', V, F, {'Col': C}, None, Mo, coll='RENDER')
    # blossoms
    Vb, Fb, Cb = G['geo']['Blossom']
    allb = [M for u in G['flowers'] for M in u['blossoms']]
    V, F, C = inst_buf((Vb, Fb, Cb), allb)
    X['blossom'] = make_mesh('R_Blossom', V, F, {'Col': C}, None, Mo, coll='RENDER')
    # dates (ripe brown)
    Vb, Fb, Cb = G['geo']['DateFruit']
    allt = [M for b in G['bunches'] for M in b['dates']]
    ripe = [hexc('#4a2412'), hexc('#5c2d16'), hexc('#6b3319'), hexc('#3d1d0f')]

    def dcol(i, c):
        c = c.copy()
        rc = ripe[i % 4] * (0.8 + 0.5 * rng.random())
        c[:, :3] = c[:, :3] / 0.85 * rc
        return c
    V, F, C = inst_buf((Vb, Fb, Cb), allt, dcol)
    X['dates'] = make_mesh('R_Dates', V, F, {'Col': C}, None, Md, coll='RENDER')
    return X


def root_trunc(buf, P):
    V, F, A = buf
    grow = A['_grow']
    axis = np.repeat(V.reshape(-1, ROOT_SIDES, 3).mean(1), ROOT_SIDES, 0)
    k = smoothstep(0.0, 0.02, P - grow)[:, None]
    Vn = axis + (V - axis) * k
    keep = (k[F][..., 0] > 0).any(1)
    return Vn, F[keep], {kk: vv for kk, vv in A.items()}


def set_state(G, X, state):
    """state: 'start' or 'full'. Toggles visibility / poses of the Blender objects for rendering."""
    full = state == 'full'
    O = G['obj']
    for nm, ob in O.items():
        if nm.startswith('NewFrond_'):
            ob.hide_render = False
            ob.data.shape_keys.key_blocks['Spear'].value = 0.0 if full else 1.0
            s = 1.0 if full else 0.34
            ob.scale = (s, s, s)
        elif nm.startswith('DryFrond_'):
            ob.hide_render = full
        elif nm.startswith(('Spathe_', 'Strands_', 'Stalk_', 'BunchStrands_')) or nm in ('Blossom', 'DateFruit', 'Armor'):
            ob.hide_render = True  # base meshes / bunches handled below
        elif nm.startswith('Root_'):
            ob.hide_render = True
    for nm in ('Stalk_', 'BunchStrands_'):
        for j in range(8):
            O['%s%d' % (nm, j)].hide_render = not full
    for i, u in enumerate(G['flowers']):
        for hn in ('L', 'R'):
            ob = O['Spathe_%d_%s' % (i, hn)]
            ob.hide_render = not full
            ob.rotation_mode = 'AXIS_ANGLE'
            ax = u['axL'] if hn == 'L' else u['axR']
            ob.rotation_axis_angle = (u['angle'] if full else 0.0, float(ax[0]), float(ax[1]), float(ax[2]))
        O['Strands_%d' % i].hide_render = not full
    X['armor'].hide_render = not full
    X['blossom'].hide_render = not full
    X['dates'].hide_render = not full
    # roots
    P = {'quran': 1.0, 'kitap': 1.0, 'kitap2': 1.0, 'rnk': 1.0} if full else {'quran': 0.07, 'kitap': 0.05, 'kitap2': 0.04, 'rnk': 0.03}
    for key, r in G['roots'].items():
        old = X.get('root_' + key)
        if old is not None:
            bpy.data.objects.remove(old)
        V, F, A = root_trunc(r['buf'], P[key])
        X['root_' + key] = make_mesh('R_Root_' + key, V, F, A, None, G['mats']['root'], coll='RENDER')
    ENVs = X.get('env')
    if ENVs:
        ENVs['frontsand'].hide_render = full
        for k_ in ('lip', 'rim', 'water', 'cavity'):
            ENVs[k_].hide_render = not full
        ENVs['accent'].data.energy = 450 if full else 220
        ENVs['gold'].data.energy = 2100 if full else 650
    # goldstars etc. not rendered


def setup_cycles(W, H, samples, path, fmt='PNG', quality=82):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    cy = sc.cycles
    cy.device = 'CPU'
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.02
    cy.use_denoising = True
    try:
        cy.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    cy.max_bounces = 6
    cy.diffuse_bounces = 3
    cy.glossy_bounces = 3
    cy.transmission_bounces = 4
    cy.transparent_max_bounces = 6
    cy.sample_clamp_indirect = 8
    cy.use_light_tree = True
    sc.render.threads_mode = 'AUTO'
    sc.render.resolution_x = W
    sc.render.resolution_y = H
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.exposure = 0.0
    sc.render.filepath = path
    sc.render.image_settings.file_format = fmt
    if fmt == 'JPEG':
        sc.render.image_settings.quality = quality
    sc.render.film_transparent = False


def set_camera(pos3, tgt3, lens=35.0, sensor_h=None, fit='AUTO'):
    sc = bpy.context.scene
    cam = sc.camera
    if cam is None:
        cd = bpy.data.cameras.new('Cam')
        cam = bpy.data.objects.new('Cam', cd)
        get_coll('ENV').objects.link(cam)
        sc.camera = cam
    cam.data.lens = lens
    cam.data.sensor_fit = fit
    cam.data.sensor_width = 36.0
    cam.data.clip_start = 0.1
    cam.data.clip_end = 1000
    p = Vector(three2blender(np.array(pos3, float)).tolist())
    t = Vector(three2blender(np.array(tgt3, float)).tolist())
    cam.location = p
    cam.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler()
    return cam


SHOTS = {
    # name: (W, H, cam pos (three), target (three), lens, state, fit)
    'crown': (640, 400, (4.5, 10.4, 11.0), (0, 10.0, 0), 35, 'full'),
    'crown_start': (640, 400, (4.5, 10.8, 13.5), (0, 9.6, 0), 35, 'start'),
    'full': (480, 600, (5.0, 2.6, 30.0), (0, 2.4, 0), 30, 'full'),
    'roots': (640, 400, (0.0, -3.4, 22.0), (0, -3.6, 0), 35, 'full'),
    'trunk': (480, 600, (2.5, 4.5, 6.5), (0, 4.5, 0), 35, 'full'),
    'dates': (640, 400, (3.5, 8.2, 6.0), (0, 8.4, 0), 40, 'full'),
    'crown_side': (800, 500, (12.5, 8.4, 4.0), (0, 8.2, 0), 35, 'full'),
    'crown_front': (800, 500, (0.0, 8.8, 14.5), (0, 8.2, 0), 35, 'full'),
    'base': (800, 500, (2.2, 0.9, 4.8), (0, 0.1, 0), 40, 'full'),
    'rootcut': (800, 500, (2.0, -1.0, 7.5), (0, -0.9, 0), 35, 'full'),
    'base_start': (800, 500, (2.4, 1.2, 6.0), (0, 0.6, 0), 35, 'start'),
}
POSTERS = {
    'poster.jpg': (1600, 1000, (-2.5, 7.8, 26.4), (-5.4, 7.0, 0), 35, 'start'),
    'goal.jpg': (1200, 1500, (5.0, 2.6, 30.0), (0, 2.4, 0), 30, 'full'),
}


def place_moon(ENV, cam_pos3, tgt3, yaw_deg, pitch_deg, dist=170.0, scale=1.05):
    f = norm(np.array(tgt3, float) - np.array(cam_pos3, float))
    yaw = math.atan2(f[0], -f[2]) + math.radians(yaw_deg)
    pitch = math.asin(f[1]) + math.radians(pitch_deg)
    dirv = np.array([math.sin(yaw) * math.cos(pitch), math.sin(pitch), -math.cos(yaw) * math.cos(pitch)])
    pos = np.array(cam_pos3, float) + dirv * dist
    pb = Vector(three2blender(pos).tolist())
    db = Vector(three2blender(dirv).tolist())
    rot = db.to_track_quat('Y', 'Z').to_euler()
    for key, s in (('moon', scale), ('halo', scale)):
        ob = ENV[key]
        ob.location = pb + (db * 3.0 + (rot.to_matrix() @ Vector((float(ENV['moon_c'][0]), float(ENV['moon_c'][1]), float(ENV['moon_c'][2]))) * s) if key == 'halo' else Vector((0, 0, 0)))
        ob.rotation_euler = rot
        ob.scale = (s, s, s)


def render_shot(G, X, name, spec, samples, out_path, fmt='PNG'):
    W, H, cp, ct, lens, state = spec
    set_state(G, X, state)
    # new fronds / fill for state
    setup_cycles(W, H, samples, out_path, fmt)
    portrait = H > W
    set_camera(cp, ct, lens, fit='VERTICAL' if portrait else 'AUTO')
    place_moon(X['env'], cp, ct, -16 if not portrait else -8, 12 if not portrait else 18)
    if portrait:
        bpy.context.scene.camera.data.sensor_height = 24.0
        bpy.context.scene.camera.data.sensor_fit = 'VERTICAL'
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    log('rendered %s %dx%d @%d spp in %.1fs' % (name, W, H, samples, time.time() - t0))


# ============================================================================= main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview', action='store_true', help='quick review renders (preview_*.png)')
    ap.add_argument('--posters', action='store_true', help='final Cycles posters (poster.jpg, goal.jpg)')
    ap.add_argument('--no-export', action='store_true', help='skip glb/json export')
    ap.add_argument('--only', default='', help='comma list of preview names')
    ap.add_argument('--samples', type=int, default=0)
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    args = ap.parse_args(argv)
    clear_scene()
    G = build_assets(args)
    log('bounds', three_bounds_check(G))
    J = build_json(G)
    if not args.no_export:
        os.makedirs(ASSETS, exist_ok=True)
        gp = os.path.join(ASSETS, 'palm.glb')
        export_glb(G, gp)
        raw = os.path.getsize(gp)
        pack_glb(gp)
        log('glb raw %.2f MB -> packed %.2f MB' % (raw / 1e6, os.path.getsize(gp) / 1e6))
        with open(os.path.join(ASSETS, 'palm.json'), 'w') as fh:
            json.dump(J, fh, separators=(',', ':'))
        rep, gj = verify_glb(gp, J, G)
        log('GLB report', json.dumps({k: v for k, v in rep.items() if k != 'attributes'}, indent=1))
        assert rep['tri_total_with_instances'] <= 420000, ('triangle budget', rep['tri_total_with_instances'])
        assert rep['size'] <= 6 * 1024 * 1024, ('glb size', rep['size'])
        log('palm.glb %.2f MB, palm.json %.2f MB' % (os.path.getsize(gp) / 1e6, os.path.getsize(os.path.join(ASSETS, 'palm.json')) / 1e6))
    if args.preview or args.posters:
        upgrade_render_mats(G)
        ENV = build_env(G)
        X = make_render_extras(G)
        X['env'] = ENV
        if args.preview:
            names = [n for n in args.only.split(',') if n] or list(SHOTS)
            for n in names:
                render_shot(G, X, n, SHOTS[n], args.samples or 20, os.path.join(HERE, 'preview_%s.png' % n))
        if args.posters:
            for n, spec in POSTERS.items():
                render_shot(G, X, n, spec, args.samples or 96, os.path.join(ASSETS, n), 'JPEG')
    log('done')


if __name__ == '__main__':
    main()
