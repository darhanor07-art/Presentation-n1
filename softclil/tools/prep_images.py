"""Turn the raw generated pictures (FLUX.2 [klein] 4B, see klein_gen.py) into the deck's collage pieces.

  props   background removed with BiRefNet lite (ONNX, onnx-community/BiRefNet_lite-ONNX), cropped,
          white sticker edge + soft baked shadow (no CSS filters at run time), RGBA webp, longest side <= 900 px
  scenes  (ids starting with "sc-") printed-photo look: muted colours, lifted blacks, fine paper grain,
          torn-paper edge with a cream fibre rim, RGBA webp
  desk    flattened (no lighting gradient), low-contrast, seamless tile (no visible repeat seams), RGB webp

usage:  python prep_images.py <raw_dir> <out_dir> <birefnet.onnx> [id ...]
        raw pictures are <raw_dir>/<id>.png; pieces are written to <out_dir>/<id>.webp
        python prep_images.py --sizes <out_dir>
        afterwards (and with --sizes) <out_dir>/sizes.js lists every piece's natural size:
        window.CLIL_IMG = {"pie": [w, h], ...}  (the deck lays pieces out before lazy images arrive)
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)
CREAM = np.array([0.953, 0.929, 0.878], np.float32)


def rng_for(name):
    return np.random.default_rng(sum(map(ord, name)) * 7919)


# ---------------------------------------------------------------- props
class Matter:
    def __init__(self, onnx_path):
        import onnxruntime as ort
        so = ort.SessionOptions()
        so.intra_op_num_threads = os.cpu_count() or 4
        so.enable_cpu_mem_arena = False           # lower peak memory (runs next to the generator)
        self.sess = ort.InferenceSession(onnx_path, so, providers=['CPUExecutionProvider'])
        inp = self.sess.get_inputs()[0]
        self.name = inp.name
        self.dtype = np.float16 if 'float16' in inp.type else np.float32

    def mask(self, im):
        w, h = im.size
        x = np.asarray(im.convert('RGB').resize((1024, 1024), Image.BICUBIC), np.float32) / 255.0
        x = ((x - MEAN) / STD).transpose(2, 0, 1)[None].astype(self.dtype)
        out = self.sess.run(None, {self.name: x})[-1].astype(np.float32)[0, 0]
        if out.min() < 0 or out.max() > 1:
            out = 1 / (1 + np.exp(-out))
        m = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR)
        return np.asarray(m, np.float32) / 255.0


def keep_main_parts(alpha):
    lab, n = ndimage.label(alpha > 0.5)
    if n <= 1:
        return alpha
    sizes = ndimage.sum(np.ones_like(alpha), lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= 0.03 * sizes.max()])
    near = ndimage.binary_dilation(keep, iterations=6)
    return alpha * near


def prop_piece(im, matter):
    rgb = np.asarray(im.convert('RGB'), np.float32) / 255.0
    a = matter.mask(im)
    a = np.clip((a - 0.08) / 0.84, 0, 1)
    a = keep_main_parts(a)
    ys, xs = np.nonzero(a > 0.02)
    if len(xs) == 0:
        raise SystemExit('empty mask')
    side = max(xs.max() - xs.min(), ys.max() - ys.min())
    r = max(8, int(round(side * 0.016)))          # sticker edge width
    sh_sig, sh_dy = r * 0.9, r * 0.8             # baked shadow
    pad = int(r + 3 * sh_sig + sh_dy) + 4
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, a.shape[1])
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, a.shape[0])
    rgb, a = rgb[y0:y1, x0:x1], a[y0:y1, x0:x1]
    # pad the canvas so the edge + shadow never touch the border
    P = pad
    rgb = np.pad(rgb, ((P, P), (P, P), (0, 0)), mode='edge')
    a = np.pad(a, ((P, P), (P, P)))
    solid = a > 0.5
    d = ndimage.distance_transform_edt(~solid)
    edge = np.clip(r + 1 - d, 0, 1)                # anti-aliased white sticker edge
    edge = np.maximum(edge, a)
    shadow = ndimage.gaussian_filter(edge, sh_sig)
    shadow = ndimage.shift(shadow, (sh_dy, 0), order=1) * 0.32
    # composite: shadow (black) <- white edge <- photo
    out_a = edge + shadow * (1 - edge)
    col = np.ones_like(rgb) * edge[..., None] * 0.985
    col = rgb * a[..., None] + col * (1 - a[..., None])           # photo over white edge, premultiplied
    out_rgb = np.where(out_a[..., None] > 1e-4, col / np.maximum(out_a[..., None], 1e-4), 0)
    out = np.dstack([np.clip(out_rgb, 0, 1), np.clip(out_a, 0, 1)])
    ys, xs = np.nonzero(out[..., 3] > 0.01)
    out = out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA')


# ---------------------------------------------------------------- scenes
def noise1d(n, rng, amp, scales=(90, 30, 9, 3)):
    v = np.zeros(n, np.float32)
    for k, s in enumerate(scales):
        pts = rng.normal(0, 1, n // s + 3)
        v += np.interp(np.arange(n) / s, np.arange(len(pts)), pts) * amp / (1.7 ** k)
    return v


def torn_mask(W, H, inset, rng, amp):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    L = inset + noise1d(H, rng, amp)[:, None]
    R = inset + noise1d(H, rng, amp)[:, None]
    T = inset + noise1d(W, rng, amp)[None, :]
    B = inset + noise1d(W, rng, amp)[None, :]
    sd = np.minimum.reduce([xx - L, (W - 1 - xx) - R, yy - T, (H - 1 - yy) - B])
    return np.clip(sd + 0.5, 0, 1)


def scene_piece(im, name):
    rng = rng_for(name)
    rgb = np.asarray(im.convert('RGB'), np.float32) / 255.0
    lum = (rgb @ np.array([0.299, 0.587, 0.114], np.float32))[..., None]
    rgb = lum + (rgb - lum) * 0.72                         # muted print colours
    rgb = 0.055 + rgb * 0.9                                 # lifted blacks, softer whites
    rgb *= np.array([1.025, 1.0, 0.955], np.float32)        # warm paper cast
    grain = ndimage.gaussian_filter(rng.normal(0, 1, rgb.shape[:2]).astype(np.float32), 0.7)
    rgb += grain[..., None] * 0.018
    M = 34
    H, W = rgb.shape[0] + 2 * M, rgb.shape[1] + 2 * M
    canvas = np.pad(rgb, ((M, M), (M, M), (0, 0)), mode='edge')   # the torn edge may bite past the photo border
    outer = torn_mask(W, H, M - 14, rng, 5.0)
    inner = torn_mask(W, H, M + 2, rng, 6.5)
    fib = ndimage.gaussian_filter(rng.normal(0, 1, (H, W)).astype(np.float32), 1.2)
    rim = CREAM[None, None, :] + fib[..., None] * 0.025
    col = canvas * inner[..., None] + rim * (1 - inner[..., None])
    out = np.dstack([np.clip(col, 0, 1), outer])
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA')


# ---------------------------------------------------------------- desk
def desk_piece(im):
    x = np.asarray(im.convert('RGB').resize((1024, 1024), Image.BICUBIC), np.float32) / 255.0
    low = np.dstack([ndimage.gaussian_filter(x[..., c], 48, mode='reflect') for c in range(3)])
    mean = x.reshape(-1, 3).mean(0)
    x = x / np.maximum(low, 1e-3) * mean                    # flatten lighting (also at the edges)
    x = mean + (x - mean) * 0.85                            # keep the fibres and flecks visible
    N = x.shape[0]
    # four-way offset blend: each copy is weighted 0 exactly where its own seam lies, so the tile repeats without seams
    w = np.sin(np.pi * (np.arange(N) + 0.5) / N) ** 2
    wy, wx = w[:, None, None], w[None, :, None]
    h = N // 2
    t = (wy * wx * x + wy * (1 - wx) * np.roll(x, h, axis=1) + (1 - wy) * wx * np.roll(x, h, axis=0)
         + (1 - wy) * (1 - wx) * np.roll(x, (h, h), axis=(0, 1)))
    norm = np.sqrt((wx ** 2 + (1 - wx) ** 2) * (wy ** 2 + (1 - wy) ** 2))
    t = mean + (t - mean) / norm                            # same grain strength everywhere
    return Image.fromarray((np.clip(t, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')


def write_sizes(out_dir):
    import json
    sizes = {}
    for f in sorted(os.listdir(out_dir)):
        if f.endswith('.webp'):
            with Image.open(os.path.join(out_dir, f)) as im:
                sizes[f[:-5]] = list(im.size)
    with open(os.path.join(out_dir, 'sizes.js'), 'w', encoding='utf-8') as fh:
        fh.write('/* natural sizes of the generated pieces (tools/prep_images.py) */\nwindow.CLIL_IMG = ' + json.dumps(sizes, separators=(',', ':')) + ';\n')
    print(f'sizes.js: {len(sizes)} pieces', flush=True)


def main(argv):
    if argv[1] == '--sizes':
        write_sizes(argv[2])
        return
    raw_dir, out_dir, onnx_path = argv[1:4]
    ids = argv[4:] or sorted(f[:-4] for f in os.listdir(raw_dir) if f.endswith('.png'))
    os.makedirs(out_dir, exist_ok=True)
    matter = None
    for name in ids:
        im = Image.open(os.path.join(raw_dir, name + '.png'))
        if name == 'desk':
            piece = desk_piece(im)
            piece.save(os.path.join(out_dir, name + '.webp'), quality=84, method=6)
        elif name.startswith('sc-'):
            piece = scene_piece(im, name)
            piece.save(os.path.join(out_dir, name + '.webp'), quality=80, alpha_quality=90, method=6)
        else:
            matter = matter or Matter(onnx_path)
            piece = prop_piece(im, matter)
            if max(piece.size) > 900:
                k = 900 / max(piece.size)
                piece = piece.resize((round(piece.size[0] * k), round(piece.size[1] * k)), Image.LANCZOS)
            piece.save(os.path.join(out_dir, name + '.webp'), quality=86, alpha_quality=95, method=6)
        kb = os.path.getsize(os.path.join(out_dir, name + '.webp')) // 1024
        print(f'{name}: {piece.size[0]}x{piece.size[1]} {kb} KB', flush=True)
    write_sizes(out_dir)


if __name__ == '__main__':
    main(sys.argv)
