"""Grade-10 thematic objects (halftone cut-outs): coins bank amphitheatre ball-bounce bacteria chessboard dominoes
nautilus pinecone pisa abacus pocket-watch calculator. newscollage.halftone via drawkit/g10kit. usage: [names...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from g10kit import *

def coins():
    W, H = 1400, 1150; c = Cv(W, H, 201); rng = np.random.default_rng(201)
    def coin_stack(cx, y0, rx, n, th, redevery=3, detail=False):
        ry = rx * 0.27
        for i in range(n):
            y = y0 - i * th; x = cx + rng.integers(-10, 11)
            side = np.maximum(mrect(W, H, x - rx, y, x + rx, y + th), mell(W, H, x, y + th, rx, ry))
            u = (c.X - x) / rx
            cyl = 0.22 + 0.6 * np.clip(1 - ((u + 0.4) / 1.15) ** 2, 0, 1)
            cyl = cyl * (0.82 + 0.18 * (np.sin(c.X * 0.55) > 0))
            c.put(side, cyl, ol=2)
            top = mell(W, H, x, y, rx, ry)
            tv = 0.88 - 0.12 * np.clip((c.X - x) / rx, 0, 1)
            c.put(top, tv, red=(0.62 if i % redevery == 1 else None), ol=2)
            ring = mell(W, H, x, y, rx * 0.8, ry * 0.8) - mell(W, H, x, y, rx * 0.74, ry * 0.74)
            c.put(np.clip(ring, 0, 1), 0.3, cover=False)
            if detail or i == n - 1:
                pts = []
                for k in range(10):
                    r = rx * (0.5 if k % 2 == 0 else 0.22); a = -math.pi / 2 + k * math.pi / 5
                    pts.append((x + r * math.cos(a), y + r * ry / rx * math.sin(a)))
                c.put(mpoly(W, H, pts), 0.35, cover=False)
        return y0 - n * th
    coin_stack(560, 1020, 300, 10, 48)
    coin_stack(1090, 1050, 170, 5, 30, redevery=2)
    # coin on edge, leaning on the small stack
    cx, cy, r = 1130, 650, 150
    c.put(mell(W, H, cx + 24, cy + 4, 140, r, 8), 0.2, ol=2)
    c.put(mell(W, H, cx, cy, 140, r, 8), np.clip(0.9 - 0.25 * (c.X - cx) / 200, 0, 1), red=0.6, ol=2)
    c.put(np.clip(mell(W, H, cx, cy, 112, 122, 8) - mell(W, H, cx, cy, 104, 114, 8), 0, 1), 0.3, cover=False)
    pts = [(cx + (45 if k % 2 == 0 else 20) * math.cos(-1.57 + k * .628), cy + (50 if k % 2 == 0 else 22) * math.sin(-1.57 + k * .628)) for k in range(10)]
    c.put(mpoly(W, H, pts), 0.35, cover=False)
    # shadow ground
    sh = mell(W, H, 700, 1085, 640, 38); c.put(sh, 0.55, cover=False)
    return c.finish('coins.webp', long=1400)

def bank():
    W, H = 1400, 1150; c = Cv(W, H, 202)
    # steps
    for i in range(4):
        c.put(mrect(W, H, 80 + i * 45, 1040 - i * 45, 1320 - i * 45, 1090 - i * 45), 0.72 - 0.05 * i, ol=2)
    base_y = 1040 - 4 * 45 + 5
    # columns
    xs = np.linspace(260, 1140, 6)
    top_y = 460
    for x in xs:
        u = (c.X - x) / 52
        body = mrect(W, H, x - 52, top_y, x + 52, base_y - 40)
        sh = 0.3 + 0.62 * np.clip(1 - ((u + 0.35) / 1.2) ** 2, 0, 1)
        sh = sh * (0.78 + 0.22 * (np.sin(u * 14) > -0.2))
        c.put(body, sh, ol=2)
        c.put(mrect(W, H, x - 70, top_y - 26, x + 70, top_y + 4), 0.8, ol=2)
        c.put(mrect(W, H, x - 68, base_y - 60, x + 68, base_y - 4), 0.75, ol=2)
    # entablature + pediment
    c.put(mrect(W, H, 150, 380, 1250, 450), 0.82, ol=3)
    for x in np.arange(170, 1240, 44):
        c.put(mrect(W, H, x, 392, x + 22, 436), 0.4, cover=False)
    tri = [(110, 380), (700, 90), (1290, 380)]
    c.put(mpoly(W, H, tri), 0.86, red=0.78, ol=3)
    c.put(mpoly(W, H, [(190, 360), (700, 150), (1210, 360)]), 0.93, red=0.97, ol=0, cover=False)
    c.put(mell(W, H, 700, 280, 62, 62), 0.6, red=0.55, ol=3)
    c.put(mell(W, H, 700, 280, 34, 34), 0.95, ol=2)
    # door
    c.put(mrect(W, H, 640, 700, 760, base_y - 60, 0), 0.2, ol=2)
    return c.finish('bank.webp', long=1400)

def amphitheatre():
    W, H = 1500, 1100; c = Cv(W, H, 203); cx, cy, a, b = 750, 550, 700, 500
    r = np.sqrt(((c.X - cx) / a) ** 2 + ((c.Y - cy) / b) ** 2)
    th = np.arctan2((c.Y - cy) / b, (c.X - cx) / a)
    tone = np.ones_like(r); red = np.ones_like(r)
    arena = r < 0.34
    tone = np.where(arena, 0.86, tone); red = np.where(arena, 0.66, red)
    wall = (r >= 0.34) & (r < 0.39); tone = np.where(wall, 0.18, tone)
    seats = (r >= 0.39) & (r < 0.93)
    row = ((r - 0.39) / 0.54 * 10)
    rf = row - np.floor(row)
    st = 0.82 - 0.5 * np.clip(rf * 1.6, 0, 1) ** 1.5
    # radial stairways
    sec = np.abs(((th / (2 * math.pi) * 24) % 1) - 0.5)
    st = np.where(sec > 0.46, 0.35, st)
    tone = np.where(seats, st, tone)
    band = (r >= 0.93) & (r < 1.0)
    arc = np.abs(((th / (2 * math.pi) * 64) % 1) - 0.5)
    tone = np.where(band, np.where(arc < 0.28, 0.75, 0.15), tone)
    red = np.where((r > 0.39) & (r < 0.93) & (row > 4) & (row < 6), 0.78, red)
    m = jag_mask((r < 1.0).astype(np.float32), 203, 0.2)
    tone = np.where(r < 1, tone, 1)
    c.tone = tone.astype(np.float32); c.red = red.astype(np.float32); c.cover = m
    # shade: vignette darker bottom-right
    c.tone = np.clip(c.tone - 0.12 * np.clip((c.X - cx) / a + (c.Y - cy) / b, 0, 2) * 0.5, 0, 1)
    return c.finish('amphitheatre.webp', long=1500, cell=7.5)

def ball_bounce():
    W, H = 1500, 950; c = Cv(W, H, 204)
    gy = 860
    c.put(mrect(W, H, 40, gy, 1460, gy + 14), 0.1)
    hs = [640, 380, 225, 130, 70]; x = 120; xs = []
    pts_all = []
    for i, h in enumerate(hs):
        w = 420 * (0.88 ** i)
        xs.append((x, w))
        x += w
    for i, ((x0, w), h) in enumerate(zip(xs, hs)):
        for k in range(0, 40):
            t = k / 40
            px = x0 + w * t; py = gy - 4 * h * t * (1 - t)
            if k % 2 == 0 and not (i == 0 and t < 0.1):
                c.put(mell(W, H, px, py, 6, 6), 0.1, cover=True)
        # apex ghost ball
        r = 62 if i == 0 else 46 - i * 3
        apx, apy = x0 + w / 2, gy - h
        if i > 0:
            c.put(mell(W, H, apx, apy - r + 20 * 0, r, r), c.sph(apx, apy, r, 0.5, 1.0) * 0 + 0.82, ol=3, red=0.7)
        # contact shadow
        c.put(mell(W, H, x0 + w, gy + 7, 46 - i * 5, 8), 0.3, cover=False)
        # height tick
        c.put(mline(W, H, (apx, apy + 70 if i == 0 else apy + r + 6), (apx, gy - 6), 3), 0.2, cover=True) if False else None
    # main ball at left apex (big, shaded)
    R = 100; bx, by = 120 + 0, 150
    bx, by = xs[0][0] + xs[0][1] / 2, gy - hs[0] - 10
    sp = c.sph(bx, by, R, 0.12, 1.0)
    c.put(mell(W, H, bx, by, R, R), sp, red=np.where(sp < 0.6, 0.6, 0.85), ol=4)
    # seam
    seam = np.clip(mpath(W, H, [(bx + R * 0.9 * math.cos(a), by + R * 0.9 * math.sin(a) * 0.4 + 0) for a in np.linspace(math.pi, 2 * math.pi, 40)] if False else [(bx - R, by), (bx - R / 2, by + 18), (bx, by + 24), (bx + R / 2, by + 18), (bx + R, by)], 4), 0, 1)
    c.put(seam, 0.1, cover=False)
    c.put(mell(W, H, bx - 36, by - 40, 22, 14, -30), 1.0, cover=False)
    return c.finish('ball-bounce.webp', long=1500)

def bacteria():
    W, H = 1300, 1300; c = Cv(W, H, 205); rng = np.random.default_rng(205); cx = cy = 650
    d = np.hypot(c.X - cx, c.Y - cy)
    disk = (d < 600).astype(np.float32)
    c.put(mell(W, H, cx, cy, 600, 600), 0.68, ol=4)
    c.put(mell(W, H, cx, cy, 560, 560), 0.9, red=0.8, ol=2)
    # agar mottling
    nz = noise2d(H, W, 140, 3, 205)
    c.tone = np.where(d < 556, np.clip(c.tone - 0.12 * nz, 0, 1), c.tone)
    glass = np.clip(np.cos(np.arctan2(c.Y - cy, c.X - cx) + 2.4), 0, 1) ** 6 * ((d > 565) & (d < 596))
    c.tone = np.where(glass > 0.3, 1.0, c.tone)
    # colonies and dividing cells
    def cell_(x, y, ang, L, w, split):
        a = math.radians(ang); dx, dy = math.cos(a) * L / 2, math.sin(a) * L / 2
        p, q = (x - dx, y - dy), (x + dx, y + dy)
        m = mline(W, H, p, q, w * 2); m = np.maximum(m, mell(W, H, *p, w, w)); m = np.maximum(m, mell(W, H, *q, w, w))
        c.put(m, 0.22, red=0.55, ol=3)
        c.put(np.clip(mline(W, H, (x - dx * .8, y - dy * .8 - 3), (x + dx * .8, y + dy * .8 - 3), w * 0.7), 0, 1), 0.6, cover=False)
        if split:
            nx, ny = -math.sin(a) * w * 1.1, math.cos(a) * w * 1.1
            c.put(mline(W, H, (x + nx, y + ny), (x - nx, y - ny), 4), 0.95, cover=False)
    placed = []
    for i in range(70):
        for _ in range(30):
            t = rng.random() * 2 * math.pi; rr = 520 * math.sqrt(rng.random())
            x, y = cx + rr * math.cos(t), cy + rr * math.sin(t)
            if all(math.hypot(x - px, y - py) > 95 for px, py in placed):
                placed.append((x, y)); break
        else:
            continue
        cell_(x, y, rng.uniform(0, 180), rng.uniform(46, 78) * (1.4 if i % 4 == 0 else 1), rng.uniform(13, 18), i % 4 == 0)
    # a colony cluster
    for k in range(50):
        t = rng.random() * 6.28; rr = 70 * math.sqrt(rng.random())
        c.put(mell(W, H, 420 + rr * math.cos(t), 430 + rr * math.sin(t), 11, 11), 0.25, red=0.6, ol=2)
    return c.finish('bacteria.webp', long=1300)

def chessboard():
    W, H = 1500, 1050; c = Cv(W, H, 206); rng = np.random.default_rng(206)
    def P(i, j):  # board coords 0..8 -> screen perspective
        u, v = i / 8, j / 8
        top, bot = 330, 960
        wtop, wbot = 760, 1380
        y = top + (bot - top) * math.copysign(abs(v) ** 0.92, v)
        wd = wtop + (wbot - wtop) * v
        x = 750 + (u - 0.5) * wd
        return (x, y)
    # thickness
    brd = [P(-.25, -.25), P(8.25, -.25), P(8.25, 8.25), P(-.25, 8.25)]
    c.put(mpoly(W, H, [(brd[3][0], brd[3][1]), (brd[2][0], brd[2][1]), (brd[2][0] - 8, brd[2][1] + 60), (brd[3][0] + 8, brd[3][1] + 60)]), 0.22, ol=2)
    c.put(mpoly(W, H, brd), 0.45, ol=3)
    for j in range(8):
        for i in range(8):
            q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]
            dark = (i + j) % 2 == 1
            c.put(mpoly(W, H, q), 0.2 if dark else 0.95, red=0.6 if (dark and False) else None)
    # grains: squares 1..6 of the first row get 1,2,4,8,16,32 grains
    for n in range(6):
        cnt = 2 ** n
        i = n; q = [P(i, 7), P(i + 1, 7), P(i + 1, 8), P(i, 8)]
        cxq = sum(p[0] for p in q) / 4; cyq = sum(p[1] for p in q) / 4
        wq = q[1][0] - q[0][0]; hq = q[3][1] - q[0][1]
        for k in range(cnt):
            if cnt <= 8:
                gx = cxq + (rng.random() - .5) * wq * 0.55; gy = cyq + (rng.random() - .5) * hq * 0.5
            else:
                gx = cxq + (rng.random() - .5) * wq * 0.75; gy = cyq + (rng.random() - .5) * hq * 0.7
            gr = wq * (0.07 if cnt <= 8 else 0.045)
            dark = (i + 7) % 2 == 1
            c.put(mell(W, H, gx, gy, gr * 1.3, gr * 0.7, rng.uniform(-30, 30)), 0.85 if dark else 0.55, red=None if dark else 0.7, ol=2, olval=0.08 if not dark else 0.95, cover=False)
    return c.finish('chessboard.webp', long=1500, cell=7.5)

def dominoes():
    W, H = 1500, 800; c = Cv(W, H, 207); gy = 700
    c.put(mrect(W, H, 20, gy, 1480, gy + 10), 0.15)
    angs = [0, 0, 4, 11, 22, 38, 58, 80]
    pip = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, -1), (-1, 1), (1, 1)],
           5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)], 6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)]}
    bw, bh, dep = 130, 300, 40
    x = 90
    rng = np.random.default_rng(7)
    for k, a in enumerate(angs):
        px, py = x + k * 150 + (k > 5) * 40 * (k - 5), gy
        def T(lx, ly):  # local: x across (-bw/2..bw/2), y up from base (0..bh)
            return rot_pts([(px + lx, py - ly)], px + bw / 2, py, a)[0]
        # right side (thickness): drawn to the right/back
        side = mpoly(W, H, [T(bw / 2, 0), T(bw / 2 + dep * .5, dep * .5), T(bw / 2 + dep * .5, bh + dep * .5), T(bw / 2, bh)])
        c.put(side, 0.25, ol=2)
        top = mpoly(W, H, [T(-bw / 2, bh), T(bw / 2, bh), T(bw / 2 + dep * .5, bh + dep * .5), T(-bw / 2 + dep * .5, bh + dep * .5)])
        c.put(top, 0.5, ol=2)
        face = mpoly(W, H, [T(-bw / 2, 0), T(bw / 2, 0), T(bw / 2, bh), T(-bw / 2, bh)])
        c.put(face, 0.93, red=0.82 if k % 3 == 1 else None, ol=3)
        c.put(mpath(W, H, [T(-bw / 2 + 10, bh / 2), T(bw / 2 - 10, bh / 2)], 6), 0.12, cover=False)
        for half, n in ((0, int(rng.integers(1, 7))), (1, int(rng.integers(1, 7)))):
            cy0 = bh * (0.25 if half == 0 else 0.75)
            for (ix, iy) in pip[n]:
                p = T(ix * 28, cy0 + iy * -30 * 0.8 * -1)
                c.put(mell(W, H, p[0], p[1], 12, 12), 0.1, cover=False)
    return c.finish('dominoes.webp', long=1500, cell=7.0)

def nautilus():
    W, H = 1300, 1300; c = Cv(W, H, 208); cx, cy = 560, 700
    b = math.log(1.618) / (math.pi / 2); a0 = 11
    r = lambda t: a0 * math.exp(b * t)
    pt = lambda t, tt=None: (cx + r(t) * math.cos(t - 0.6), cy - r(t) * math.sin(t - 0.6))
    t1 = 4 * math.pi + 0.2
    ts = np.linspace(-2 * math.pi, t1, 500)
    outer = [pt(t) for t in ts]; inner = [pt(t - 2 * math.pi) for t in ts[::-1]]
    shell = mpoly(W, H, outer + inner)
    # shading across the whorl
    d = np.hypot(c.X - cx, c.Y - cy)
    c.put(shell, 0.9 - 0.25 * np.clip(d / 600, 0, 1), red=0.75, ol=5)
    # septa
    for t in np.arange(-0.6, t1 - 0.2, 0.36):
        p0 = pt(t - 2 * math.pi); p1 = pt(t)
        mid = ((p0[0] + p1[0]) / 2 + (p1[1] - p0[1]) * 0.12, (p0[1] + p1[1]) / 2 - (p1[0] - p0[0]) * 0.12)
        sp = spline([p0, mid, p1], 10) if True else [p0, p1]
        c.put(mpath(W, H, sp, 5), 0.1, cover=False)
        c.put(mpath(W, H, [(x + 5, y + 5) for x, y in sp], 6), 0.7, cover=False)
    # outer shell stripes (red banding) near outer edge of last whorl
    for t in np.arange(1.0, t1 - 0.2, 0.45):
        p1 = pt(t); p0 = pt(t - 0.5)
        pass
    c.put(mpath(W, H, outer[200:], 7), 0.05, cover=False)
    return c.finish('nautilus.webp', long=1300)

def pinecone():
    W, H = 1000, 1400; c = Cv(W, H, 209); rng = np.random.default_rng(209); cx = 500
    top, bot = 170, 1250
    def wid(y):
        t = (y - top) / (bot - top)
        return 330 * math.sin(math.pi * min(max(t, 0), 1) ** 0.75) ** 0.8 + 18
    # base silhouette
    pts = [(cx - wid(y), y) for y in np.linspace(top, bot, 80)] + [(cx + wid(y), y) for y in np.linspace(bot, top, 80)]
    c.put(mpoly(W, H, pts), 0.22, ol=4)
    rows = 15; golden = 137.5
    items = []
    n = 0
    for j in range(rows * 12):
        y = top + 40 + (bot - top - 90) * (j / (rows * 12))
        phi = math.radians(j * golden)
        cs = math.cos(phi)
        if cs < -0.15: continue
        items.append((y, phi, cs))
    items.sort(key=lambda z: z[0])
    for y, phi, cs in items:
        w = wid(y); x = cx + w * math.sin(phi) * 0.92
        sw = 74 * (0.5 + 0.5 * max(cs, 0.05)) * (0.55 + 0.45 * w / 330)
        sh = sw * 1.35
        pts = [(x, y - sh * 0.4), (x + sw * 0.5, y - sh * 0.05), (x + sw * 0.3, y + sh * 0.55), (x, y + sh * 0.75), (x - sw * 0.3, y + sh * 0.55), (x - sw * 0.5, y - sh * 0.05)]
        v = 0.3 + 0.45 * max(cs, 0) + 0.15 * (-math.sin(phi) < 0) * 0
        grad = np.clip(0.28 + 0.6 * (1 - np.clip((c.Y - (y - sh * 0.4)) / (sh * 1.15), 0, 1)) * 0.8 + 0.1 * cs, 0, 1)
        c.put(mpoly(W, H, pts), grad, red=0.7 if cs > 0.2 else None, ol=2, olval=0.07)
    c.put(mrect(W, H, cx - 26, top - 60, cx + 26, top + 30), 0.3, ol=3)
    return c.finish('pinecone.webp', long=1400, cell=6.5)

def pisa():
    W, H = 900, 1500; c = Cv(W, H, 210); cx = 450
    tiers = 8; base = 1300; top = 200
    th = (base - top - 120) / tiers
    # build upright tower in canvas c, then shear
    y = base
    def cyl(x0, x1, y0, y1, lo=0.3, hi=0.95):
        u = (c.X - x0) / (x1 - x0)
        sh = lo + (hi - lo) * np.clip(1 - ((u - 0.35) / 0.8) ** 2, 0, 1)
        c.put(mrect(W, H, x0, y1, x1, y0), sh, ol=2)
    cyl(cx - 160, cx + 160, base, base - th * 1.15)
    for i in range(1, tiers - 1):
        y1 = base - th * 1.15 - (i - 1) * th; y0 = y1 - th
        hw = 150 if i < tiers - 2 else 140
        cyl(cx - hw, cx + hw, y1, y0)
        # arcade
        n = 12
        for k in range(n):
            xa = cx - hw + 12 + k * (2 * hw - 24) / n
            wd = (2 * hw - 24) / n * 0.5
            col = mrect(W, H, xa, y0 + 12, xa + wd, y1 - 10)
            c.put(col, 0.1, cover=False)
        c.put(mrect(W, H, cx - hw - 12, y0 - 4, cx + hw + 12, y0 + 10), 0.85, ol=2)
    yb = base - th * 1.15 - (tiers - 2) * th
    cyl(cx - 110, cx + 110, yb, yb - th * 0.9, 0.35, 0.95)
    for k in range(8):
        xa = cx - 100 + k * 26
        c.put(mrect(W, H, xa, yb - th * 0.9 + 14, xa + 14, yb - 12), 0.1, cover=False)
    c.put(mrect(W, H, cx - 125, yb - th * 0.9 - 8, cx + 125, yb - th * 0.9 + 8), 0.8, ol=2)
    # cap + bell dome
    c.put(mpoly(W, H, [(cx - 95, yb - th * 0.9 - 8), (cx - 60, yb - th * 1.4), (cx, yb - th * 1.65), (cx + 60, yb - th * 1.4), (cx + 95, yb - th * 0.9 - 8)]), 0.55, red=0.7, ol=3)
    # door
    c.put(mrect(W, H, cx - 28, base - 100, cx + 28, base), 0.1)
    # shear: lean to the right, pivot at base
    M = np.float32([[1, -0.13, 0.13 * base], [0, 1, 0]])
    c.tone = cv2.warpAffine(c.tone, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=1)
    c.red = cv2.warpAffine(c.red, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=1)
    c.cover = cv2.warpAffine(c.cover, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=0)
    # ground
    c.put(mell(W, H, 480, base + 8, 380, 36), 0.5, red=0.7, ol=3)
    return c.finish('pisa.webp', long=1500, cell=7.0)

def abacus():
    W, H = 1500, 1100; c = Cv(W, H, 211); rng = np.random.default_rng(211)
    fx0, fy0, fx1, fy1 = 90, 90, 1410, 1010
    c.put(mrect(W, H, fx0, fy0, fx1, fy1, 20), 0.34, ol=3)
    c.put(mrect(W, H, fx0 + 70, fy0 + 70, fx1 - 70, fy1 - 70, 6), 0.92, ol=3)
    rows = 8
    gap = (fy1 - fy0 - 140) / rows
    for r in range(rows):
        y = fy0 + 70 + gap * (r + 0.5)
        c.put(mrect(W, H, fx0 + 70, y - 5, fx1 - 70, y + 5), 0.12)
        nl = int(rng.integers(2, 8)); total = 10
        # beads: left cluster nl, right cluster 10-nl... keep 9 beads per rod
        nb = 9; nl = int(rng.integers(2, 8))
        for k in range(nb):
            x = (fx0 + 105 + k * 66) if k < nl else (fx1 - 105 - (nb - 1 - k) * 66)
            R = 34
            sp = c.sph(x, y, R, 0.15, 1.0)
            c.put(mell(W, H, x, y, 32, R - 4), np.where(True, sp, 1), red=np.where(sp < 0.55, 0.55, 0.8) if r % 2 == 0 else None, ol=2)
    return c.finish('abacus.webp', long=1500, cell=7.0)

def pocket_watch():
    W, H = 1200, 1700; c = Cv(W, H, 212); cx, cy, R = 600, 1000, 480
    # chain: sag curve from the bow
    ch = [(cx - 40, 490), (cx - 150, 340), (cx - 330, 220), (cx - 500, 260), (cx - 520, 420), (cx - 420, 460), (cx - 380, 360)]
    sp = spline(ch, 12)
    for i in range(0, len(sp), 6):
        x, y = sp[i]
        c.put(mell(W, H, x, y, 24, 14, math.degrees(math.atan2(sp[min(i + 1, len(sp) - 1)][1] - sp[i][1], sp[min(i + 1, len(sp) - 1)][0] - sp[i][0]))), 0.45, ol=3)
    # bow ring
    ring = np.clip(mell(W, H, cx, 440, 120, 120) - mell(W, H, cx, 440, 84, 84), 0, 1)
    c.put(ring, 0.3, ol=2)
    c.put(mrect(W, H, cx - 40, 480, cx + 40, 560, 8), 0.4, ol=3)
    # case
    d = np.hypot(c.X - cx, c.Y - cy)
    c.put(mell(W, H, cx, cy, R, R), 0.25 + 0.55 * np.clip(np.cos(np.arctan2(c.Y - cy, c.X - cx) + 2.3), 0, 1) ** 2, ol=4)
    c.put(mell(W, H, cx, cy, R - 46, R - 46), 0.97, ol=3)
    # ticks
    for k in range(60):
        a = k * math.pi / 30
        l = 36 if k % 5 == 0 else 14
        w = 10 if k % 5 == 0 else 4
        p = (cx + (R - 62) * math.cos(a), cy + (R - 62) * math.sin(a)); q = (cx + (R - 62 - l) * math.cos(a), cy + (R - 62 - l) * math.sin(a))
        c.put(mline(W, H, p, q, w), 0.08, cover=False)
    for k, s in ((0, '12'), (3, '3'), (6, '6'), (9, '9')):
        pass
    # digits via Hershey strokes
    dg = np.zeros((H, W), np.uint8)
    for k in range(1, 13):
        a = k * math.pi / 6 - math.pi / 2
        s = str(k); sc = 2.6
        (tw, th_), _ = cv2.getTextSize(s, cv2.FONT_HERSHEY_DUPLEX, sc, 5)
        x = int(cx + (R - 150) * math.cos(a) - tw / 2); y = int(cy + (R - 150) * math.sin(a) + th_ / 2)
        cv2.putText(dg, s, (x, y), cv2.FONT_HERSHEY_DUPLEX, sc, 255, 6, cv2.LINE_AA)
    c.put(dg.astype(np.float32) / 255, 0.08, cover=False)
    # red inner ring (second hand track)
    rr = np.clip(mell(W, H, cx, cy, 120, 120) - mell(W, H, cx, cy, 108, 108), 0, 1)
    c.put(rr, 0.8, red=0.4, cover=False)
    # hands: 10:10
    for ang, L, w in ((-math.pi / 2 - 0.6, 230, 22), (-math.pi / 2 + 0.35, 330, 14)):
        pts = [(cx, cy), (cx + L * math.cos(ang), cy + L * math.sin(ang))]
        c.put(mline(W, H, pts[0], pts[1], w), 0.1, cover=False)
    c.put(mline(W, H, (cx, cy), (cx + 150 * math.cos(2.6), cy + 150 * math.sin(2.6)), 6), 0.7, red=0.35, cover=False)
    c.put(mell(W, H, cx, cy, 26, 26), 0.05, cover=False)
    # glass glare
    c.put(np.clip(mell(W, H, cx - 140, cy - 160, 170, 80, -40) * 0.5, 0, 1) * (d < R - 60), 1.0, cover=False)
    return c.finish('pocket-watch.webp', long=1700, cell=7.0)

def calculator():
    W, H = 900, 1400; c = Cv(W, H, 213)
    body = mrect(W, H, 80, 60, 820, 1340, 60)
    c.put(body, 0.3 + 0.5 * np.clip((c.X - 80) / 740, 0, 1) * 0.0 + 0.0, ol=4)
    c.put(mrect(W, H, 95, 75, 805, 1325, 52), 0.5 + 0.1 * (c.Y / H), cover=False)
    # solar strip
    c.put(mrect(W, H, 560, 120, 770, 160, 8), 0.12, ol=2)
    for k in range(4):
        c.put(mline(W, H, (610 + k * 50, 124), (610 + k * 50, 156), 3), 0.7, cover=False)
    # screen
    c.put(mrect(W, H, 130, 190, 770, 410, 18), 0.92, red=0.85, ol=4)
    segs = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}
    def digit(x, y, ch, w=62, h=120, t=13):
        S = {'a': [(x + t, y), (x + w - t, y), (x + w - 2 * t, y + t), (x + 2 * t, y + t)],
             'g': [(x + t, y + h / 2), (x + 2 * t, y + h / 2 - t / 2), (x + w - 2 * t, y + h / 2 - t / 2), (x + w - t, y + h / 2), (x + w - 2 * t, y + h / 2 + t / 2), (x + 2 * t, y + h / 2 + t / 2)],
             'd': [(x + 2 * t, y + h - t), (x + w - 2 * t, y + h - t), (x + w - t, y + h), (x + t, y + h)],
             'f': [(x, y + t), (x + t, y + 2 * t), (x + t, y + h / 2 - t), (x, y + h / 2)], 'b': [(x + w, y + t), (x + w, y + h / 2), (x + w - t, y + h / 2 - t), (x + w - t, y + 2 * t)],
             'e': [(x, y + h / 2), (x + t, y + h / 2 + t), (x + t, y + h - 2 * t), (x, y + h - t)], 'c': [(x + w, y + h / 2), (x + w, y + h - t), (x + w - t, y + h - 2 * t), (x + w - t, y + h / 2 + t)]}
        for s in segs[ch]:
            c.put(mpoly(W, H, S[s]), 0.1, cover=False)
    for k, ch in enumerate('121000'):
        digit(215 + k * 88, 250, ch)
    # keys 4 x 5
    kx0, ky0, kw, kh, gx, gy = 135, 470, 135, 120, 20, 28
    for r in range(5):
        for k in range(4):
            x = kx0 + k * (kw + gx); y = ky0 + r * (kh + gy)
            isop = k == 3; iseq = (r == 4 and k == 3)
            tone = 0.2 if isop else 0.9
            c.put(mrect(W, H, x, y + 10, x + kw, y + kh + 10, 18), 0.15, ol=0)
            c.put(mrect(W, H, x, y, x + kw, y + kh, 18), np.clip((0.35 if isop else 0.95) - 0.08 * (c.Y - y) / kh, 0, 1), red=0.5 if iseq else None, ol=3)
            cxk, cyk = x + kw / 2, y + kh / 2
            col = 0.9 if isop else 0.1
            if isop and r < 4:
                if r == 0: c.put(mline(W, H, (cxk - 18, cyk), (cxk + 18, cyk), 7), col, cover=False)
                if r == 1:
                    c.put(mline(W, H, (cxk - 18, cyk), (cxk + 18, cyk), 7), col, cover=False); c.put(mline(W, H, (cxk, cyk - 18), (cxk, cyk + 18), 7), col, cover=False)
                if r == 2:
                    c.put(mline(W, H, (cxk - 14, cyk - 14), (cxk + 14, cyk + 14), 7), col, cover=False); c.put(mline(W, H, (cxk + 14, cyk - 14), (cxk - 14, cyk + 14), 7), col, cover=False)
                if r == 3:
                    c.put(mline(W, H, (cxk - 18, cyk), (cxk + 18, cyk), 7), col, cover=False); c.put(mell(W, H, cxk, cyk - 20, 5, 5), col, cover=False); c.put(mell(W, H, cxk, cyk + 20, 5, 5), col, cover=False)
            elif iseq:
                c.put(mline(W, H, (cxk - 20, cyk - 8), (cxk + 20, cyk - 8), 7), 0.95, cover=False); c.put(mline(W, H, (cxk - 20, cyk + 10), (cxk + 20, cyk + 10), 7), 0.95, cover=False)
            else:
                n = (r * 3 + k) % 9 + 1
                dg = np.zeros((H, W), np.uint8)
                s = str(n if r < 4 else (0 if k else 0)) if k < 3 else ''
                if s:
                    (tw, th_), _ = cv2.getTextSize(s, cv2.FONT_HERSHEY_DUPLEX, 2.0, 5)
                    cv2.putText(dg, s, (int(cxk - tw / 2), int(cyk + th_ / 2)), cv2.FONT_HERSHEY_DUPLEX, 2.0, 255, 5, cv2.LINE_AA)
                    c.put(dg.astype(np.float32) / 255, 0.1, cover=False)
    return c.finish('calculator.webp', long=1400, cell=7.0)

ALL = dict(coins=coins, bank=bank, amphitheatre=amphitheatre, ball_bounce=ball_bounce, bacteria=bacteria, chessboard=chessboard,
           dominoes=dominoes, nautilus=nautilus, pinecone=pinecone, pisa=pisa, abacus=abacus, pocket_watch=pocket_watch, calculator=calculator)
if __name__ == '__main__':
    for n in (sys.argv[1:] or ALL):
        print(n, ALL[n]())
