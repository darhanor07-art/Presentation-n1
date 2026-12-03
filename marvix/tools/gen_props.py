#!/usr/bin/env python3
"""marvix/tools/gen_props.py — offline build step: generate stand-in prop images with image.pollinations.ai,
chroma-key the green background to alpha (soft matte + despill), trim, save WebP with alpha into marvix/assets/dyw/.

  python3 marvix/tools/gen_props.py [name ...] [--out marvix/assets/dyw] [--seed N]

One request at a time, 120 s timeout, 2 retries. NEVER runs at presentation runtime. Needs: pillow, numpy.
The hourglass is generated on pure black and kept as an opaque WebP (no keying)."""
import sys, os, io, time, urllib.parse, urllib.request, argparse
import numpy as np
from PIL import Image

SUFFIX = ", isolated on a solid pure green #00ff00 background, studio product photo"
PROPS = {  # name: (prompt, seed, kind)
    'compass': ('close-up of a vintage black compass with silver rim and dark dial', 11, 'key'),
    'pen': ('a black lacquer fountain pen with silver clip, lying horizontally, side view', 12, 'key'),
    'watch': ('a dark metal pocket watch with a ring, closed, front view', 13, 'key'),
    'branch': ('a green leafy tree branch with fresh leaves', 14, 'key'),
    'statue': ('white marble statue of a greek philosopher with beard holding a stone tablet, bust, dramatic light', 15, 'key'),
    'hourglass': ('a golden sand hourglass with dark wooden frame, sand glittering, dramatic lighting, isolated on pure black background, studio product photo', 16, 'black'),
}
UA = {'User-Agent': 'marvix-gen-props/1.0'}

def fetch(prompt, seed, tries=3):
    url = 'https://image.pollinations.ai/prompt/' + urllib.parse.quote(prompt) + f'?width=768&height=1024&nologo=true&seed={seed}&model=flux'
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                return Image.open(io.BytesIO(r.read())).convert('RGB')
        except Exception as e:
            print('  retry', i, type(e).__name__, str(e)[:80]); time.sleep(3)
    return None

def key_green(img):
    a = np.asarray(img).astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    dom = g - np.maximum(r, b)                      # how green a pixel is
    alpha = 1 - np.clip((dom - 0.12) / 0.30, 0, 1)  # soft matte
    out = a.copy()
    spill = np.clip(g - np.maximum(r, b), 0, None) * (alpha > 0)   # despill: clamp green to max(r,b)
    out[..., 1] = g - spill
    rgba = np.dstack([out, alpha])
    im = Image.fromarray((np.clip(rgba, 0, 1) * 255).astype(np.uint8), 'RGBA')
    bb = Image.fromarray((alpha * 255).astype(np.uint8)).point(lambda v: 255 if v > 40 else 0).getbbox()
    return im.crop(bb) if bb else im

def save(im, path, black=False):
    im.thumbnail((900, 900), Image.LANCZOS)
    im.save(path, 'WEBP', quality=85, method=6)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('names', nargs='*'); ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'assets', 'dyw'))
    ap.add_argument('--seed', type=int, default=None); a = ap.parse_args()
    for n in (a.names or PROPS):
        prompt, seed, kind = PROPS[n]; seed = a.seed if a.seed is not None else seed
        full = prompt + (SUFFIX if kind == 'key' else '')
        print(n, '->', full, 'seed', seed)
        img = fetch(full, seed)
        if img is None: print('  FAILED, keep SVG stand-in'); continue
        img.save(os.path.join(a.out, n + '.raw.png'))
        save(key_green(img) if kind == 'key' else img, os.path.join(a.out, n + '.ai.webp'))
        print('  saved', n + '.ai.webp')
