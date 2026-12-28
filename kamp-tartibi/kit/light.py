"""The window: panes of light with soft bars, snow shadows drifting through them, a slow cloud. Period of everything that moves: 240 frames.

lit(live, cam) -> uint8 1080x1920: 255 = full window light, 0 = shade.
"""
import math
from functools import lru_cache

import cv2
import numpy as np

W, H, LOOP = 1920, 1080, 240
# the panes: a lattice in (u, v), u = x - SHEAR * (y + 150), so that the slanted bars go on for ever in every direction
SHEAR, PITCH = .34, 690
TU, TV = 3 * PITCH, 2 * PITCH
# the snow: chains of flakes on a 2100 x 1300 tile. Each chain falls along its own wandering path, one flake a `period` behind the other,
# so after a loop every flake is exactly where the next one was. (pixels down per loop, chains, radius, darkening of the sun)
SX, SY = 2100, 1300
SNOW = ((325, 9, (7, 10), (.17, .23)), (1300 / 3, 12, (12, 18), (.16, .22)), (650, 8, (24, 38), (.13, .17)))


def _blur_wrapped(a, sigma):
    pad = int(3 * sigma) + 2
    b = cv2.GaussianBlur(cv2.copyMakeBorder(a, pad, pad, pad, pad, cv2.BORDER_WRAP), (0, 0), sigma)
    return b[pad:-pad, pad:-pad]


@lru_cache(1)
def _panes():
    m = np.zeros((TV // 2, TU // 2), np.float32)
    for r in range(2):
        for c in range(3):
            u, v = 60 + c * PITCH, r * PITCH
            cv2.rectangle(m, (u // 2, v // 2), ((u + 646) // 2 - 1, (v + 640) // 2 - 1), 1.0, -1)
    return (_blur_wrapped(m, 8.5) * 255 + .5).astype(np.uint8)


@lru_cache(1)
def _grain():
    """The table's own fine grain, about one level: without it the slow cloud draws contour lines on the plain white of the video."""
    g = np.random.default_rng(5)
    tex = sum(w * a / a.std() for w, a in ((w, _blur_wrapped(g.standard_normal((1024, 1024)).astype(np.float32), s))
                                           for s, w in ((.7, .55), (1.6, .6), (4, .45))))
    return (np.clip(1 - .022 * (tex / tex.std() + 2.2), 0, 1) * 255 + .5).astype(np.uint8)


@lru_cache(1)
def _chains():
    """Per size: the period, the mean radius and one row per flake: start height, x0, radius, darkening, three phases."""
    g, out = np.random.default_rng(11), []
    for period, n, radii, dark in SNOW:
        per = int(round(SY / period))
        chain = np.stack([g.uniform(0, period, n), (g.permutation(n) + g.uniform(.1, .9, n)) * SX / n, g.uniform(*radii, n),
                          g.uniform(*dark, n), *g.uniform(0, 2 * np.pi, (3, n))], 1)
        flakes = np.repeat(chain, per, 0)
        flakes[:, 0] += np.tile(np.arange(per), n) * period
        out.append((period, float(np.mean(radii)), flakes))
    return out


def _snow(t, x0, y0, zl):
    """The flakes in view as three quarter-size maps of darkening (uint8, 255 = the whole sun)."""
    w, h, k = W // 4, H // 4, zl / 4
    for period, radius, f in _chains():
        start, cx, r, dark, a, b, c = f.T
        y = (start + period * t) % SY
        turn = 2 * np.pi * y / SY
        x = (cx + 150 * np.sin(turn + a) + 60 * np.sin(2 * turn + b)) % SX
        r, dark = r * (1 + .25 * np.sin(turn + c)), dark * (1 + .25 * np.sin(turn + c + 2))
        m = np.zeros((h, w), np.uint8)
        for tx in range(math.floor((x0 - 80) / SX), math.floor((x0 + W / zl + 80) / SX) + 1):
            for ty in range(math.floor((y0 - 80) / SY), math.floor((y0 + H / zl + 80) / SY) + 1):
                px, py, pr = (x + tx * SX - x0) * k - .375, (y + ty * SY - y0) * k - .375, r * k
                for i in np.nonzero((px > -20) & (px < w + 20) & (py > -20) & (py < h + 20))[0]:
                    cv2.circle(m, (int(px[i] * 16), int(py[i] * 16)), int(pr[i] * 16), int(dark[i] * 255 + .5), -1, cv2.LINE_AA, 4)
        yield cv2.GaussianBlur(m, (0, 0), .45 * radius * k)


def _sample(tile, m):
    return cv2.warpAffine(tile, np.float32(m), (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_WRAP)


def lit(live, cam):
    cx, cy, z = cam
    zl = max(z, .62)                                  # far out the light keeps its size: panes never become a small pattern
    x0, y0, k = cx - 960 / zl, cy - 540 / zl, .5 / zl
    t = (live % LOOP) / LOOP
    out = _sample(_panes(), [[k, -SHEAR * k, (x0 - SHEAR * (y0 + 150)) / 2], [0, k, (y0 + 150) / 2]])
    open_sky = np.full((H // 4, W // 4), 255, np.uint8)
    for m in _snow(t, x0, y0, zl):
        open_sky = cv2.multiply(open_sky, 255 - m, scale=1 / 255)
    out = cv2.multiply(out, cv2.resize(open_sky, (W, H), interpolation=cv2.INTER_LINEAR), scale=1 / 255)
    xs = x0 + np.linspace(0, W, 49, dtype=np.float32) / zl
    ys = y0 + np.linspace(0, H, 28, dtype=np.float32) / zl
    cloud = .96 + .04 * np.sin(2 * np.pi * (xs[None] / 2600 + ys[:, None] / 3400 - t))
    cloud = cv2.resize((cloud * 255).astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR)
    out = cv2.multiply(out, (cloud + .5).astype(np.uint8), scale=1 / 255)
    return cv2.multiply(out, _sample(_grain(), [[1 / zl, 0, x0], [0, 1 / zl, y0]]), scale=1 / 255)
