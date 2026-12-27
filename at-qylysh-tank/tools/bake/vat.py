# vertex-animation files for the page: u32 header length, JSON header, then 4-byte aligned blobs (offsets count from the end of the header)
import json
import struct
import numpy as np
from horse_mesh import normals

def write(path, parts, head):
    """parts: [dict(name, V[ph,n,3] page space, tri[m,3], a0/a1/a2 uint8 n x 4, uv n x 2, rest n x 3)]"""
    blobs, off = [], 0
    def put(a):
        nonlocal off
        b = np.ascontiguousarray(a).tobytes(); b += b'\0' * (-len(b) % 4); blobs.append(b); o = off; off += len(b); return o
    head = dict(head, parts=[])
    for p in parts:
        V, tri = np.asarray(p['V'], np.float64), p['tri']; mn, mx = V.min((0, 1)), V.max((0, 1)); sc = np.maximum(mx - mn, 1e-6) / 65535
        N = np.stack([normals(v, tri) for v in V])
        h = dict(name=p['name'], n=V.shape[1], ph=V.shape[0], m=len(tri), min=mn.tolist(), sc=sc.tolist(), pos=put(np.round((V - mn) / sc).astype(np.uint16)),
                 nor=put(np.round(np.concatenate([N, np.zeros(N.shape[:2] + (1,))], 2) * 127).astype(np.int8)), idx=put(tri.astype(np.uint32)))
        for k in ('a0', 'a1', 'a2'): h[k] = put(np.clip(np.round(p[k]), 0, 255).astype(np.uint8))
        h['uv'] = put(np.asarray(p['uv'], np.float32)); h['rest'] = put(np.asarray(p['rest'], np.float32))
        head['parts'].append(h)
    hb = json.dumps(head, separators=(',', ':')).encode(); hb += b' ' * (-len(hb) % 4)
    open(path, 'wb').write(struct.pack('<I', len(hb)) + hb + b''.join(blobs))
    print(path, round((off + len(hb)) / 1e6, 2), 'MB', ' '.join(f"{p['name']}:{p['n']}v/{p['m']}t" for p in head['parts']))
