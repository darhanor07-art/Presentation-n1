# -*- coding: utf-8 -*-
"""Poly Haven (CC0) фотолары → ойынға жеңіл «пластиналар»: аспан, жер, қабырға.
   Іске қосу: python3 -I plates.py RAW_DIR ASSETS_DIR [sky|ground|build]
   RAW_DIR/sky/<атау>_puresky_8k.png, RAW_DIR/raw/<атау>_diff.jpg және _disp.png
   Аспан: бөлшек (ақ-қара, 4096) пен түс (512) бөлек сақталады: бір бөлшек бірнеше мезгілге жарайды, видеожады үнемделеді."""
import sys, os, json, numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
Image.MAX_IMAGE_PIXELS = None
W, H, OW, OH, CW, CH = 8192, 2304, 4096, 1152, 512, 144       # толық айналым; зениттен көкжиектен 11° төменге дейін

def kuwahara(a, r):
    h, w, _ = a.shape; p = np.pad(a, ((r, r), (r, r), (0, 0)), mode='edge').astype(np.float64); L = p.mean(2)
    S = lambda x: np.pad(x.cumsum(0).cumsum(1), ((1, 0), (1, 0)) + ((0, 0),) * (x.ndim - 2)); s1, s2, sc = S(L), S(L * L), S(p); n = (r + 1) ** 2
    best, out = np.full((h, w), 1e18), np.zeros((h, w, 3)); box = lambda s, y, x: s[y + r + 1:y + r + 1 + h, x + r + 1:x + r + 1 + w] - s[y:y + h, x + r + 1:x + r + 1 + w] - s[y + r + 1:y + r + 1 + h, x:x + w] + s[y:y + h, x:x + w]
    for y in (0, r):
        for x in (0, r):
            m = box(s1, y, x) / n; v = box(s2, y, x) / n - m * m; k = v < best; best = np.where(k, v, best); out = np.where(k[..., None], box(sc, y, x) / n, out)
    return out
def tiled(a, r, step=384):
    a = np.concatenate([a[:, -4 * r:], a, a[:, :4 * r]], 1); out = np.zeros(a.shape, np.float32); m = 2 * r + 2
    for y in range(0, a.shape[0], step):
        y0, y1 = max(0, y - m), min(a.shape[0], y + step + m); b = kuwahara(a[y0:y1], r); out[y:y + step] = b[y - y0:y - y0 + min(step, a.shape[0] - y)]
    return out[:, 4 * r:-4 * r]
hexa = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
def ramp(L, stops):
    x = np.array([s[0] for s in stops], np.float32); c = np.stack([hexa(s[1]) for s in stops]); return np.stack([np.interp(L, x, c[:, i]) for i in range(3)], -1)

# бөлшек пластиналары: арна → фото, айна
DET = [('kloppenheim_06', 0), ('sunflowers', 0), ('kloofendal_48d_partly_cloudy', 0), ('table_mountain_1', 0), ('belfast_sunset', 0), ('qwantani_dusk_2', 0), ('snow_field', 0), ('qwantani_night', 0)]
# мезгілдер: бөлшек, өз түсінің үлесі, жарық → түс, (гамма, контраст), көкжиек түсі (түс, күш, биіктік °), Күннің орны (u, °)
LOOK = [
    ('night',   6, .88, [(0, '#050A1E'), (.35, '#0A1434'), (.62, '#13224C'), (.86, '#22386A'), (1, '#3A5488')], (.9, 1.1), ('#1B2A52', .7, 9), (.50, 30)),
    ('predawn', 5, .74, [(0, '#0B1236'), (.35, '#1E2A62'), (.62, '#4A4A86'), (.84, '#C07C86'), (1, '#FFC48C')], (1.7, 1.0), ('#B4768A', .6, 5), (.5993, 2)),
    ('dawn',    0, .62, [(0, '#39407C'), (.28, '#6B6CA8'), (.5, '#B994B2'), (.72, '#F3B79C'), (1, '#FFE6B4')], (.62, 1.05), ('#F6B18E', .75, 8), (.6052, 8)),
    ('morning', 1, .52, [(0, '#3C6CB6'), (.32, '#6E9CD6'), (.6, '#A9C8EA'), (.82, '#FFF3E2'), (1, '#FFFFFF')], (.62, 1.0), ('#E6EEF4', .7, 10), (.6006, 43)),
    ('noon',    2, .45, [(0, '#1D58B0'), (.3, '#3F86D2'), (.55, '#8DBDEB'), (.8, '#F6F6F2'), (1, '#FFFFFF')], (.80, 1.02), ('#CFE4F2', .7, 9), (.585, 48)),
    ('after',   3, .58, [(0, '#2D5FA8'), (.3, '#5C8FCB'), (.55, '#A6C0DC'), (.8, '#FFEBC8'), (1, '#FFF8E4')], (.72, 1.05), ('#EBD9B8', .7, 10), (.6372, 12.8)),
    ('golden',  0, .62, [(0, '#3E3A62'), (.28, '#7C7488'), (.5, '#B79A80'), (.72, '#EDBE7E'), (1, '#FFE7B0')], (.62, 1.05), ('#F0B871', .75, 9), (.6052, 8)),
    ('sunset',  4, .50, [(0, '#33285A'), (.3, '#7A5A8C'), (.55, '#C67C78'), (.78, '#FFAE62'), (1, '#FFE9A8')], (.72, 1.1), ('#F98D55', .6, 7), (.6337, 4)),
    ('dusk',    5, .60, [(0, '#141A46'), (.35, '#33397A'), (.62, '#7A5C96'), (.85, '#E08A78'), (1, '#FFC78C')], (1.7, 1.0), ('#D9796C', .55, 6), (.5993, 4)),
    ('winter',  6, .62, [(0, '#3E4E86'), (.35, '#7588BC'), (.62, '#AEBBDC'), (.84, '#F6D9B0'), (1, '#FFF2D4')], (.60, 1.0), ('#D9DCEC', .6, 10), (.5839, 22)),
]
LUM = np.array([.3, .59, .11], np.float32)
def paint(d):
    """8k фото → сылақтай тегіс сурет; npy-де уақытша сақталады"""
    name, src, tmp = d; f = f'{tmp}/{name}.npy'
    if not os.path.exists(f):
        im = Image.open(f'{src}/sky/{name}_puresky_8k.png').convert('RGB'); a = np.asarray(im.crop((0, 0, im.width, round(im.height * H / (W / 2)))).resize((W, H), Image.LANCZOS)); a = tiled(a, 7)
        a = np.asarray(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((OW, OH), Image.LANCZOS)); np.save(f, a)
    return name
def blur(L, s):
    im = Image.fromarray(np.clip(L * 255, 0, 255).astype(np.uint8)).resize((CW, CH), Image.BOX); return np.asarray(im.resize((L.shape[1], L.shape[0]), Image.BICUBIC)).astype(np.float32) / 255
def sky(src, out, tmp):
    os.makedirs(tmp, exist_ok=True)
    with ProcessPoolExecutor(4) as ex: list(ex.map(paint, [(n, src, tmp) for n, _ in DET]))
    atlas = []; meta = []; rat = [None] * 8
    for name, k, own, stops, (gam, con), (haze, hk, hd), sun in LOOK:
        a = np.load(f'{tmp}/{DET[k][0]}.npy').astype(np.float32); L = a @ LUM / 255; lo, hi = np.percentile(L[:OH * 88 // 101], (1, 99.6)); L = np.clip((L - lo) / (hi - lo), 0, 1) ** gam; L = np.clip(.5 + (L - .5) * con, 0, 1)
        kk = L[..., None] / np.maximum(a.mean(2, keepdims=True) / 255, .02); toned = np.clip(a * np.clip(kk, 0, 3), 0, 255); c = toned * (1 - own) + ramp(L, stops) * own
        el = 90 - (np.arange(OH) + .5) * 101.25 / OH; m = (np.exp(-np.maximum(el, 0) / hd) * hk)[:, None, None]; c = c * (1 - m) + hexa(haze) * (.35 + .65 * L[..., None]) * m
        c = np.clip(c, 0, 255); low = np.asarray(Image.fromarray(c.astype(np.uint8)).resize((CW, CH), Image.BOX)); atlas.append(low)
        if rat[k] is None:
            up = np.asarray(Image.fromarray(low).resize((OW, OH), Image.BICUBIC)).astype(np.float32) @ LUM; rat[k] = np.clip(c @ LUM / np.maximum(up, 6) * .5, 0, 1)
        meta.append(dict(name=name, d=k, u=sun[0], el=sun[1])); print(name, low.mean((0, 1)).round(), flush=True)
    # түнгі аспан: Құс жолының жұмсақ сәулесі
    a = np.load(f'{tmp}/qwantani_night.npy').astype(np.float32) @ LUM / 255; rat[7] = np.clip((a - np.percentile(a, 30)) / (np.percentile(a[:OH // 2], 99.8) - np.percentile(a, 30)), 0, 1)
    for i, r in enumerate(rat): Image.fromarray((np.clip(r, 0, 1) * 255).astype(np.uint8)).save(f'{out}/sky_d{i}.jpg', quality=80, optimize=True)
    Image.fromarray(np.concatenate(atlas)).save(f'{out}/sky_c.jpg', quality=93, subsampling=0, optimize=True); json.dump(meta, open(f'{out}/skies.json', 'w'), indent=0)

# қабаттар: фото, сүзгі радиусы, өз бояуының үлесі (қалғанын төбе түсі береді)
GROUND = [('withered_grass', 2, .8), ('leafy_grass', 2, .8), ('brown_mud_dry', 2, .8), ('rocky_trail', 2, .8), ('dirt_floor', 1, .7), ('cobblestone_floor_08', 2, .9), ('stone_pathway', 2, .9), ('cliff_side', 2, .7), ('aerial_rocks_02', 2, .9), ('snow_02', 2, .5)]
BUILD = [('plastered_wall', 0, .4), ('medieval_wall_01', 1, .7), ('damaged_plaster', 1, 1), ('castle_brick_07', 1, .55), ('patterned_brick_wall', 1, .6), ('weathered_planks', 1, .7), ('wood_planks', 1, .7), ('medieval_wood', 1, .8), ('clay_roof_tiles_02', 1, .8), ('reed_roof_03', 1, .7), ('bark_brown_02', 1, .7), ('rough_linen', 0, .3), ('marble_01', 1, .7), ('dark_wood', 1, .7), ('cliff_side', 1, .7)]
def layers(L, n, src, name, out):
    C, D, means = [], [], []
    for f, r, own in L:
        im = Image.open(f'{src}/raw/{f}_diff.jpg').convert('RGB')
        if f == 'reed_roof_03': im = im.crop((0, 300, 1024, 1024)).resize((1024, 1024), Image.LANCZOS)
        if im.size != (1024, 1024): im = im.resize((1024, 1024), Image.LANCZOS)
        a = np.asarray(im).astype(np.float32); p = 4 * max(r, 1)
        if r: a = kuwahara(np.pad(a, ((p, p), (p, p), (0, 0)), mode='wrap'), r)[p:-p, p:-p].astype(np.float32)
        mu = a.mean((0, 1)); means.append([round(float(x)) for x in mu]); g = (a / mu); l = (a @ LUM / (mu @ LUM))[..., None]; g = l * (1 - own) + g * own
        # үлкен дақтарды басу: қайталанғаны көзге түспейді
        lo = np.asarray(Image.fromarray(np.clip(l[..., 0] * 127, 0, 255).astype(np.uint8)).resize((8, 8), Image.BOX).resize((1024, 1024), Image.BICUBIC)).astype(np.float32) / 127; g = g / (1 + (lo[..., None] - 1) * .6)
        C.append(np.asarray(Image.fromarray(np.clip(g * 127, 0, 255).astype(np.uint8)).resize((n, n), Image.LANCZOS)))
        dp = f'{src}/raw/{f}_disp.png'
        if os.path.exists(dp): d = np.asarray(Image.open(dp)).astype(np.float32); d = d if d.ndim == 2 else d[..., :3].mean(2)
        else: d = l[..., 0]
        if f == 'reed_roof_03': d = np.asarray(Image.fromarray(d).crop((0, 300, 1024, 1024)).resize((1024, 1024)))
        if d.shape != (1024, 1024): d = np.asarray(Image.fromarray(d).resize((1024, 1024), Image.BILINEAR))
        q0, q1 = np.percentile(d, (.5, 99.5)); d = np.clip((d - q0) / max(1e-6, q1 - q0), 0, 1); D.append(np.asarray(Image.fromarray((d * 255).astype(np.uint8)).resize((n, n), Image.LANCZOS)))
    Image.fromarray(np.concatenate(C)).save(f'{out}/{name}_c.jpg', quality=80, optimize=True); Image.fromarray(np.concatenate(D)).save(f'{out}/{name}_h.jpg', quality=78, optimize=True)
    return [dict(name=f[0], mean=m) for f, m in zip(L, means)]
if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]; want = sys.argv[3:] or ['sky', 'ground', 'build']; os.makedirs(out, exist_ok=True)
    if 'sky' in want: sky(src, out, src + '/tmp')
    f = f'{out}/layers.json'; J = json.load(open(f)) if os.path.exists(f) else {}
    if 'ground' in want: J['ground'] = layers(GROUND, 1024, src, 'ground', out)
    if 'build' in want: J['build'] = layers(BUILD, 512, src, 'build', out)
    json.dump(J, open(f, 'w'))
