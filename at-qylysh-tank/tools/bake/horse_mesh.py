# geometry helpers of the horse bake: welding, subdivision, geodesics, subset decimation, binding things to a moving skin
import bpy  # noqa: F401  (mathutils comes with it)
import heapq
import numpy as np
from mathutils.bvhtree import BVHTree

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

def tris(li, lt):
    st = np.concatenate([[0], np.cumsum(lt)[:-1]]); out = []
    for n in np.unique(lt):
        s = st[lt == n]
        for k in range(1, n - 1): out.append(np.stack([li[s], li[s + k], li[s + k + 1]], 1))
    return np.concatenate(out).astype(np.int64)

def normals(V, tri):
    a, b, c = V[tri[:, 0]], V[tri[:, 1]], V[tri[:, 2]]
    fn = np.cross(b - a, c - a); N = np.zeros_like(V)
    for k in range(3):
        for d in range(3): N[:, d] += np.bincount(tri[:, k], fn[:, d], len(V))
    return unit(N)

def weld(V, tri, q=2e-4):
    """V[ph,n,3]: joins vertices that coincide in the first phase"""
    key = np.round(V[0] / q).astype(np.int64); _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    t = inv[tri]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    return V[:, i], t

def loop_subdivide(V, tri):
    """one Loop step, the same weights for every phase"""
    n = V.shape[1]; e = np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1); opp = np.concatenate([tri[:, 2], tri[:, 0], tri[:, 1]])
    E, inv, cnt = np.unique(e, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); m = len(E)
    osum = np.zeros((V.shape[0], m, 3))
    for p in range(len(V)):
        for d in range(3): osum[p, :, d] = np.bincount(inv, V[p][opp, d], m)
    inner = cnt == 2; mid = (V[:, E[:, 0]] + V[:, E[:, 1]]) / 2
    new = np.where(inner[None, :, None], mid * 0.75 + osum / 8, mid)
    val = np.bincount(E.ravel(), None, n); bnd = np.zeros(n, bool); bnd[E[~inner].ravel()] = True
    beta = np.where(val > 3, 3 / (8 * np.maximum(val, 1)), 3 / 16.0); beta[bnd] = 0
    old = np.zeros_like(V)
    for p in range(len(V)):
        for d in range(3): old[p, :, d] = np.bincount(E[:, 0], V[p][E[:, 1], d], n) + np.bincount(E[:, 1], V[p][E[:, 0], d], n)
    old = V * (1 - (val * beta))[None, :, None] + old * beta[None, :, None]
    ab, bc, ca = [n + inv[k * len(tri):(k + 1) * len(tri)] for k in range(3)]; a, b, c = tri[:, 0], tri[:, 1], tri[:, 2]
    nt = np.concatenate([np.stack(x, 1) for x in ((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca))])
    return np.concatenate([old, new], 1), nt

def adjacency(tri, n):
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); e = np.unique(e, axis=0)
    st = np.searchsorted(e[:, 0], np.arange(n + 1)); return st, e[:, 1]

def geodesic(V, adj, sources, limit=9.0):
    """distance along the skin from a set of vertices: does not care how the legs are bent"""
    st, nb = adj; d = np.full(len(V), limit); L = V.tolist(); st = st.tolist(); nb = nb.tolist(); dl = d.tolist(); h = []
    for s in sources: dl[s] = 0.0; h.append((0.0, int(s)))
    heapq.heapify(h)
    while h:
        x, i = heapq.heappop(h)
        if x > dl[i]: continue
        p = L[i]
        for j in nb[st[i]:st[i + 1]]:
            q = L[j]; y = x + ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2) ** 0.5
            if y < dl[j]: dl[j] = y; heapq.heappush(h, (y, j))
    return np.array(dl)

def kabsch(A, B):
    """rigid motion that takes A to B: (R, t)"""
    ca, cb = A.mean(0), B.mean(0); U, _, Wt = np.linalg.svd((A - ca).T @ (B - cb)); d = np.sign(np.linalg.det(U @ Wt)); R = (U @ np.diag([1, 1, d]) @ Wt).T
    return R, cb - R @ ca

def decimate(V, tri, target, weight, phases):
    """half-edge collapses by quadric error summed over a few phases: the survivors are original vertices, so every phase is a subset"""
    n = V.shape[1]; P = [V[p] for p in phases]; Q = []
    for X in P:
        a, b, c = X[tri[:, 0]], X[tri[:, 1]], X[tri[:, 2]]; fn = np.cross(b - a, c - a); ar = np.linalg.norm(fn, axis=1); fn = fn / np.maximum(ar, 1e-12)[:, None]
        pl = np.concatenate([fn, -(fn * a).sum(1, keepdims=True)], 1); K = pl[:, :, None] * pl[:, None, :] * (ar / 2)[:, None, None]
        q = np.zeros((n, 16))
        for k in range(3):
            for d in range(16): q[:, d] += np.bincount(tri[:, k], K.reshape(-1, 16)[:, d], n)
        Q.append(q)
    Q = np.concatenate(Q, 1)                                                   # n x (16 * phases)
    H = np.concatenate([np.concatenate([X, np.ones((n, 1))], 1) for X in P], 1)  # n x (4 * phases)
    O = (H.reshape(n, len(P), 4)[:, :, :, None] * H.reshape(n, len(P), 4)[:, :, None, :]).reshape(n, -1)
    faces = tri.tolist(); alive = [True] * len(faces); vf = [set() for _ in range(n)]
    for f, t in enumerate(faces):
        for v in t: vf[v].add(f)
    X0 = P[0].tolist(); w = weight.tolist(); ver = [0] * n; dead = [False] * n
    def cost_many(u, vs):
        """cost of removing u into each v"""
        vs = np.array(vs); q = Q[u] + Q[vs]; err = (q * O[vs]).sum(1)
        el = ((P[0][vs] - P[0][u]) ** 2).sum(1)
        return (err + 2e-7 * el * el / 1e-4) * np.maximum(weight[u], weight[vs])
    def best(u):
        nb = set()
        for f in vf[u]: nb.update(faces[f])
        nb.discard(u)
        if not nb: return None
        nb = list(nb); c = cost_many(u, nb); return sorted(zip(c.tolist(), nb))
    def flips(u, v):
        pv = X0[v]
        for f in vf[u]:
            t = faces[f]
            if v in t: continue
            a, b, c = (X0[i] for i in t); A, B, C = (pv if i == u else X0[i] for i in t)
            ux, uy, uz = b[0] - a[0], b[1] - a[1], b[2] - a[2]; vx, vy, vz = c[0] - a[0], c[1] - a[1], c[2] - a[2]
            n1 = (uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)
            ux, uy, uz = B[0] - A[0], B[1] - A[1], B[2] - A[2]; vx, vy, vz = C[0] - A[0], C[1] - A[1], C[2] - A[2]
            n2 = (uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)
            d = n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2]
            l = ((n1[0] ** 2 + n1[1] ** 2 + n1[2] ** 2) * (n2[0] ** 2 + n2[1] ** 2 + n2[2] ** 2)) ** .5
            if d <= 0.3 * l: return True
        return False
    heap = []
    for u in range(n):
        b = best(u)
        if b: heap.append((b[0][0], u, b[0][1], 0))
    heapq.heapify(heap); left = sum(1 for u in range(n) if vf[u])
    while heap and left > target:
        c, u, v, k = heapq.heappop(heap)
        if dead[u] or k != ver[u]: continue
        if dead[v] or flips(u, v):
            ok = None
            for cc, vv in best(u) or []:
                if not dead[vv] and not flips(u, vv): ok = (cc, vv); break
            if ok:
                if ok[1] != v: heapq.heappush(heap, (ok[0], u, ok[1], ver[u]))
            continue
        touched = set()
        for f in list(vf[u]):
            t = faces[f]; touched.update(t)
            if v in t:
                alive[f] = False
                for i in t: vf[i].discard(f)
            else:
                t[t.index(u)] = v; vf[v].add(f)
        vf[u] = set(); dead[u] = True; left -= 1; Q[v] += Q[u]; touched.discard(u)
        for x in touched:
            ver[x] += 1
            if vf[x]:
                b = best(x)
                if b: heapq.heappush(heap, (b[0][0], x, b[0][1], ver[x]))
    T = np.array([t for f, t in enumerate(faces) if alive[f]])
    keep = np.unique(T); remap = np.full(n, -1); remap[keep] = np.arange(len(keep))
    return keep, remap[T]

class Skin:
    """the high mesh with its phases: things are bound to triangles of phase 0 and follow them"""
    def __init__(self, V, tri):
        self.V, self.tri = V, tri
        self.N = np.stack([normals(v, tri) for v in V])
        self.bvh = BVHTree.FromPolygons(V[0].tolist(), tri.tolist())
    def ray(self, o, d):
        h = self.bvh.ray_cast(tuple(o), tuple(unit(np.asarray(d, float))))
        return None if h[0] is None else np.array(h[0])
    def near(self, p):
        loc, nrm, f, d = self.bvh.find_nearest(tuple(p)); return np.array(loc), np.array(nrm), f, d
    def bind(self, pts):
        """pts[m,3] in phase 0 -> (corner ids[m,3], barycentrics[m,3], height over the skin[m])"""
        I = np.zeros((len(pts), 3), int); B = np.zeros((len(pts), 3)); H = np.zeros(len(pts)); V0 = self.V[0]
        for k, p in enumerate(pts):
            loc, fn, f, d = self.near(p); i = self.tri[f]; a, b, c = V0[i]
            v0, v1, v2 = b - a, c - a, loc - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; den = d00 * d11 - d01 * d01 or 1e-12
            y, z = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
            I[k] = i; B[k] = (1 - y - z, y, z); H[k] = np.copysign(d, (p - loc) @ fn)
        return I, B, H
    def follow(self, bind, ph):
        I, B, H = bind
        loc = (self.V[ph][I] * B[:, :, None]).sum(1); n = unit((self.N[ph][I] * B[:, :, None]).sum(1))
        return loc + n * H[:, None]
    def attr(self, bind, a):
        I, B, _ = bind
        return (a[I] * B.reshape(B.shape + (1,) * (a.ndim - 1))).sum(1)
