"""Bake the CSS filters of the Vox deck into static WebP variants (no runtime filter: drop-shadow / blur were the main source of lag).
  <name>-sh.webp : shadow baked into the alpha channel (same look as filter: drop-shadow(3px 6px 8px rgba(23,23,22,.3))),
                   canvas padded by PAD_SH on every side (fraction of width / height), long side <= 1000 px (bare photos <= 1500 px)
  <name>-bl.webp : pre-blurred (look of filter: blur(8px)), long side <= 480 px, padded by PAD_BL; upscaled by CSS
The padding is proportional per axis, so the engine only has to draw the img at width 100% and scale it by (1 + 2*PAD) about its centre
(.vx-lay img.sh / .bl in vox.css). Originals are never touched.   Usage: python3 sequences/tools/bake_variants.py [name ...]"""
import os, sys
from PIL import Image, ImageFilter, ImageChops

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'img')
DST = os.path.join(SRC, 'v')
PAD_SH, PAD_BL = 0.07, 0.25            # keep in sync with vox.css (scale 1.14 / 1.5) and vox-deck.js
SKIP = {'paper-desk', 'paper-sheet'}
BARE = {'folder', 'sunflower', 'podium', 'traffic-light'}   # photos shown big (camera zooms into them)
SH_LONG, BARE_LONG, BL_LONG = 1000, 1500, 480


def fit(im, long_side):
    s = long_side / max(im.size)
    if s >= 1: return im
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


def pad(im, f):
    px, py = round(im.width * f), round(im.height * f)
    out = Image.new('RGBA', (im.width + 2 * px, im.height + 2 * py), (0, 0, 0, 0)); out.paste(im, (px, py)); return out


def blur_rgba(im, sigma):
    """gaussian blur in premultiplied alpha (no dark halo at transparent edges)"""
    import numpy as np
    a = np.asarray(im).astype(np.float32); al = a[..., 3:4] / 255.0
    ch = [Image.fromarray(np.uint8(np.clip(a[..., i] * al[..., 0], 0, 255))).filter(ImageFilter.GaussianBlur(sigma)) for i in range(3)]
    A = im.getchannel('A').filter(ImageFilter.GaussianBlur(sigma))
    al2 = np.asarray(A).astype(np.float32) / 255.0
    rgb = np.stack([np.asarray(c).astype(np.float32) for c in ch], -1) / np.maximum(al2[..., None], 1e-3)
    out = np.dstack([np.clip(rgb, 0, 255), al2 * 255]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def shadow(im, k):
    """drop-shadow(3px 6px 8px, .3) scaled by k (k = baked width / ~1300 css px)"""
    a = im.getchannel('A').point(lambda v: int(v * .3))
    sh = Image.new('RGBA', im.size, (23, 23, 22, 0)); sh.putalpha(a)
    sh = ImageChops.offset(sh, round(3 * k), round(6 * k))
    sh = sh.filter(ImageFilter.GaussianBlur(max(1.2, 4 * k)))
    return Image.alpha_composite(sh, im)


def main():
    os.makedirs(DST, exist_ok=True); n = 0; only = set(sys.argv[1:])   # optional: bake only the named images
    for fn in sorted(os.listdir(SRC)):
        name, ext = os.path.splitext(fn)
        if ext != '.webp' or name in SKIP or (only and name not in only): continue
        im = Image.open(os.path.join(SRC, fn)).convert('RGBA')
        a = pad(fit(im, BARE_LONG if name in BARE else SH_LONG), PAD_SH)
        k = a.width / (1.0 + 2 * PAD_SH) / (1000 if name in BARE else 1300)
        shadow(a, k).save(os.path.join(DST, name + '-sh.webp'), 'WEBP', quality=82, method=4)
        b = fit(im, BL_LONG); k = b.width / 1200.0
        blur_rgba(pad(b, PAD_BL), max(1.0, 8 * k)).save(os.path.join(DST, name + '-bl.webp'), 'WEBP', quality=80, method=4)
        n += 2
    print('baked', n, 'variants ->', os.path.relpath(DST))


if __name__ == '__main__':
    main()
