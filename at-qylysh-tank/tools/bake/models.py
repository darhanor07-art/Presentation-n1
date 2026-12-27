"""Downloaded models (see CREDITS.md) -> small .bin meshes with painted textures for src/items.
   usage: python models.py SOURCE_DIR ASSETS_DIR [names...]     SOURCE_DIR holds models/<uid>/m.glb and cache/act/*.npz. Needs bpy.
   out: ASSETS_DIR/items/<name>.bin = uint32 header length + JSON {parts:[{name,tex,n,m,min,sc,pos,nor,uv,idx}]} + uint16 positions, int8x4 normals, float32 uv, uint32 indices; <name>_<image>.jpg
   page space: metres, y up, the thing faces +z, stands on y = 0, x = its own left"""
import bpy, sys, os, json, glob, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plates import kuwahara
from PIL import Image

def load(src, uid):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{src}/models/{uid}*/m.glb')[0]); return [o for o in bpy.data.objects if o.type == 'MESH']
def base_image(m):
    if not m or not m.node_tree: return None
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image:
            for out in n.outputs[:1]:
                for l in out.links:
                    if (l.to_node.type == 'BSDF_PRINCIPLED' and l.to_socket.name == 'Base Color') or l.to_node.type.startswith('MIX'): return n.image
    return None
def thin(o, ratio):
    if ratio >= 1: return
    md = o.modifiers.new('d', 'DECIMATE'); md.ratio = ratio; md.use_collapse_triangulate = True; bpy.context.view_layer.objects.active = o; dg = bpy.context.evaluated_depsgraph_get(); o.data = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear()
def arrays(o):
    me = o.data; M = np.array(o.matrix_world); me.calc_loop_triangles(); T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', T); L = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', L)
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    n = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', n); n = n.reshape(-1, 3) @ np.linalg.inv(M[:3, :3]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    u = np.zeros(len(me.loops) * 2, np.float32)
    if me.uv_layers: (me.uv_layers.active or me.uv_layers[0]).data.foreach_get('uv', u)
    return v[L], n, u.reshape(-1, 2), T
class Bin:
    def __init__(s): s.parts, s.blobs, s.off = [], [], 0
    def put(s, a):
        b = a.tobytes(); b += b'\0' * (-len(b) % 4); s.blobs.append(b); o = s.off; s.off += len(b); return o
    def add(s, name, tex, P, N, U, T, **k):
        """corner arrays -> welded, quantised"""
        key = np.concatenate([np.round(P * 4000), np.round(N * 40), np.round(U * 2048)], 1).astype(np.int64); _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); P, N, U, T = P[i], N[i], U[i], inv[T].reshape(-1, 3)
        T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; mn = P.min(0); sc = np.maximum(P.max(0) - mn, 1e-6) / 65535
        s.parts.append(dict(name=name, tex=tex, n=len(P), m=len(T), min=mn.tolist(), sc=sc.tolist(), pos=s.put(np.round((P - mn) / sc).astype(np.uint16)), nor=s.put(np.round(np.concatenate([N, np.zeros((len(N), 1))], 1) * 127).astype(np.int8)), uv=s.put(U.astype(np.float32)), idx=s.put(T.astype(np.uint32)), hi=P.max(0).round(3).tolist(), **k))
    def save(s, path, **extra):
        hb = json.dumps(dict(parts=s.parts, **extra)).encode(); hb += b' ' * (-len(hb) % 4); open(path, 'wb').write(struct.pack('<I', len(hb)) + hb + b''.join(s.blobs)); print('@@', os.path.basename(path), round((s.off + len(hb)) / 1e6, 2), 'MB', sum(p['m'] for p in s.parts), 'tri', [(p['name'], p['tex'], p['m'], np.round(p['min'], 2).tolist(), p['hi']) for p in s.parts][:9], flush=True)
def picture(im, path, size=1024, r=3):
    """the model's own photo texture through the paint filter"""
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1, :, :3]; a = np.clip(a, 0, 1) * 255
    b = Image.fromarray(a.astype(np.uint8)).resize((size, size), Image.LANCZOS); Image.fromarray(np.clip(kuwahara(np.asarray(b), r), 0, 255).astype(np.uint8)).save(path, quality=90)
def bake(src, out, name, uid, page, scale, rename=lambda n: n, skip=(), ratio=lambda n, m: 1, tex=1024, r=3, floor=None, shift=(0, 0, 0)):
    b, seen, geo = Bin(), {}, []
    for o in load(src, uid):
        if o.name in skip or not len(o.data.polygons): continue
        im = base_image(o.data.materials[0] if o.data.materials else None); thin(o, ratio(o.name, len(o.data.polygons))); P, N, U, T = arrays(o)
        if im and im.name not in seen: seen[im.name] = f'{name}_{im.name}.jpg'; picture(im, f'{out}/items/{seen[im.name]}', tex, r)
        geo.append((rename(o.name), seen[im.name][:-4] if im else '', page(P) * scale, page(N), U, T))
    lo = min(g[2][:, 1].min() for g in geo) if floor is None else floor; sh = np.array(shift) - np.array([0, lo, 0])
    for n in dict.fromkeys((g[0], g[1]) for g in geo):
        same = [g for g in geo if (g[0], g[1]) == n]; k = np.cumsum([0] + [len(g[2]) for g in same]); b.add(n[0], n[1], np.concatenate([g[2] for g in same]) + sh, np.concatenate([g[3] for g in same]), np.concatenate([g[4] for g in same]), np.concatenate([g[5] + k[i] for i, g in enumerate(same)]))
    b.save(f'{out}/items/{name}.bin')
ax = lambda i, si, j, sj, k, sk: (lambda P: np.stack([P[:, i] * si, P[:, j] * sj, P[:, k] * sk], 1))
MINUS_X, PLUS_Y = ax(1, -1, 2, 1, 0, -1), ax(0, -1, 2, 1, 1, 1)                 # the model's forward axis -> +z
def tank(src, out, name='tank', most=(26000, 9000), tex=1024):
    bake(src, out, name, '154de167', MINUS_X, 5.52 / 9.36, rename=lambda n: {'Object_9': 'turret', 'Object_10': 'gun'}.get(n, 'hull'), skip=('Object_2', 'Object_6', 'Object_7', 'Object_8'), ratio=lambda n, m: min(1, (most[0] if n in ('Object_9',) else most[1]) / m), floor=-1.91 * 5.52 / 9.36, tex=tex)
def car(src, out): bake(src, out, 'car', 'f85f5fe5', PLUS_Y, 4.75 / 220, rename=lambda n: 'wheel_' + {'003': 'spareL', '006': 'spareR', '004': 'BL', '007': 'BR', '005': 'FR'}.get(n[9:12], 'FL') if n.startswith('wheel') else 'glass' if n.startswith('glass') else 'lamps' if n.startswith('fara') else 'body', skip=())
def rifle(src, out, name='rifle', ratio=.42): bake(src, out, name, '675e5374', ax(1, 1, 2, 1, 0, 1), .001 * 1660 / 874.4, rename=lambda n: 'rifle', skip=(), ratio=lambda n, m: ratio, floor=0)
def hat(src, out): bake(src, out, 'hat', 'a6abcf98', PLUS_Y, .34 / 112.8, rename=lambda n: 'hat', ratio=lambda n, m: .07, tex=512, r=2)
def horseshoe(src, out): bake(src, out, 'horseshoe', 'ab0d7730', PLUS_Y, .145 / 26.5, rename=lambda n: 'shoe', ratio=lambda n, m: .09, tex=1024, r=3)
def loco(src, out): bake(src, out, 'loco', 'ee433e46', PLUS_Y, 1, rename=lambda n: 'loco', ratio=lambda n, m: .1, tex=1024, r=3)
def saddle(src, out):
    """the saddle of the horse alone, on its own feet, for the empty fields"""
    b = Bin(); y0 = np.load(f'{src}/cache/act/strap_s.npz')['V'][0][:, 2].min(); t = np.array([0, 0, y0])
    for n in ('leather_saddle', 'metal_saddle', 'metal_stirrup', 'strap_leg', 'strap_s', 'leather_girth'):
        z = np.load(f'{src}/cache/act/{n}.npz'); V = (z['V'][0].astype(np.float64) - t); li, lt = z['li'], z['lt']; me = bpy.data.meshes.new(n); me.from_pydata(V.tolist(), [], np.split(li, np.cumsum(lt)[:-1])); me.update(); o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o)
        for q in me.polygons: q.use_smooth = True
        thin(o, min(1, 5000 / len(me.polygons))); P, N, U, T = arrays(o); b.add(n, '', PLUS_Y(P), PLUS_Y(N), U, T)
    b.save(f'{out}/items/saddle.bin')
JOBS = {'tank': tank, 'tankfar': lambda s, o: tank(s, o, 'tankfar', (900, 260), 256), 'car': car, 'rifle': rifle, 'riflelow': lambda s, o: rifle(s, o, 'riflelow', .05), 'hat': hat, 'horseshoe': horseshoe, 'loco': loco, 'saddle': saddle}
if __name__ == '__main__':
    a = sys.argv[1:]; os.makedirs(a[1] + '/items', exist_ok=True)
    for n in (a[2:] or JOBS): JOBS[n](a[0], a[1])
