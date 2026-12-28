"""The two round white dishes, seen from straight above: the dish of the day and the dish of the hour.

    python3 blender/dishes.py [dish_day] [dish_hour]          DRAFT=/folder for quick pictures
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rig                                           # noqa: E402
import things as T                                   # noqa: E402

HIGH = 0.16                                          # the dish's face over the table
HALF = 0.34                                          # half-width of the groove
DEEP = 0.085
ALBEDO = (0.918, 0.928, 0.945)


def profile(R, rg):
    """[(radius, z, tint)] from the middle out and under the edge; tint 0 = face, 1 = bottom of the groove."""
    p = [(0.0, HIGH, 0), (0.5, HIGH, 0), (1.5, HIGH, 0), (rg - HALF - 0.06, HIGH, 0)]
    for x in np.linspace(-HALF, HALF, 61):
        k = 0.5 * (1 + math.cos(math.pi * x / HALF))
        p.append((rg + x, HIGH - DEEP * k ** 0.9, k))
    p += [(rg + HALF + 0.03, HIGH, 0), (R - 0.10, HIGH, 0)]
    r = 0.085                                        # the rounded edge
    for a in np.linspace(math.pi / 2, -math.radians(25), 22)[1:]:
        p.append((R - r + r * math.cos(a), HIGH - r + r * math.sin(a), 0))
    p += [(R - 0.07, 0.012, 0), (R - 0.16, 0.0, 0)]
    return p


def dish(name, box, R, rg):
    rig.reset()
    P = profile(R, rg)
    m = T.vcol(rig.mat("porcelain", ALBEDO, rough=0.62, spec=0.22))
    o = rig.lathe(name, [(r, z) for r, z, _ in P], m, steps=360)
    n = len(P)
    tint = np.array([t for _, _, t in P])
    base, low = np.ones(3), np.array((0.945, 0.962, 0.992))                # the groove is a breath bluer
    col = np.ones((360 * n, 4), np.float32)
    col[:, :3] = np.tile(base + (low - base) * tint[:, None] ** 0.8, (360, 1))
    att = o.data.attributes.new("col", "FLOAT_COLOR", "POINT")
    att.data.foreach_set("color", col.ravel())
    T.shoot(name, box, box, warm=1)
    soft_shadow(rig.ASSETS / f"{name}_s.png", R * 100)


def soft_shadow(path, radius):
    """Add under the rendered shadow a wider, soft one, so that the white dish stands off the white table:
    strongest along the lower right edge."""
    a = np.array(Image.open(path).convert("RGB")).astype(np.float32) / 255
    h, w = a.shape[:2]
    px = rig.PX
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    def disc(dx, dy, r, blur):
        d = np.hypot(xx + 0.5 - w / 2 - dx * px, yy + 0.5 - h / 2 - dy * px)
        return ndimage.gaussian_filter(np.clip(r * px - d + 0.5, 0, 1), blur * px)

    wide = disc(11, 13, radius - 2, 9.5)
    near = disc(3.5, 4, radius - 1, 2.6)
    a[..., 0] = 1 - (1 - a[..., 0]) * (1 - 0.74 * wide) * (1 - 0.42 * near)
    a[..., 1] = np.maximum(a[..., 1], 0.34 * disc(4, 5, radius, 6.0))
    edge = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy))
    a *= T.smoothstep(0, 9 * px, edge)[..., None]
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path, optimize=True)


ALL = dict(dish_day=lambda: dish("dish_day", 900, 4.15, 3.50), dish_hour=lambda: dish("dish_hour", 830, 3.78, 3.18))

if __name__ == "__main__":
    for n in sys.argv[1:] or ALL:
        ALL[n]()
