# The horses: source strides -> the film's painted horse.   FILM=<raw data> python -I tools/bake/horse.py [gallop walk stand]
# writes assets/horse_<clip>.bin (lod 0) and assets/horse_<clip>1.bin (lod 1). Page space: x = the animal's left, y up, z forward, metres.
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy  # noqa: F401
import numpy as np
from mathutils.kdtree import KDTree
from horse_mesh import (Skin, adjacency, decimate, geodesic, kabsch, loop_subdivide, normals, smooth, tris, unit, weld)
import horse_parts as parts_
import vat

FILM = os.environ.get('FILM', '/tmp/claude-0/s/119005353815/scratchpad/film106')
ASSETS = os.path.join(HERE, '..', '..', 'assets'); CACHE = os.path.join(ASSETS, 'cache'); os.makedirs(CACHE, exist_ok=True)
X, Y, Z = np.eye(3); TAU = 2 * np.pi
TARGET = {0: 17000, 1: 3600}

# places on the animal in the first phase of the source (metres, page axes, before the stylisation): picked on orthographic drawings
MARKS = {
    'gallop': dict(eyeL=(0.096, 1.668, 1.198), eyeR=(-0.096, 1.668, 1.198), poll=(0, 1.80, 1.00), muzzle=(0, 1.47, 1.515), nosL=(0.045, 1.505, 1.49), nosR=(-0.045, 1.505, 1.49),
                   lipC=(0, 1.425, 1.495), lipL=(0.06, 1.445, 1.39), lipR=(-0.06, 1.445, 1.39), earL=(0.14, 1.77, 0.90), earR=(-0.14, 1.77, 0.90),
                   withers=(0, 1.62, 0.17), chest=(0, 1.07, 0.60), pollTop=(0, 1.80, 0.95), throat=(0, 1.40, 1.02), tail=(0, 1.45, -1.66), dock=(0, 1.52, -0.86)),
    'walk': dict(eyeL=(0.018, 1.668, 1.253), eyeR=(-0.165, 1.668, 1.253), poll=(-0.075, 1.875, 1.11), muzzle=(-0.075, 1.375, 1.47), nosL=(-0.025, 1.40, 1.45), nosR=(-0.125, 1.40, 1.45),
                 lipC=(-0.075, 1.315, 1.445), lipL=(-0.02, 1.34, 1.36), lipR=(-0.13, 1.34, 1.36), earL=(0.015, 1.975, 1.20), earR=(-0.163, 1.975, 1.20),
                 withers=(0, 1.53, 0.24), chest=(0, 1.02, 0.76), pollTop=(-0.075, 1.89, 1.08), throat=(-0.07, 1.47, 1.07), tail=(0, 0.83, -0.99), dock=(0, 1.45, -0.68)),
}

def source(clip):
    """V[ph, n, 3] page space (still unstyled), welded triangles"""
    if clip == 'gallop':
        g = np.load(FILM + '/cache/act/gallop.npz'); V = g['V'].astype(np.float64)
        return np.stack([-V[..., 0], V[..., 2], V[..., 1]], -1), tris(g['li'], g['lt'])
    w = np.load(FILM + '/cache/walk_src.npz'); V = w['V'][1:33:2].astype(np.float64) * 0.1
    V = np.stack([V[..., 0], V[..., 2], -V[..., 1]], -1); V, t = weld(V, tris(w['li'], w['lt']), 1e-4)
    return loop_subdivide(V, t)

def snap(V0, p, pool=None):
    idx = np.arange(len(V0)) if pool is None else pool
    return int(idx[np.argmin(((V0[idx] - p) ** 2).sum(1))])

def style(clip):
    """the approved stylisation (shorter legs, fuller body, bigger head, quieter bounce, hooves on the ground) and everything known about each vertex"""
    V, tri = source(clip); nph, n = V.shape[:2]; marks = MARKS[clip]; V0 = V[0].copy(); adj = adjacency(tri, n)
    L = {k: snap(V0, np.array(v, float)) for k, v in marks.items()}
    # legs: the four hooves are the lowest clusters over the whole cycle; front/back by z in the mean pose, left/right by x
    low = V[..., 1].min(0); M = V.mean(0)
    sole = np.where(low < np.percentile(low, 6))[0]
    seeds = [sole[((M[sole, 2] > 0) == fr) & ((M[sole, 0] > 0) == left) & (np.abs(M[sole, 2]) > 0.2)] for fr, left in ((True, True), (True, False), (False, True), (False, False))]
    seeds = [s[V0[s, 1] < V0[s, 1].min() + 0.045] for s in seeds]
    G = np.stack([geodesic(V0, adj, s) for s in seeds]); geo = G.min(0); leg = G.argmin(0)
    # ---- neck and head parameter: between the base line (withers - chest) and the poll line (behind the ears - throat)
    def line(a, b, towards):
        d = (b - a)[[2, 1]]; nn = unit(np.array([-d[1], d[0]]));  nn = nn if nn @ towards > 0 else -nn
        return lambda P: (P[:, [2, 1]] - a[[2, 1]]) @ nn
    dB = line(V0[L['withers']], V0[L['chest']], np.array([1.0, 0.5]))(V0)
    dP = line(np.array(marks['pollTop'], float), np.array(marks['throat'], float), np.array([-1.0, 0.2]))(V0)
    s = np.clip(dB / np.maximum(dB + dP, 1e-4), 0, 1); s[dB <= 0] = 0; s[(dP <= 0) & (dB > 0.15)] = 1
    s *= smooth(0.62, 0.95, geo)
    st, nb = adj; e0 = np.repeat(np.arange(n), np.diff(st)); deg = np.maximum(np.diff(st), 1)
    for _ in range(30):                                     # no creases where the lines cut the skin
        s = np.where((dP <= -0.02) & (dB > 0.15), 1.0, 0.5 * s + 0.5 * np.bincount(e0, s[nb], n) / deg)
    # ---- ears by distance from their tips
    geoE = [geodesic(V0, adj, [L[k]], 0.6) for k in ('earL', 'earR')]; earW = smooth(0.165, 0.105, np.minimum(*geoE)); side = (geoE[1] < geoE[0]).astype(float)
    # ---- tail by distance from its tip
    geoT = geodesic(V0, adj, [L['tail']]); Tlen = np.linalg.norm(V0[L['tail']] - V0[L['dock']]) * 1.02
    tail = (geoT < Tlen) & (V0[:, 2] < V0[L['dock'], 2] + 0.06)
    # ---- stylise
    W = V.copy()
    if clip == 'gallop': W[..., 1] -= (np.maximum(V[..., 1].min(1) - 0.02, 0) * 0.62)[:, None]
    else: W[..., 1] -= V[..., 1].min((1,))[:, None]
    y = W[..., 1]; W[..., 1] = np.where(y < 0.95, y * 0.82, y - 0.171)
    legw = 1 - smooth(0.55, 0.95, M[:, 1]); neckw = smooth(0.05, 0.6, s)
    N = np.stack([normals(v, tri) for v in W]); W += N * ((0.012 * legw + 0.02 * (1 - legw) * (1 - neckw)) * (1 - earW))[None, :, None]
    head = smooth(0.07, -0.05, dP) * (dB > 0.15)
    head = np.maximum(head, earW)
    for p in range(nph):
        piv = W[p, L['poll']] * 0.6 + W[p, snap(V0, np.array(marks['throat'], float))] * 0.4
        W[p] += (W[p] - piv) * (head * 0.26)[:, None]
    # the source's own ears are pressed down to their roots: painted leaves stand in their place
    for p in range(nph):
        for k in (0, 1):
            e = np.where((earW > 0) & (side == k))[0]; base = W[p, e[(earW[e] > 0.3) & (earW[e] < 0.7)]].mean(0); W[p, e] += (base - W[p, e]) * (earW[e] * 0.9)[:, None]
    # hooves that carry weight stand exactly on the ground
    hoofv = [np.where(G[k] < 0.09)[0] for k in range(4)]
    for p in range(nph):
        shift = np.zeros(4)
        for k in range(4):
            m = W[p, hoofv[k], 1].min(); shift[k] = -m if m < 0 else -m * smooth(0.085, 0.045, m)
        wl = smooth(0.8, 0.3, G) ; wl /= np.maximum(wl.sum(0), 1)
        W[p, :, 1] += (shift[:, None] * wl).sum(0)
    return dict(clip=clip, V=W, tri=tri, adj=adj, L=L, G=G, geo=geo, leg=leg, s=s, dP=dP, earW=earW, side=side, head=head, tail=tail, geoT=geoT, Tlen=Tlen, hoofv=hoofv, raw0=V0)

def make_stand(w):
    """four-square from the walk: each leg from the frame where it is upright and loaded, blended into the mean body; 8 breaths"""
    V, G, n = w['V'], w['G'], w['V'].shape[1]; M = V.mean(0); P = M.copy(); tri = w['tri']
    # the walk's head sways sideways and its spine too: the still horse is straight
    nose = M[w['L']['muzzle'], 0]; P[:, 0] -= nose * np.clip(w['s'] * 1.2, 0, 1)
    wl = [smooth(0.95, 0.55, G[k]) for k in range(4)]; feet = []
    for k in range(4):
        hv = w['hoofv'][k]; root = np.where((G[k] > 0.72) & (G[k] < 0.95) & (M[:, 1] > 0.55) & (M[:, 1] < 1.05) & ((M[:, 0] > 0) == (k % 2 == 0)) & ((M[:, 2] > 0) == (k < 2)))[0]
        hz = np.array([V[p, hv].mean(0) - V[p, root].mean(0) for p in range(len(V))]); ly = V[:, hv, 1].min(1)
        cand = np.where(ly < 0.012)[0]; f = cand[np.argmin(np.abs(hz[cand, 2] - hz[:, 2].mean()))]
        shift = (M[root] - V[f, root]).mean(0)
        P += wl[k][:, None] * (V[f] + shift - M); feet.append((f, root))
    # square: pairs share their place; the leg leans from its root
    feetpos = [P[w['hoofv'][k]].mean(0) for k in range(4)]
    for k in range(4):
        root = feet[k][1]; ry = P[root, 1].mean(); want = feetpos[k].copy()
        want[2] = (feetpos[k][2] + feetpos[k ^ 1][2]) / 2 + (0.0 if k < 2 else -0.02) + (0.012 if k % 2 == 0 else -0.012)
        want[0] = (1 if k % 2 == 0 else -1) * (abs(feetpos[k][0]) + abs(feetpos[k ^ 1][0])) / 2
        depth = np.clip((ry - P[:, 1]) / (ry - 0.05), 0, 1) * wl[k]
        P += depth[:, None] * (want - feetpos[k]) * np.array([1, 0, 1])
    for k in range(4):                                       # soles on the ground
        m = P[w['hoofv'][k], 1].min(); P[:, 1] -= m * smooth(0.8, 0.3, G[k])
    out = []; chest = np.exp(-(((M[:, 2] - 0.15) / 0.38) ** 2) - ((M[:, 1] - 1.05) / 0.4) ** 2) * smooth(0.6, 1.0, w['geo']) * (1 - w['s'])
    nose_y = w['s']
    for i in range(8):
        br = np.sin(TAU * i / 8); Q = P.copy()
        Q[:, 0] += P[:, 0] * chest * 0.045 * br; Q[:, 1] += (P[:, 1] - 1.12) * chest * 0.022 * br + 0.008 * br * smooth(0.2, 1, nose_y)
        out.append(Q)
    st = dict(w); st.update(clip='stand', V=np.array(out))
    return st

def recentre(d):
    """origin on the ground under the saddle; the seat is found from the withers"""
    V, L = d['V'], d['L']; M = V.mean(0)
    torso = (d['geo'] > 0.9) & (d['s'] < 0.01) & ~d['tail']; cx = (M[torso, 0].min() + M[torso, 0].max()) / 2
    cz = M[L['withers'], 2] - 0.255
    V[..., 0] -= cx; V[..., 2] -= cz

# ------------------------------------------------------------------------------------------------ tail, ears, head, saddle
def steady(d):
    """the walking head sways half as far"""
    V, s = d['V'], d['s']; m = V[:, d['L']['muzzle'], 0] - V[:, d['L']['muzzle'], 0].mean()
    V[..., 0] -= (0.5 * m)[:, None] * np.clip(s * 1.2, 0, 1)

def tail_spine(d):
    """the tail as a line per phase (dock -> tip of the locks); the mesh tail is pulled onto it and kept short"""
    V = d['V']; clip = d['clip']; nph = len(V); L = d['L']; geoT, Tlen, tail = d['geoT'], d['Tlen'], d['tail']
    back = np.where(tail, Tlen - geoT, -1.0)                               # distance down the tail from the dock
    bins = [np.where(tail & (back >= a - 0.07) & (back < a + 0.07))[0] for a in np.linspace(0.03, Tlen - 0.04, 9)]
    spines = []
    for p in range(nph):
        mid = np.array([(V[p, b].min(0) + V[p, b].max(0)) / 2 for b in bins]); dock = mid[0]; ph = TAU * p / nph
        t = np.linspace(0, 1, 12)
        if clip == 'gallop':                                               # leaves the dock in an arch and streams back in an S
            t = np.linspace(0, 1, 16)
            P = np.array([dock + np.array([0.06 * u * u * np.sin(ph - u * 4.0), 0.15 * np.sin(np.pi * 0.5 * min(1, u * 2.6)) - 0.17 * u * u + 0.085 * u * np.sin(ph - u * 7.0), -0.94 * u]) for u in t])
        else:
            swish = np.sin(ph * (1 if clip == 'walk' else 1) - 0.6)
            ang = [(-0.95 * (1 - smooth(0.0, 0.45, u))) for u in t]; P = [dock]
            for k in range(1, len(t)):
                a = 0.75 * (1 - smooth(0.0, 0.42, t[k]))                          # leaves the croup backwards, then hangs
                dirn = np.array([0, -np.cos(a), -np.sin(a)]) ; P.append(P[-1] + dirn * 0.88 / (len(t) - 1))
            P = np.array(P); P[:, 0] += 0.11 * t ** 1.6 * swish * (1.0 if clip == 'walk' else 0.7); P[:, 2] += -0.03 * t * np.cos(ph)
        spines.append(P)
    at = lambda P, u: np.array([np.interp(u, np.linspace(0, 1, len(P)), P[:, k]) for k in range(3)]).T
    # body tail: a short tapering core along the spine
    ids = np.where(tail & (back > 0.02))[0]; sb = np.linspace(0.03, Tlen - 0.04, 9)
    for p in range(nph):
        mid = np.array([(V[p, b].min(0) + V[p, b].max(0)) / 2 for b in bins])
        c = np.stack([np.interp(back[ids], sb, mid[:, k]) for k in range(3)], 1); u = np.minimum(back[ids], 0.24 + 0.12 * smooth(0.2, Tlen, back[ids])) / 0.84
        new = at(spines[p], u) + (V[p, ids] - c) * (1 - 0.7 * smooth(0.08, 0.42, back[ids]))[:, None]
        k = smooth(0.02, 0.16, back[ids])[:, None]; V[p, ids] = V[p, ids] * (1 - k) + new * k
    d['spine'] = [lambda u, P=P: at(P, u) for P in spines]

def frames(d):
    """per phase: head frame and saddle motion"""
    V, L = d['V'], d['L']; hv = np.where((d['s'] > 0.995) & (d['earW'] < 0.01))[0]; V0 = V[0]
    poll, muz = V0[L['poll']], V0[L['muzzle']]; eL, eR = V0[L['eyeL']], V0[L['eyeR']]
    a = muz - poll; l = unit(eL - eR); a = a - l * (a @ l); Lh = np.linalg.norm(a); a = unit(a); f = unit(np.cross(a, l)); f = f if f[2] > 0 else -f
    heads = []
    for p in range(len(V)):
        R, t = kabsch(V0[hv], V[p, hv])
        heads.append(dict(R=R, t=t, poll=R @ poll + t, a=R @ a, l=R @ l, f=R @ f, L=Lh))
    back = np.where((np.abs(V0[:, 2]) < 0.28) & (d['geo'] > 0.9) & (V0[:, 1] > np.percentile(V0[(d['geo'] > 0.9) & (d['s'] < 0.3), 1], 65)) & (np.abs(V0[:, 0]) < 0.2) & (d['s'] < 0.3))[0]
    sad = [kabsch(V0[back], V[p, back]) for p in range(len(V))]
    d['heads'] = heads; d['sad'] = sad; d['headv'] = hv

# ------------------------------------------------------------------------------------------------ paint
def paint(d, skin, tackV):
    V, tri, L = d['V'], d['tri'], d['L']; V0 = V[0]; n = len(V0); N = skin.N[0]; h = d['heads'][0]; geo, G, s = d['geo'], d['G'], d['s']
    Pp = h['poll']; a, l, f, Lh = h['a'], h['l'], h['f'], h['L']; rel = V0 - Pp; u = rel @ a / Lh; w = rel @ l - ((V0[L['eyeL']] + V0[L['eyeR']]) / 2 - Pp) @ l; inhead = d['head'] > 0.5
    dist = lambda i: np.linalg.norm(V0 - V0[i], axis=1)
    wob = 0.012 * np.sin(V0[:, 0] * 71 + V0[:, 1] * 53) * np.sin(V0[:, 2] * 61 - V0[:, 1] * 37)
    torso = (geo > 0.75) & (s < 0.4)
    # dark points
    dark = smooth(0.64, 0.42, geo + wob * 2)
    geoM = geodesic(V0, d['adj'], [L['muzzle'], L['nosL'], L['nosR'], L['lipC']], 0.6); dark = np.maximum(dark, smooth(0.22, 0.09, geoM) * 0.95)
    dark = np.maximum(dark, d['tail'] * smooth(0.04, 0.14, d['Tlen'] - d['geoT']))
    # light: belly, inside of the legs, round the eyes
    light = smooth(-0.25, -0.75, N[:, 1]) * torso * (np.abs(V0[:, 2]) < 0.75) * smooth(1.2, 0.9, V0[:, 1])
    inner = smooth(0.25, 0.75, -N[:, 0] * np.sign(V0[:, 0])) * smooth(0.3, 0.55, geo) * smooth(1.15, 0.85, V0[:, 1]) * (s < 0.2)
    light = np.maximum(light, inner * 0.8)
    for k in ('eyeL', 'eyeR'):
        q = dist(L[k]); light = np.maximum(light, smooth(0.04, 0.055, q) * smooth(0.095, 0.065, q) * 0.65)
    light = np.maximum(light, smooth(0.20, 0.10, geoM) * smooth(0.06, 0.11, geoM) * 0.45)
    # white marks as a signed field: blaze from between the eyes to the nostrils, one sock on the hind left
    hw = np.interp(u, [0.20, 0.26, 0.31, 0.37, 0.43, 0.50, 0.62, 0.74, 0.84, 0.92, 1.0], [0.0, 0.024, 0.036, 0.040, 0.030, 0.022, 0.019, 0.026, 0.034, 0.026, 0.010])
    blaze = hw - np.abs(w) + wob * 0.12; blaze = np.where(inhead & (N @ f > 0.25) & (u > 0.2) & (u < 1.02), blaze, -0.05)
    sock = 0.34 - G[2] + wob * 2.2 + 0.03 * np.sin(np.arctan2(V0[:, 0], V0[:, 2]) * 9)
    white = np.clip(0.5 + np.maximum(blaze, np.where(G.argmin(0) == 2, sock, -0.05)) * 22, 0, 1)
    hoof = smooth(0.105, 0.085, geo)
    # soft occlusion
    ao = smooth(-0.1, -0.85, N[:, 1]) * torso * 0.85 + inner * 0.5
    kd = KDTree(len(tackV));  [kd.insert(q, i) for i, q in enumerate(tackV)]; kd.balance()
    near = np.array([kd.find(q)[2] for q in V0]); ao = np.maximum(ao, smooth(0.05, 0.012, near) * 0.7)
    thr = V0[snap(V0, V0[L['poll']] - f * 0.27 + a * 0.12)]; ao = np.maximum(ao, smooth(0.2, 0.05, np.linalg.norm(V0 - thr, axis=1)) * 0.55)
    # small painted highlight: neck, shoulder, croup
    def blob(c, r): return np.exp(-(np.linalg.norm((V0 - c) / r, axis=1)) ** 2)
    wi, ch = V0[L['withers']], V0[L['chest']]
    hi = np.zeros(n)
    cheek = V0[L['eyeL']] - h['f'] * 0.03 - a * 0.02 - Y * 0.08
    for sg in (-1, 1):
        hi = np.maximum(hi, blob(np.array([sg * abs(cheek[0]), cheek[1], cheek[2]]), np.array([0.09, 0.045, 0.05])))
        hi = np.maximum(hi, blob(np.array([sg * 0.27, ch[1] + 0.19, ch[2] - 0.12]), np.array([0.16, 0.15, 0.065])))
        hi = np.maximum(hi, blob(np.array([sg * 0.2, wi[1] - 0.06, V0[L['dock'], 2] + 0.2]), np.array([0.13, 0.065, 0.20])))
    # nostrils and the line of the mouth
    nos = np.full(n, -0.05)
    for k, sg in (('nosL', 1), ('nosR', -1)):
        c = V0[L[k]]; q = V0 - c; q = q - np.outer(q @ a, a) * 0.0
        e = np.sqrt((q @ unit(a * 0.6 + f * 0.8) / 0.030) ** 2 + (q @ l / 0.016) ** 2 + (q @ unit(a * 0.8 - f * 0.6) / 0.030) ** 2); nos = np.maximum(nos, (1 - e) * 0.016)
    mouth = [V0[L[k]] for k in ('lipL', 'lipC', 'lipR')]
    def seg(p, q):
        t = np.clip((V0 - p) @ (q - p) / ((q - p) @ (q - p)), 0, 1); return np.linalg.norm(V0 - p - t[:, None] * (q - p), axis=1)
    md = np.minimum(seg(mouth[0], mouth[1]), seg(mouth[1], mouth[2]))
    ink = np.clip(0.5 + np.maximum(nos, np.where(inhead, 0.0055 - md, -0.05)) * 90, 0, 1)
    return dict(dark=dark, light=light, white=white, hoof=hoof, ao=ao, hi=hi, ink=ink)

# ------------------------------------------------------------------------------------------------ eyes
def eyes(d, skin):
    V, L = d['V'], d['L']; V0 = V[0]; N = skin.N[0]; out = {}; G = 41; R = 0.12
    for k, sg in (('eyeL', 1), ('eyeR', -1)):
        h = d['heads'][0]; E = V0[L[k]].copy()
        near = np.linalg.norm(V0 - E, axis=1) < 0.075
        n = unit(N[near].mean(0) * 0.5 + h['l'] * sg * 0.7 + h['f'] * 0.12)
        line = unit(h['a'] + Z * 0.8); line = unit(line - n * (line @ n)); y = unit(np.cross(n, line)); y = y if y[1] > 0 else -y
        x = np.cross(y, n)                                   # right-handed, screen-right for who looks at this eye
        hf = np.full((G, G), np.nan)
        for i in range(G):
            for j in range(G):
                o = E + x * (-R + 2 * R * i / (G - 1)) + y * (-R + 2 * R * j / (G - 1)) + n * 0.25
                hit = skin.ray(o, -n)
                if hit is not None and (hit - E) @ n > -0.12: hf[i, j] = (hit - E) @ n
        while np.isnan(hf).any():
            q = np.pad(hf, 1, constant_values=np.nan); nbr = np.stack([q[:-2, 1:-1], q[2:, 1:-1], q[1:-1, :-2], q[1:-1, 2:]])
            cnt = np.sum(~np.isnan(nbr), 0); avg = np.nansum(nbr, 0) / np.maximum(cnt, 1); m = np.isnan(hf) & (cnt > 0); hf[m] = avg[m] - 0.01
        per = []
        for p in range(len(V)):
            Rm, t = d['heads'][p]['R'], d['heads'][p]['t']
            per.append([*(Rm @ E + t), *(Rm @ x), *(Rm @ y), *(Rm @ n)])
        out[k] = dict(f=per, h=np.round(hf, 4).ravel().tolist())
    return dict(G=G, R=R, **out)

# ------------------------------------------------------------------------------------------------ assembly
def bake(clip, walk=None):
    d = make_stand(walk) if clip == 'stand' else walk if clip == 'walk' else style(clip)
    recentre(d)
    if clip == 'walk': steady(d)
    tail_spine(d); frames(d)
    V, tri, L = d['V'], d['tri'], d['L']; nph = len(V); V0 = V[0]; skin = Skin(V, tri); s = d['s']
    h0 = d['heads'][0]
    def barrel(z):
        lo = skin.ray((0, 0.99, z), (0, -1, 0)); hi = skin.ray((0, 1.05, z), (0, 1, 0))
        return (lo[1] if lo is not None else 0.8), (hi[1] if hi is not None else 1.45)
    hv = d['headv']; uh = (V0[hv] - h0['poll']) @ h0['a'] / h0['L']; lat = V0[hv] @ h0['l']; fw = (V0[hv] - h0['poll']) @ h0['f']
    cl = ((V0[L['eyeL']] + V0[L['eyeR']]) / 2) @ h0['l']; aa = np.linspace(0, 1, 21); cf = []
    for a in aa:
        m = np.abs(uh - a) < 0.05
        cf.append((fw[m].min() + fw[m].max()) / 2 if m.any() else -0.08)
    def section(a):
        c = h0['poll'] + h0['a'] * a * h0['L'] + h0['f'] * np.interp(a, aa, cf); return c + h0['l'] * (cl - c @ h0['l'])
    body = parts_.Body(skin, dict(section=section, f=h0['f'], l=h0['l'], a=h0['a']), barrel)
    ytop = skin.ray((0, 3, 0), (0, -1, 0))[1]; seat0 = np.array([0, ytop + 0.105, 0.0])
    # crest: highest skin above the spine of the neck
    nz = np.where((np.abs(V0[:, 0] - np.where(s > 0.99, cl * 1.0, cl * s)) < 0.035) & (s > 0.04))[0]
    crest_ids = []
    ss = np.linspace(0.08, 0.99, 24)
    axis_d = unit((V0[L['poll']] - V0[L['withers']]) * np.array([0, 1, 1])); up = np.array([0, axis_d[2], -axis_d[1]]); up = up if up[1] > 0 else -up
    for q in ss:
        m = nz[np.abs(s[nz] - q) < 0.05]
        if not len(m): m = nz[np.argsort(np.abs(s[nz] - q))[:20]]
        crest_ids.append(int(m[np.argmax((V0[m] - V0[L['withers']]) @ up)]))
    crest_line = []
    for p in range(nph):
        P = V[p, crest_ids].copy()
        for _ in range(3): P[1:-1] = P[1:-1] * 0.5 + (P[:-2] + P[2:]) * 0.25
        crest_line.append(P)
    C = dict(crest=lambda p, q: np.array([np.interp(q, ss, crest_line[p][:, k]) for k in range(3)]), head=lambda p: d['heads'][p], tail=lambda p: d['spine'][p])
    for p in range(nph): d['heads'][p]['poll'] = V[p, L['poll']]
    for lod in (0, 1):
        saddle, bridle, halter, bits, chin = parts_.tack(skin, body, seat0, lambda p: d['sad'][p], lod)
        hairm = parts_.Mesh(); roots, hang = parts_.hair(skin, 'gallop' if clip == 'gallop' else clip, C, lod, hairm)
        sp, bp, hp, hr = saddle.pack(), bridle.pack(), halter.pack(), hairm.pack()
        if lod == 0:
            pt = paint(d, skin, np.concatenate([sp['V'][0], bp['V'][0]]))
            eye = eyes(d, skin)
        # ---- the body, thinned to the budget, the survivors in every phase
        topo = 'gallop' if clip == 'gallop' else 'walk'
        cf_ = f'{CACHE}/dec_{topo}{lod}_{TARGET[lod]}.npz'
        if os.path.exists(cf_) and np.load(cf_)['n'] == len(V0): z = np.load(cf_); keep, t2 = z['keep'], z['tri']
        else:
            weight = np.ones(len(V0)); weight += 3.0 * (d['head'] > 0.5) + 4.0 * (d['earW'] > 0.05) + 0.7 * (d['geo'] < 0.6) + 5 * (d['geo'] < 0.1)
            for k, r, w_ in (('eyeL', 0.09, 8), ('eyeR', 0.09, 8), ('muzzle', 0.16, 4)): weight += w_ * (np.linalg.norm(V0 - V0[L[k]], axis=1) < r)
            keep, t2 = decimate(V, tri, TARGET[lod], weight, range(0, nph, max(1, nph // 4)))
            np.savez(cf_, keep=keep, tri=t2, n=len(V0))
        K = lambda x: x[keep]
        def a4(*c): return np.stack(c, 1)
        nk = len(keep); zero = np.zeros(nk)
        parts = [dict(name='body', V=V[:, keep], tri=t2, a0=a4(zero, K(s) * 255, zero, zero),
                      a1=a4(K(pt['dark']), K(pt['light']), K(pt['white']), K(pt['hoof'])) * 255, a2=a4(K(pt['ao']), K(pt['hi']), K(pt['ink']), zero) * 255, uv=np.zeros((nk, 2)), rest=V0[keep])]
        def piece(name, m, rest=None):
            nn = len(m['mat']); z = np.zeros(nn); earw = z
            a2 = a4(z, z, z, m['sw'] * 255)
            return dict(name=name, V=m['V'], tri=m['tri'], a0=a4(m['mat'], m['s'] * 255, earw, z), a1=a4(m['k'][:, 0] * 255, m['k'][:, 1] * 255, m['k'][:, 2] * 255, z), a2=a2, uv=m['uv'], rest=m['V'][0] if rest is None else rest)
        rest = np.zeros((len(hr['mat']), 3)); rest[:, 0] = roots; rest[:, 1] = hang
        ev = [np.where((d['earW'] > 0.3) & (d['earW'] < 0.7) & (d['side'] == k))[0] for k in (0, 1)]
        er = parts_.ears(d['heads'], [[V[p, e].mean(0) for e in ev] for p in range(nph)], lod); ne = len(er['dark']); z = np.zeros(ne); one = z + 255
        parts += [dict(name='ears', V=er['V'], tri=er['tri'], a0=a4(z, one, one, er['side'] * 255), a1=a4(er['dark'] * 255, er['light'] * 255, z, z), a2=a4(er['ao'] * 255, z, z, z), uv=np.zeros((ne, 2)), rest=er['V'][0])]
        parts += [piece('hair', hr, rest), piece('saddle', sp), piece('bridle', bp), piece('halter', hp)]
        # ---- anchors: position and axes (x = animal's left, y up, z forward)
        anchors = []
        for p in range(nph):
            R, t = d['sad'][p]; hd = d['heads'][p]; Rh = hd['R']
            fr = lambda pos, Rm: [*pos, *(Rm @ X), *(Rm @ Y), *(Rm @ Z)]
            seat = R @ seat0 + t
            A = dict(seat=fr(seat, R), poll=fr(V[p, L['poll']], Rh), eyeL=fr(V[p, L['eyeL']], Rh), eyeR=fr(V[p, L['eyeR']], Rh),
                     bit=fr(Rh @ ((bits[0] + bits[1]) / 2) + hd['t'], Rh), hand=fr(seat + R @ np.array([0, 0.30, 0.28]), R), girth=fr(R @ np.array([0, barrel(0.085)[0] - 0.02, 0.085]) + t, R),
                     muzzle=fr(V[p, L['lipC']], Rh), bitL=fr(Rh @ bits[0] + hd['t'], Rh), bitR=fr(Rh @ bits[1] + hd['t'], Rh), chin=fr(Rh @ chin + hd['t'], Rh))
            for k in range(4): A[f'hoof{k}'] = fr(np.array([V[p, d['hoofv'][k], 0].mean(), V[p, d['hoofv'][k], 1].min(), V[p, d['hoofv'][k], 2].mean()]), np.eye(3))
            anchors.append({k: [round(float(x), 4) for x in v] for k, v in A.items()})
        # ---- the neck: eight joints from the withers to the poll, its half width and depth, where the ears and stirrup bars are
        neck, wid, dep = [], [], []
        base = (V0[L['withers']] * 0.45 + V0[L['chest']] * 0.55)
        bands = [np.where((np.abs(s - q) < 0.06) & (d['geo'] > 0.8) & (s > 0.02) & (s < 0.995))[0] for q in np.linspace(0, 1, 9)]
        for p in range(nph):
            J = []
            for k, b in enumerate(bands):
                J.append((V[p, b].min(0) + V[p, b].max(0)) / 2 if len(b) > 8 else None)
            J[0] = V[p, L['withers']] * 0.55 + V[p, L['chest']] * 0.45
            J[8] = V[p, L['poll']] * 0.6 + V[p, snap(V0, V0[L['poll']] - h0['f'] * 0.25)] * 0.4
            for k in range(1, 8):
                if J[k] is None: J[k] = J[0] + (J[8] - J[0]) * k / 8
            neck.append(np.round(np.array(J), 4).tolist())
        for k, b in enumerate(bands):
            J = np.array(neck[0][k]); b = b if len(b) > 8 else bands[4]
            wid.append(float(np.percentile(np.abs(V0[b, 0] - J[0]), 92))); dep.append(float(np.percentile(np.hypot(*(V0[b][:, [1, 2]] - J[[1, 2]]).T), 75)))
        earv = [np.where((d['earW'] > 0.3) & (d['earW'] < 0.7) & (d['side'] == k))[0] for k in (0, 1)]
        ears = [[np.round(V[p, e].mean(0), 4).tolist() for e in earv] for p in range(nph)]
        bars = []
        for p in range(nph):
            R, t = d['sad'][p]; bars.append([np.round(R @ (seat0 + np.array([sg * 0.17, -0.07, 0.06])) + t, 4).tolist() for sg in (1, -1)])
        headaxis = [np.round(np.concatenate([d['heads'][p]['l'], d['heads'][p]['a'], d['heads'][p]['f']]), 4).tolist() for p in range(nph)]
        head = dict(clip=clip, lod=lod, ph=nph, anchors=anchors, neck=neck, neckW=np.round(wid, 3).tolist(), neckH=np.round(dep, 3).tolist(), ears=ears, bars=bars, head=headaxis, eye=eye)
        vat.write(f'{ASSETS}/horse_{clip}{"" if lod == 0 else 1}.bin', parts, head)
    # ---- numbers for the sound and the dust
    low = np.array([[V[p, d['hoofv'][k], 1].min() for p in range(nph)] for k in range(4)]); fwd = np.array([[V[p, d['hoofv'][k], 2].mean() for p in range(nph)] for k in range(4)])
    for k in range(4):
        # a hoof carries weight when it is down and travelling backwards under the body
        on = (low[k] < 0.012) & ((np.roll(fwd[k], -1) - np.roll(fwd[k], 1) < 0) | (clip == 'stand'))
        print(f'{clip} hoof{k} carries at', [round(p / nph, 3) for p in range(nph) if on[p]], 'lands', [round(p / nph, 3) for p in range(nph) if on[p] and not on[p - 1]], 'lifts after', [round(p / nph, 3) for p in range(nph) if on[p] and not on[(p + 1) % nph]], 'min', round(float(low[k].min()), 3))
    print(clip, 'lowest point of the body', round(float(V[..., 1].min()), 3), 'seat', np.round(seat0, 3).tolist(), 'eye', np.round(V0[L['eyeL']], 3).tolist())

if __name__ == '__main__':
    want = sys.argv[1:] or ['gallop', 'walk', 'stand']
    walk = None
    for c in want:
        if c in ('walk', 'stand') and walk is None: walk = style('walk')
        if c == 'gallop': bake(c)
        elif c == 'walk': bake('walk', dict(walk, V=walk['V'].copy()))
        else:
            bake('stand', dict(walk, V=walk['V'].copy()))
