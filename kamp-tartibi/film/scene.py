"""One picture of the film: render(g, live) -> uint8 RGB 1080x1920."""
import math
from functools import lru_cache

import cv2
import numpy as np

from film import s1, s2, s3, s4, s5, s6, s7, timeline as T
from kit import light, stage

SCENES = {'s1': s1, 's2': s2, 's3': s3, 's4': s4, 's5': s5, 's6': s6, 's7': s7}
SHUTTER, MARGIN = .45, 150


def _seen(box, cam):
    cx, cy, z = cam
    hw, hh = 960 / z + MARGIN, 540 / z + MARGIN
    return box[0] < cx + hw and box[2] > cx - hw and box[1] < cy + hh and box[3] > cy - hh


def draw(fr, g, live, g0=None):
    """Everything at film frame g (may be fractional, for the blur); g0 is the picture's own frame."""
    for key, mod in SCENES.items():
        if _seen(mod.BOX, fr.cam):
            mod.draw(fr, g - T.START[key], live, live - (g if g0 is None else g0))
    x, y, R = T.hero(g)
    fr.bead(x, y, 60, 'amber', R)


def camera_way(g):
    """How far (screen px) the picture's corners travel while the shutter is open."""
    ca, cb = T.camera(g - SHUTTER / 2), T.camera(g + SHUTTER / 2)
    return max(math.hypot((ca[0] + sx / ca[2] - cb[0]) * cb[2] - sx, (ca[1] + sy / ca[2] - cb[1]) * cb[2] - sy)
               for sx in (-960, 960) for sy in (-540, 540))


def table_light(g, live, blur=True):
    """The lit map lies on the table, so a moving camera smears it; things that move alone do not."""
    px = camera_way(g) if blur else 0
    if px <= 6:
        return light.lit(live, T.camera(g))
    m = min(10, math.ceil(px / 10))
    total = np.zeros((1080, 1920), np.uint16)
    for i in range(m):
        cv2.add(total, light.lit(live, T.camera(g - SHUTTER / 2 + SHUTTER * (i + .5) / m)), total, dtype=cv2.CV_16U)
    return cv2.convertScaleAbs(total, alpha=1 / m)


def movement(g):
    """The largest way (screen px) anything goes while the shutter is open."""
    a, b = g - SHUTTER / 2, g + SHUTTER / 2
    ca, cb = T.camera(a), T.camera(b)

    def way(p, q):
        return math.hypot((q[0] - cb[0]) * cb[2] - (p[0] - ca[0]) * ca[2], (q[1] - cb[1]) * cb[2] - (p[1] - ca[1]) * ca[2])
    most = camera_way(g)
    most = max(most, way(T.where(a), T.where(b)))
    for key, mod in SCENES.items():
        if _seen(mod.BOX, T.camera(g)):
            p, q = mod.movers(a - T.START[key]), mod.movers(b - T.START[key])
            if len(p) == len(q):
                most = max([most] + [way(u, v) for u, v in zip(p, q)])
    return most


@lru_cache(1)
def _frame():
    return stage.Frame()


def render(g, live=None, blur=True):
    live = g if live is None else live
    fr, cam = _frame(), T.camera(g)
    px = movement(g) if blur else 0
    n = 1 if px <= 2.5 else min(32, math.ceil(px / 2.5))
    if n == 1:
        fr.begin(cam)
        draw(fr, g, live)
        return fr.finish(table_light(g, live, blur))
    times = [g - SHUTTER / 2 + SHUTTER * (i + .5) / n for i in range(n)]
    layers = stage.expose(fr, [(T.camera(t), lambda fr, t=t: draw(fr, t, live, g)) for t in times])
    return fr.finish(table_light(g, live), *layers)
