"""Physics-7 props (halftone cut-outs, Vox style): apple earth moon jupiter newton dynamometer weight block puck sled wheel wardrobe
sole sole-worn nail bearing sandpaper pencils tree plumb brake gear-hot ball ice-sand. Procedural (numpy/cv2 + newscollage.halftone via
g10kit), no letters, no image model. usage: python3 sequences/tools/draw_phys7.py [names...]   (writes sequences/assets/img/<name>.webp)"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from g10kit import *


def shade_cyl(c, x0, x1, lo=0.28, hi=0.95):
    """horizontal cylinder shading across x (light from the upper left)"""
    u = np.clip((c.X - x0) / max(x1 - x0, 1), 0, 1)
    return lo + (hi - lo) * np.clip(1 - ((u - 0.32) / 0.78) ** 2, 0, 1)


def wood(c, m, base, seed, red=0.78, vert=False):
    """wood grain tone inside mask m"""
    n = noise2d(c.H, c.W, 140, 3, seed)
    g = (c.Y if not vert else c.X)
    ring = 0.5 + 0.5 * np.sin(g / 7.0 + n * 14)
    t = base - 0.16 * ring
    c.put(m, t, red=np.where(ring > 0.7, red - 0.14, red))


def apple():
    W, H = 900, 900; c = Cv(W, H, 301)
    body = np.maximum(mell(W, H, 385, 520, 260, 275), mell(W, H, 515, 520, 260, 275))
    body = np.maximum(body, mell(W, H, 450, 600, 300, 215))
    sp = np.maximum(c.sph(450, 540, 330, 0.12, 0.85), 0.08)
    c.put(body, sp, red=np.clip(0.32 + 0.4 * sp, 0, 1), ol=4)
    c.put(mell(W, H, 450, 300, 70, 34), 0.14, cover=False)
    c.put(mpath(W, H, [(450, 300), (462, 230), (486, 170)], 20), 0.1)
    leaf = [(488, 215), (560, 150), (660, 148), (690, 200), (620, 262), (540, 262)]
    c.put(mpoly(W, H, leaf), 0.42, red=0.9, ol=3)
    c.put(mpath(W, H, [(500, 235), (590, 205), (676, 188)], 4), 0.1, cover=False)
    c.put(mell(W, H, 340, 430, 40, 92, -28), 1.0, cover=False)
    c.put(mell(W, H, 450, 835, 300, 24), 0.55, cover=False)
    return c.finish('apple.webp', long=1000)


def _sphere_map(c, cx, cy, r, func):
    """evaluate func(lon, lat) on a sphere seen from the front"""
    dx = (c.X - cx) / r; dy = (c.Y - cy) / r
    z = np.sqrt(np.clip(1 - dx * dx - dy * dy, 0, 1))
    lat = np.arcsin(np.clip(-dy, -1, 1)); lon = np.arctan2(dx, z)
    return func(lon, lat), (dx * dx + dy * dy) < 1


def earth():
    W = H = 1000; c = Cv(W, H, 302); cx = cy = 500; r = 450
    g = noise2d(256, 512, 40, 4, 302)
    def land(lon, lat):
        u = ((lon + 0.6) / (2 * math.pi) + 0.5) % 1.0; v = (0.5 - lat / math.pi)
        mapx = (u * 511).astype(np.float32); mapy = (np.clip(v, 0, 1) * 255).astype(np.float32)
        return cv2.remap(g.astype(np.float32), mapx, mapy, cv2.INTER_LINEAR)
    (gv, inside) = _sphere_map(c, cx, cy, r, land)
    shade = c.sph(cx, cy, r, 0.45, 1.0)
    lm = (gv > 0.5).astype(np.float32); lm = cv2.GaussianBlur(lm, (0, 0), 1.2)
    ocean = 0.62 * shade
    landt = 0.3 * shade + 0.1
    t = ocean * (1 - lm) + landt * lm
    pol = np.clip((np.abs(c.Y - cy) / r - 0.82) * 14, 0, 1)
    t = t * (1 - pol) + 0.97 * pol
    disk = mell(W, H, cx, cy, r, r)
    red = 1 - 0.5 * lm * np.clip(shade * 1.1, 0.4, 1)
    c.put(disk, t, red=red, ol=5)
    c.put(mell(W, H, cx - 150, cy - 170, 70, 40, -35), 1.0, cover=False)
    return c.finish('earth.webp', long=1100)


def moon():
    W = H = 900; c = Cv(W, H, 303); cx = cy = 450; r = 400
    rng = np.random.default_rng(303)
    sh = c.sph(cx, cy, r, 0.4, 1.0)
    nz = noise2d(H, W, 120, 3, 303)
    t = sh * (0.88 - 0.22 * (nz > 0.52).astype(np.float32) * 0.9)
    t = np.clip(t, 0, 1)
    disk = mell(W, H, cx, cy, r, r)
    c.put(disk, t, ol=5)
    for _ in range(26):
        a = rng.random() * 6.28; d = r * 0.86 * math.sqrt(rng.random()); x, y = cx + d * math.cos(a), cy + d * math.sin(a); rr = rng.uniform(16, 62)
        c.put(mell(W, H, x, y, rr, rr), 0.4 * sh[int(y), int(x)] + 0.1, cover=False)
        c.put(np.clip(mell(W, H, x - rr * 0.1, y - rr * 0.14, rr * 0.8, rr * 0.8) * 0, 0, 1), 1, cover=False)
        c.put(mell(W, H, x - rr * 0.22, y - rr * 0.26, rr * 0.5, rr * 0.4), np.clip(sh[int(y), int(x)] + 0.1, 0, 1), cover=False)
    return c.finish('moon.webp', long=900)


def jupiter():
    W = H = 1000; c = Cv(W, H, 304); cx = cy = 500; r = 450
    shade = c.sph(cx, cy, r, 0.45, 1.0)
    nz = noise2d(H, W, 60, 3, 304)
    lat = (c.Y - cy) / r
    band = 0.5 + 0.5 * np.sin(lat * 17 + 1.4 * (nz - 0.5) * 4 + 0.6 * np.sin(c.X / 140))
    t = (0.5 + 0.38 * band) * shade
    disk = mell(W, H, cx, cy, r, r)
    red = np.where(band > 0.62, 0.62, 1.0) * np.ones_like(t)
    spot = mell(W, H, 640, 640, 105, 62, -8)
    t = t * (1 - spot) + 0.34 * spot; red = red * (1 - spot) + 0.32 * spot
    ring = np.clip(mell(W, H, 640, 640, 128, 82, -8) - spot, 0, 1)
    t = t * (1 - ring * 0.7) + 0.8 * ring * 0.7
    c.put(disk, t, red=red, ol=5)
    return c.finish('jupiter.webp', long=1000)


def newton():
    """silhouette portrait in an oval frame: long wig, cravat, coat (a profile bust cut from dark paper)"""
    W, H = 900, 1100; c = Cv(W, H, 305)
    frame = mell(W, H, 450, 560, 400, 500)
    c.put(frame, 0.9, red=0.82, ol=6)
    c.put(mell(W, H, 450, 560, 372, 472), 0.86, red=0.9, ol=0, cover=False)
    # coat + shoulders
    c.put(mpoly(W, H, [(110, 1000), (150, 850), (260, 770), (360, 730), (540, 730), (650, 780), (760, 860), (800, 1000)]), 0.12)
    # wig (long curls both sides)
    wig = [(260, 520), (250, 380), (300, 250), (400, 190), (520, 190), (610, 260), (650, 380), (660, 560), (700, 740), (600, 800), (450, 770), (300, 800), (205, 740)]
    c.put(mpoly(W, H, wig), 0.16)
    for k in range(7):
        y = 330 + k * 62
        c.put(mpath(W, H, [(270 + k * 4, y), (240, y + 30), (275, y + 58)], 5), 0.55, cover=False)
        c.put(mpath(W, H, [(630 - k * 4, y), (662, y + 30), (630, y + 58)], 5), 0.55, cover=False)
    # face (profile facing left: nose protrudes)
    face = [(330, 380), (440, 340), (540, 380), (550, 470), (520, 560), (470, 640), (420, 650), (380, 610), (330, 565), (300, 548), (322, 520), (322, 470)]
    c.put(mpoly(W, H, face), 0.82, red=0.78, ol=3)
    c.put(mell(W, H, 372, 458, 17, 11), 0.15, cover=False)           # eye
    c.put(mpath(W, H, [(340, 424), (384, 416)], 6), 0.12, cover=False)  # brow
    c.put(mpath(W, H, [(400, 590), (440, 598)], 5), 0.2, cover=False)   # mouth
    # cravat
    c.put(mpoly(W, H, [(380, 650), (480, 650), (500, 740), (440, 800), (390, 730)]), 0.95, ol=3)
    c.put(mpath(W, H, [(400, 700), (470, 710)], 4), 0.3, cover=False)
    return c.finish('newton.webp', long=1000)


def dynamometer():
    W, H = 460, 1400; c = Cv(W, H, 306); cx = 230
    c.put(mpath(W, H, [(cx, 60), (cx, 150)], 14), 0.15)
    c.put(mell(W, H, cx, 70, 46, 46), 0.9, ol=5)
    c.put(mell(W, H, cx, 70, 24, 24), 1.0, cover=False)   # hole in ring
    tube = mrect(W, H, cx - 78, 150, cx + 78, 760, 26)
    c.put(tube, shade_cyl(c, cx - 78, cx + 78, 0.4, 1.0), red=0.9, ol=4)
    slot = mrect(W, H, cx - 20, 215, cx + 20, 690, 8)
    c.put(slot, 0.88, cover=False)
    for i in range(13):
        y = 235 + i * 36
        c.put(mline(W, H, (cx - 20, y), (cx - (6 if i % 2 else -4), y), 4), 0.1, cover=False)
    c.put(mline(W, H, (cx - 24, 366), (cx + 24, 366), 7), 0.4, red=0.2, cover=False)   # red pointer
    c.put(mrect(W, H, cx - 78, 720, cx + 78, 775, 14), 0.55, ol=3)
    # spring
    pts = []
    for i in range(23):
        pts.append((cx + (34 if i % 2 else -34), 790 + i * 17))
    c.put(mpath(W, H, pts, 9), 0.25)
    c.put(mline(W, H, (cx, 770), (cx, 790), 10), 0.2)
    c.put(mline(W, H, (cx, 1180), (cx, 1230), 10), 0.2)
    hook = [(cx, 1230), (cx - 3, 1290), (cx - 40, 1330), (cx - 20, 1370), (cx + 22, 1360), (cx + 34, 1325)]
    c.put(mpath(W, H, hook, 12), 0.18)
    return c.finish('dynamometer.webp', long=1400)


def weight():
    W, H = 600, 900; c = Cv(W, H, 307); cx = 300
    c.put(mpath(W, H, [(cx, 50), (cx, 190)], 10), 0.2)
    c.put(mell(W, H, cx, 70, 38, 38), 0.9, ol=5); c.put(mell(W, H, cx, 70, 17, 17), 1.0, cover=False)
    c.put(mell(W, H, cx, 215, 68, 48), 0.6, ol=4)
    body = mpoly(W, H, [(cx - 90, 255), (cx + 90, 255), (cx + 150, 800), (cx - 150, 800)])
    c.put(body, shade_cyl(c, cx - 150, cx + 150, 0.3, 0.95), red=0.62, ol=4)
    c.put(mrect(W, H, cx - 110, 440, cx + 110, 520), 0.92, red=1.0, cover=False)   # label band
    c.put(mell(W, H, cx, 800, 150, 30), 0.35, ol=3)
    c.put(mell(W, H, cx - 40, 340, 20, 60, -8), 1.0, cover=False)
    return c.finish('weight.webp', long=900)


def block():
    W, H = 1400, 820; c = Cv(W, H, 308)
    front = [(110, 330), (1040, 330), (1040, 700), (110, 700)]
    top = [(110, 330), (1040, 330), (1290, 200), (360, 200)]
    side = [(1040, 330), (1290, 200), (1290, 570), (1040, 700)]
    wood(c, np.maximum(mpoly(W, H, front), 0) , 0.62, 11)
    c.put(mpoly(W, H, front), c.tone * 0 + np.clip(0.62 - 0.16 * (0.5 + 0.5 * np.sin(c.Y / 7 + noise2d(H, W, 140, 3, 11) * 14)), 0, 1), red=0.7, ol=4)
    c.put(mpoly(W, H, top), np.clip(0.8 - 0.14 * (0.5 + 0.5 * np.sin(c.X / 9 + noise2d(H, W, 140, 3, 12) * 12)), 0, 1), red=0.8, ol=4)
    c.put(mpoly(W, H, side), np.clip(0.4 - 0.12 * (0.5 + 0.5 * np.sin(c.X / 6 + noise2d(H, W, 140, 3, 13) * 14)), 0, 1), red=0.6, ol=4)
    c.put(mpath(W, H, [(110, 330), (1040, 330)], 6), 0.2, cover=False)
    # screw eye on the right side of the front
    c.put(mell(W, H, 1010, 515, 26, 26), 0.85, ol=3); c.put(mell(W, H, 1010, 515, 12, 12), 0.25, cover=False)
    c.put(mell(W, H, 700, 735, 650, 30), 0.5, cover=False)
    return c.finish('block.webp', long=1400)


def puck():
    W, H = 900, 520; c = Cv(W, H, 309)
    side = np.maximum(mrect(W, H, 80, 190, 820, 360), mell(W, H, 450, 360, 370, 100))
    c.put(side, 0.2 + 0.14 * shade_cyl(c, 80, 820, 0.1, 0.9), ol=4)
    c.put(mell(W, H, 450, 190, 370, 100), 0.16, ol=4)
    c.put(mell(W, H, 450, 190, 300, 70), 0.3, cover=False)
    c.put(mell(W, H, 340, 168, 120, 22, -4), 0.72, cover=False)
    c.put(mell(W, H, 450, 420, 360, 30), 0.55, cover=False)
    return c.finish('puck.webp', long=900)


def sled():
    W, H = 1500, 950; c = Cv(W, H, 310)
    # runners (two, curved up at the front)
    for off, tn in ((0, 0.2), (-55, 0.35)):
        pts = [(1230, 330 + off * 0.2), (1330, 420 + off * 0.2), (1360, 540 + off * 0.2), (1280, 620 + off * 0.2)]
        run = [(150 + off * 0.1, 760 + off * 0.5), (1000, 760 + off * 0.5)] + [(1230 + (p[0] - 1230) * 0.0, 0) for p in []]
        c.put(mpath(W, H, [(140 + off * 0.1, 770 + off), (1020, 770 + off), (1230, 760 + off), (1330, 690 + off), (1350, 580 + off), (1290, 520 + off)], 26), tn, ol=0)
        c.put(mpath(W, H, [(190, 770 + off - 3), (1010, 770 + off - 3)], 6), 0.75, cover=False)
    # posts
    for x in (260, 560, 880, 1100):
        c.put(mrect(W, H, x, 560, x + 34, 770), 0.3, ol=2)
    # seat planks
    for i in range(4):
        y0 = 470 + i * 28
        poly = [(140 + i * 12, y0 + 60), (1130 + i * 6, y0 + 60), (1170 + i * 6, y0), (190 + i * 12, y0)]
        n = noise2d(H, W, 90, 3, 20 + i)
        c.put(mpoly(W, H, poly), np.clip(0.74 - 0.12 * (0.5 + 0.5 * np.sin(c.X / 11 + n * 8)), 0, 1), red=0.62, ol=3)
    # rope
    pts = [(1290, 560), (1380, 450), (1440, 330), (1470, 210), (1400, 150)]
    c.put(mpath(W, H, pts, 9), 0.18)
    c.put(mell(W, H, 700, 840, 640, 30), 0.55, cover=False)
    return c.finish('sled.webp', long=1500)


def wheel():
    W = H = 1000; c = Cv(W, H, 311); cx = cy = 500
    c.put(mell(W, H, cx, cy, 450, 450), 0.14, ol=4)
    c.put(mell(W, H, cx, cy, 392, 392), 1.0, cover=False)
    n = noise2d(H, W, 90, 3, 311)
    c.put(np.clip(mell(W, H, cx, cy, 392, 392), 0, 1), 0.88, cover=False)
    rim = np.clip(mell(W, H, cx, cy, 392, 392) - mell(W, H, cx, cy, 330, 330), 0, 1)
    c.put(rim, np.clip(0.66 - 0.14 * np.sin(np.arctan2(c.Y - cy, c.X - cx) * 18 + n * 6), 0, 1), red=0.62, cover=False)
    for k in range(10):
        a = k * math.pi / 5
        c.put(mline(W, H, (cx, cy), (cx + 350 * math.cos(a), cy + 350 * math.sin(a)), 26), 0.5, red=0.7, ol=2)
    c.put(mell(W, H, cx, cy, 86, 86), 0.7, red=0.5, ol=4)
    c.put(mell(W, H, cx, cy, 32, 32), 0.1, cover=False)
    c.put(mell(W, H, cx - 120, cy - 150, 60, 28, -35), 1.0, cover=False)
    return c.finish('wheel.webp', long=1000)


def wardrobe():
    W, H = 900, 1350; c = Cv(W, H, 312)
    body = mrect(W, H, 120, 90, 780, 1180)
    n = noise2d(H, W, 130, 3, 312)
    c.put(body, np.clip(0.64 - 0.1 * np.sin(c.Y / 9 + n * 8), 0, 1), red=0.72, ol=4)
    c.put(mrect(W, H, 90, 50, 810, 120), 0.82, red=0.75, ol=3)
    c.put(mrect(W, H, 180, 170, 430, 1100), 0.7, red=0.8, ol=3)
    c.put(mrect(W, H, 470, 170, 720, 1100), 0.7, red=0.8, ol=3)
    for x0, x1 in ((205, 405), (495, 695)):
        c.put(mrect(W, H, x0, 210, x1, 560), 0.84, cover=False); c.put(mrect(W, H, x0, 620, x1, 1060), 0.84, cover=False)
    c.put(mell(W, H, 400, 640, 14, 40), 0.1, cover=False); c.put(mell(W, H, 500, 640, 14, 40), 0.1, cover=False)
    for x in (170, 690):
        c.put(mrect(W, H, x, 1180, x + 50, 1290), 0.3, ol=2)
    c.put(mell(W, H, 450, 1300, 400, 24), 0.55, cover=False)
    return c.finish('wardrobe.webp', long=1300)


def _foot(W, H):
    pts = [(450, 60), (590, 90), (650, 230), (640, 430), (610, 600), (570, 800), (560, 980), (500, 1150), (400, 1195), (310, 1140), (270, 960), (300, 800), (330, 600), (290, 420), (260, 270), (320, 110)]
    return pts


def sole(worn=False):
    W, H = 900, 1260; c = Cv(W, H, 313 if not worn else 314)
    pts = _foot(W, H)
    c.put(mpoly(W, H, pts), 0.62, red=0.75, ol=5)
    inner = [((x - 450) * 0.84 + 450, (y - 630) * 0.93 + 630) for x, y in pts]
    c.put(mpoly(W, H, inner), 0.78, cover=False)
    rng = np.random.default_rng(313)
    mask_in = mpoly(W, H, inner)
    for i in range(24):
        y = 150 + i * 42
        if worn and 280 < y < 900:
            continue
        c.put(np.clip(mline(W, H, (320, y), (580, y - 14), 11) * mask_in, 0, 1), 0.12, cover=False)
        c.put(np.clip(mline(W, H, (320, y + 18), (580, y + 4), 5) * mask_in, 0, 1), 0.35, cover=False)
    if worn:
        c.put(np.clip(mell(W, H, 440, 600, 130, 260, 2), 0, 1) * mask_in, 0.9, red=0.7, cover=False)
        c.put(np.clip(mell(W, H, 440, 600, 40, 80, 2), 0, 1) * mask_in, 1.0, cover=False)
    return c.finish('sole-worn.webp' if worn else 'sole.webp', long=1100)


def nail():
    W, H = 420, 1300; c = Cv(W, H, 315); cx = 210
    c.put(mell(W, H, cx, 100, 120, 44), 0.55, ol=4)
    c.put(mell(W, H, cx - 20, 92, 70, 18), 0.95, cover=False)
    shaft = mpoly(W, H, [(cx - 22, 110), (cx + 22, 110), (cx + 18, 1130), (cx, 1230), (cx - 18, 1130)])
    c.put(shaft, shade_cyl(c, cx - 22, cx + 22, 0.35, 0.95), ol=3)
    for y in range(780, 1100, 22):
        c.put(mline(W, H, (cx - 18, y), (cx + 18, y + 7), 4), 0.15, cover=False)
    return c.finish('nail.webp', long=1300)


def bearing():
    W = H = 1000; c = Cv(W, H, 316); cx = cy = 500
    c.put(mell(W, H, cx, cy, 460, 460), 0.46, ol=5)
    c.put(mell(W, H, cx, cy, 392, 392), 0.92, cover=False)
    c.put(mell(W, H, cx, cy, 300, 300), 0.5, ol=3)
    c.put(mell(W, H, cx, cy, 245, 245), 0.9, cover=False)
    ring = np.clip(mell(W, H, cx, cy, 392, 392) - mell(W, H, cx, cy, 300, 300), 0, 1)
    c.put(ring, 0.3, cover=False)
    for k in range(9):
        a = k * 2 * math.pi / 9
        bx, by = cx + 346 * math.cos(a), cy + 346 * math.sin(a)
        c.put(mell(W, H, bx, by, 50, 50), c.sph(bx, by, 50, 0.15, 1.0), ol=3, red=0.7)
    c.put(mell(W, H, cx, cy, 245, 245), 0.9, cover=False)
    c.put(mell(W, H, cx, cy, 110, 110), 1.0, cover=False)
    c.put(np.clip(mell(W, H, cx, cy, 245, 245) - mell(W, H, cx, cy, 110, 110), 0, 1), 0.4, cover=False)
    c.put(mell(W, H, cx, cy, 110, 110), 0.97, cover=False)
    return c.finish('bearing.webp', long=1000)


def sandpaper():
    W, H = 1200, 900; c = Cv(W, H, 317)
    rng = np.random.default_rng(317)
    sheet = mpoly(W, H, [(60, 120), (1100, 70), (1150, 760), (110, 830)])
    grain = (rng.random((H, W)) > 0.68).astype(np.float32)
    grain = cv2.GaussianBlur(grain, (0, 0), 1.0)
    t = 0.74 - 0.5 * grain
    c.put(sheet, t, red=0.8 - 0.1 * grain, ol=3)
    c.put(mpoly(W, H, [(1100, 70), (1150, 760), (1040, 700), (1050, 160)]) * 0, 0.8, cover=False)
    return c.finish('sandpaper.webp', long=1200)


def pencils():
    W, H = 1500, 700; c = Cv(W, H, 318)
    for i in range(4):
        y = 90 + i * 150; x0 = 120 + (i % 2) * 26
        body = mrect(W, H, x0 + 120, y, x0 + 1150, y + 108)
        c.put(body, 0.46 + 0.5 * (shade_cyl(c, 0, 1, 0, 0) * 0 + np.clip(1 - ((c.Y - y - 36) / 84) ** 2, 0, 1)) * 0.5, red=np.where(i % 2 == 0, 0.62, 0.9), ol=3)
        c.put(mline(W, H, (x0 + 130, y + 54), (x0 + 1140, y + 54), 8), 0.12, cover=False)
        c.put(mpoly(W, H, [(x0 + 120, y), (x0 + 120, y + 108), (x0, y + 54)]), 0.78, red=0.7, ol=3)
        c.put(mpoly(W, H, [(x0 + 36, y + 36), (x0 + 36, y + 72), (x0, y + 54)]), 0.1, cover=False)
        c.put(mrect(W, H, x0 + 1150, y - 3, x0 + 1210, y + 111), 0.5, ol=2)
        c.put(mrect(W, H, x0 + 1210, y, x0 + 1270, y + 108, 16), 0.5, red=0.45, ol=2)
    return c.finish('pencils.webp', long=1500)


def tree():
    W, H = 1400, 1600; c = Cv(W, H, 319); rng = np.random.default_rng(319)
    # trunk + branches
    trunk = mpoly(W, H, [(560, 1500), (610, 1100), (590, 800), (640, 680), (760, 680), (810, 800), (790, 1100), (850, 1500)])
    n = noise2d(H, W, 110, 3, 319)
    c.put(trunk, np.clip(0.32 - 0.14 * np.sin(c.X / 8 + n * 9), 0, 1), red=0.68, ol=4)
    c.put(mpath(W, H, [(790, 900), (900, 840), (1010, 780), (1110, 770)], 44), 0.3, red=0.7, ol=2)
    c.put(mpath(W, H, [(610, 960), (520, 900), (420, 870)], 36), 0.3, red=0.7, ol=2)
    # crown: union of blobs
    crown = np.zeros((H, W), np.float32)
    for k in range(34):
        a = rng.random() * 6.28; d = math.sqrt(rng.random()) * 360
        x = 700 + d * math.cos(a) * 1.15; y = 420 + d * math.sin(a) * 0.82; r = rng.uniform(120, 200)
        crown = np.maximum(crown, mell(W, H, x, y, r, r))
    leafy = 0.58 + 0.22 * (noise2d(H, W, 60, 3, 320) - 0.5) * 2
    shade = np.clip(0.55 + 0.45 * (c.Y - 80) / 700, 0.45, 1)
    c.put(crown, np.clip(leafy * shade * 0.9, 0, 1), red=0.9, ol=5)
    for k in range(40):
        a = rng.random() * 6.28; d = math.sqrt(rng.random()) * 330
        x = 700 + d * math.cos(a) * 1.1; y = 420 + d * math.sin(a) * 0.78
        c.put(mell(W, H, x, y, 46, 30, rng.uniform(-40, 40)), 0.36, cover=False)
    # ground
    c.put(mell(W, H, 700, 1530, 640, 48), 0.5, cover=False)
    for k in range(60):
        x = 120 + rng.random() * 1160
        c.put(mline(W, H, (x, 1525), (x + rng.uniform(-14, 14), 1480 - rng.random() * 40), 5), 0.25, cover=True)
    return c.finish('tree.webp', long=1600)


def plumb():
    W, H = 500, 1500; c = Cv(W, H, 321); cx = 250
    c.put(mrect(W, H, cx - 90, 40, cx + 90, 100, 10), 0.6, red=0.7, ol=3)
    c.put(mline(W, H, (cx, 100), (cx, 1080), 5), 0.1)
    bob = mpoly(W, H, [(cx - 80, 1080), (cx + 80, 1080), (cx + 60, 1260), (cx, 1440), (cx - 60, 1260)])
    c.put(bob, shade_cyl(c, cx - 80, cx + 80, 0.3, 0.97), red=0.7, ol=4)
    c.put(mell(W, H, cx, 1080, 80, 22), 0.55, ol=3)
    c.put(mrect(W, H, cx - 80, 1160, cx + 80, 1178), 0.08, cover=False)
    return c.finish('plumb.webp', long=1500)


def brake():
    W = H = 1000; c = Cv(W, H, 322); cx = cy = 500
    c.put(mell(W, H, cx, cy, 440, 440), 0.5, ol=5)
    c.put(mell(W, H, cx, cy, 330, 330), 0.9, cover=False)
    c.put(np.clip(mell(W, H, cx, cy, 440, 440) - mell(W, H, cx, cy, 330, 330), 0, 1), 0.52, cover=False)
    for k in range(24):
        a = k * math.pi / 12
        c.put(mell(W, H, cx + 385 * math.cos(a), cy + 385 * math.sin(a), 15, 15), 0.96, cover=False)
    c.put(mell(W, H, cx, cy, 130, 130), 0.36, ol=4)
    for k in range(5):
        a = k * 2 * math.pi / 5
        c.put(mell(W, H, cx + 76 * math.cos(a), cy + 76 * math.sin(a), 17, 17), 0.95, cover=False)
    cal = [(640, 150), (900, 280), (900, 520), (640, 640), (700, 500), (700, 300)]
    c.put(mpoly(W, H, cal), 0.6, red=0.28, ol=4)
    return c.finish('brake.webp', long=1000)


def gear_hot():
    W = H = 1000; c = Cv(W, H, 323); cx = cy = 500
    n = 14
    pts = []
    for i in range(n * 4):
        a = i * 2 * math.pi / (n * 4); ph = i % 4
        r = 440 if ph in (1, 2) else 360
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    sh = c.sph(cx, cy, 420, 0.3, 0.9)
    c.put(mpoly(W, H, pts), np.clip(sh * 0.85, 0.12, 1), red=np.clip(0.3 + 0.35 * sh, 0, 1), ol=4)
    c.put(mell(W, H, cx, cy, 280, 280), 0.5, red=0.25, cover=False)
    c.put(mell(W, H, cx, cy, 120, 120), 0.12, ol=3)
    for k in range(6):
        a = k * math.pi / 3 + 0.3
        c.put(mell(W, H, cx + 200 * math.cos(a), cy + 200 * math.sin(a), 46, 46), 0.9, red=0.8, cover=False)
    return c.finish('gear-hot.webp', long=1000)


def ball():
    W = H = 800; c = Cv(W, H, 324); cx = cy = 400; r = 340
    sp = c.sph(cx, cy, r, 0.5, 1.0)
    c.put(mell(W, H, cx, cy, r, r), sp, red=0.7, ol=5)
    for (px, py, s) in ((400, 400, 92), (400, 150, 70), (170, 340, 66), (630, 340, 66), (240, 600, 62), (560, 600, 62)):
        pts = [(px + s * math.cos(-math.pi / 2 + k * 2 * math.pi / 5), py + s * math.sin(-math.pi / 2 + k * 2 * math.pi / 5)) for k in range(5)]
        c.put(mpoly(W, H, pts) * mell(W, H, cx, cy, r - 6, r - 6), 0.12, cover=False)
    c.put(mell(W, H, 300, 280, 48, 26, -35), 1.0, cover=False)
    return c.finish('ball.webp', long=800)


def ice_sand():
    W, H = 1400, 800; c = Cv(W, H, 325); rng = np.random.default_rng(325)
    slab = mpoly(W, H, [(80, 220), (1250, 160), (1330, 640), (140, 700)])
    n = noise2d(H, W, 160, 3, 325)
    c.put(slab, np.clip(0.9 - 0.12 * n, 0, 1), red=0.9, ol=4)
    for k in range(5):
        x = rng.uniform(200, 1200); y = rng.uniform(260, 600)
        c.put(mpath(W, H, [(x, y), (x + rng.uniform(-90, 90), y + rng.uniform(20, 90)), (x + rng.uniform(-150, 150), y + rng.uniform(80, 170))], 4), 0.5, cover=False)
    sand = np.zeros((H, W), np.float32)
    for k in range(900):
        x = rng.normal(640, 240); y = rng.normal(430, 90)
        if 150 < x < 1230 and 240 < y < 640:
            sand[int(y), int(x)] = 1
    sand = cv2.GaussianBlur(sand, (0, 0), 3.2) * 6
    c.put(np.clip(sand, 0, 1) * slab, 0.2, red=0.55, cover=False)
    return c.finish('ice-sand.webp', long=1400)


ALL = [apple, earth, moon, jupiter, newton, dynamometer, weight, block, puck, sled, wheel, wardrobe, sole, lambda: sole(True), nail, bearing, sandpaper, pencils, tree, plumb, brake, gear_hot, ball, ice_sand]


if __name__ == '__main__':
    want = set(sys.argv[1:])
    for f in ALL:
        nm = f.__name__ if f.__name__ != '<lambda>' else 'sole-worn'
        if want and nm not in want:
            continue
        print(nm, f(), flush=True)
