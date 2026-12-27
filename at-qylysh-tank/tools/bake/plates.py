"""Photo plates -> painted plates (skies and grounds) for the sets.
   A small Kuwahara filter takes the grain out and leaves clean painted patches, then every sky gets the colours of its chapter by a gradient map.
   usage: python -I plates.py SOURCE_DIR ASSETS_DIR [names...]      SOURCE_DIR holds sky/<x>_puresky_8k.png + _1k.exr and tex/<x>_diff_1k.jpg ... (Poly Haven, CC0)
   writes ASSETS_DIR/sky/<name>.jpg + skies.json (where the sun stands in each plate) and ASSETS_DIR/tex/<name>.jpg + <name>_b.jpg (height)"""
import sys, os, json, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
W, H = 8192, 2304                                          # a full turn, zenith .. 11 degrees under the horizon (2304 / 8192 * 360 = 101 degrees)

def kuwahara(a, r):
    """each pixel becomes the mean of the calmest of its four neighbouring squares: edges stay, grain goes"""
    h, w, _ = a.shape; p = np.pad(a, ((r, r), (r, r), (0, 0)), mode='edge').astype(np.float64); L = p.mean(2)
    S = lambda x: np.pad(x.cumsum(0).cumsum(1), ((1, 0), (1, 0)) + ((0, 0),) * (x.ndim - 2)); s1, s2, sc = S(L), S(L * L), S(p); n = (r + 1) ** 2
    best, out = np.full((h, w), 1e18), np.zeros((h, w, 3)); box = lambda s, y, x: s[y + r + 1:y + r + 1 + h, x + r + 1:x + r + 1 + w] - s[y:y + h, x + r + 1:x + r + 1 + w] - s[y + r + 1:y + r + 1 + h, x:x + w] + s[y:y + h, x:x + w]
    for y in (0, r):
        for x in (0, r):
            m = box(s1, y, x) / n; v = box(s2, y, x) / n - m * m; k = v < best; best = np.where(k, v, best); out = np.where(k[..., None], box(sc, y, x) / n, out)
    return out
def tiled(a, r, step=512):
    """the same filter in bands, so that an 8k plate fits in memory; the plate wraps round sideways"""
    a = np.concatenate([a[:, -4 * r:], a, a[:, :4 * r]], 1); out = np.zeros(a.shape, np.float32); m = 2 * r + 2
    for y in range(0, a.shape[0], step):
        y0, y1 = max(0, y - m), min(a.shape[0], y + step + m); b = kuwahara(a[y0:y1], r); out[y:y + step] = b[y - y0:y - y0 + min(step, a.shape[0] - y)]
    return out[:, 4 * r:-4 * r]
hexa = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
def ramp(L, stops):
    """luminance 0..1 -> colour through a few painted stops"""
    x = np.array([s[0] for s in stops], np.float32); c = np.stack([hexa(s[1]) for s in stops]); return np.stack([np.interp(L, x, c[:, i]) for i in range(3)], -1)

# name: source, how much of the chapter's own colours, luminance stops, (gamma, contrast), haze over the horizon (colour, strength, height in degrees)
SKY = {
    'battle':  ('kloppenheim_06', .62, [(0, '#3E3A62'), (.28, '#7C7488'), (.5, '#B79A80'), (.72, '#EDBE7E'), (1, '#FFE7B0')], (.62, 1.05), ('#F0B871', .75, 9)),
    'ash':     ('kloofendal_28d_misty', .72, [(0, '#4A4560'), (.35, '#837C92'), (.65, '#B9AEAE'), (.9, '#E7DBCB'), (1, '#FFF6E2')], (.70, 1.0), ('#CDBFB4', .7, 14)),
    'sunset':  ('belfast_sunset', .50, [(0, '#33285A'), (.3, '#7A5A8C'), (.55, '#C67C78'), (.78, '#FFAE62'), (1, '#FFE9A8')], (.72, 1.1), ('#F98D55', .6, 7)),
    'dusk':    ('qwantani_dusk_2', .60, [(0, '#141A46'), (.35, '#33397A'), (.62, '#7A5C96'), (.85, '#E08A78'), (1, '#FFC78C')], (1.7, 1.0), ('#D9796C', .55, 6)),
    'dawn':    ('qwantani_dawn', .66, [(0, '#1B2458'), (.35, '#43508F'), (.6, '#8B7FB4'), (.82, '#F0A79A'), (1, '#FFDDAE')], (1.7, 1.0), ('#F2A898', .55, 6)),
    'winter':  ('snow_field', .55, [(0, '#3E4E86'), (.35, '#7588BC'), (.62, '#AEBBDC'), (.84, '#F6D9B0'), (1, '#FFF2D4')], (.60, 1.0), ('#D9DCEC', .6, 10)),
    'spring':  ('sunflowers', .52, [(0, '#3C6CB6'), (.32, '#6E9CD6'), (.6, '#A9C8EA'), (.82, '#FFF3E2'), (1, '#FFFFFF')], (.62, 1.0), ('#E6EEF4', .7, 10)),
    'today':   ('table_mountain_1', .55, [(0, '#1D58B0'), (.3, '#3F86D2'), (.55, '#8DBDEB'), (.8, '#F6F6F2'), (1, '#FFFFFF')], (.72, 1.05), ('#CFE4F2', .7, 9)),
    'seasons': ('farm_field', .55, [(0, '#3A4270'), (.35, '#6B7AA8'), (.62, '#A9B0C6'), (.84, '#F0DCC0'), (1, '#FFF4DC')], (.62, 1.05), ('#D8CFC8', .6, 10)),
}
# where the sun stands in each plate (u across the full turn, degrees above the horizon), measured on the unclipped 1k originals
SUN = {'battle': (.6052, 8.0), 'ash': (.4699, 28.5), 'sunset': (.6337, 4.1), 'dusk': (.5993, 6.0), 'dawn': (.6009, 3.0), 'winter': (.5839, 22.0), 'spring': (.6006, 43.1), 'today': (.6372, 12.8), 'seasons': (.6006, 51.0)}
# ground plates: source, size, filter radius, gain per channel
GROUND = {
    'grass_dry': ('withered_grass', 1024, 3, (1, 1, 1)), 'grass_thin': ('sparse_grass', 1024, 3, (1, 1, 1)), 'grass_green': ('leafy_grass', 1024, 3, (1, 1, 1)), 'earth_dry': ('dry_ground_01', 1024, 3, (1, 1, 1)), 'mud': ('brown_mud_dry', 1024, 3, (1, 1, 1)),
    'burnt': ('burned_ground_01', 1024, 3, (1, 1, 1)), 'tracks': ('muddy_tracks', 1024, 3, (1, 1, 1)), 'snow': ('snow_02', 1024, 3, (1, 1, 1)), 'gravel': ('gravel_ground_01', 1024, 2, (1, 1, 1)), 'planks': ('weathered_planks', 1024, 3, (1, 1, 1)),
    'bark': ('bark_brown_02', 1024, 3, (1, 1, 1)), 'fields': ('aerial_grass_rock', 1024, 3, (1, 1, 1)), 'soil': ('farm_soil', 1024, 3, (1, 1, 1)), 'rust': ('rust_coarse_01', 1024, 2, (1, 1, 1)), 'tweed': ('poly_wool_herringbone', 1024, 2, (1, 1, 1)),
}
def sky(name, src, out):
    base, own, stops, (gam, con), (haze, hk, hd) = SKY[name]; im = Image.open(f'{src}/sky/{base}_puresky_8k.png').convert('RGB')
    a = np.asarray(im.crop((0, 0, im.width, round(im.height * H / (W / 2)))).resize((W, H), Image.LANCZOS)); a = tiled(a, 9)
    L = a @ np.array([.3, .59, .11], np.float32) / 255; lo, hi = np.percentile(L[:H * 88 // 101], (1, 99.6)); L = np.clip((L - lo) / (hi - lo), 0, 1) ** gam; L = np.clip(.5 + (L - .5) * con, 0, 1)
    k = L[..., None] / np.maximum(a.mean(2, keepdims=True) / 255, .02); toned = np.clip(a * np.clip(k, 0, 3), 0, 255); c = toned * (1 - own) + ramp(L, stops) * own
    el = 90 - (np.arange(H) + .5) * 101.25 / H; m = (np.exp(-np.maximum(el, 0) / hd) * hk)[:, None, None]; c = c * (1 - m) + (hexa(haze) * (.35 + .65 * L[..., None]) + (1 - L[..., None]) * 0) * m
    Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).save(f'{out}/sky/{name}.jpg', quality=91)
    return dict(zip(('u', 'el'), SUN[name]))
def ground(name, src, out):
    base, n, r, gain = GROUND[name]; a = np.asarray(Image.open(f'{src}/tex/{base}_diff_1k.jpg').convert('RGB').resize((n, n), Image.LANCZOS)); p = 4 * r
    b = kuwahara(np.pad(a, ((p, p), (p, p), (0, 0)), mode='wrap'), r)[p:-p, p:-p] * np.array(gain); Image.fromarray(np.clip(b, 0, 255).astype(np.uint8)).save(f'{out}/tex/{name}.jpg', quality=90)
    d = Image.open(f'{src}/tex/{base}_disp_1k.png'); d = np.asarray(d).astype(np.float32); d = d if d.ndim == 2 else d.mean(2); d = (d - d.min()) / max(1e-6, np.ptp(d)); Image.fromarray((d * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(f'{out}/tex/{name}_b.jpg', quality=88)
if __name__ == '__main__':
    src, out, want = sys.argv[1], sys.argv[2], sys.argv[3:]; os.makedirs(out + '/sky', exist_ok=True); os.makedirs(out + '/tex', exist_ok=True); f = out + '/sky/skies.json'; suns = json.load(open(f)) if os.path.exists(f) else {}
    for n in SKY:
        if not want or n in want: suns[n] = sky(n, src, out); print(n, suns[n], flush=True); json.dump(suns, open(f, 'w'), indent=1)
    for n in GROUND:
        if not want or n in want: ground(n, src, out); print(n, flush=True)
