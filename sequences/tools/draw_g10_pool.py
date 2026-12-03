"""Grade-10 background pool + foreground props: newsprint-1..4 graph-paper map ledger coffee-ring kraft-strip pascal-paper
pencil ruler paper-sheet paperclip sticky-blank. Procedural (numpy/cv2 + newscollage.halftone), no text. usage: [names...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from g10kit import *

def save_rgb(rgb, alpha, name, long=1400, rim_px=5, q=80):
    a, rim = rim_alpha(alpha, rim_px) if rim_px else (alpha, 0 * alpha)
    rgb = rgb * (1 - rim[..., None]) + hexc(WHITE) * rim[..., None]
    return save_cutout(rgb, a if rim_px else alpha, name, long=long, margin=4, q=q)[0]

def photo(kind, w, h, seed):
    rng = np.random.default_rng(seed)
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    n = noise2d(h, w, max(w, h) / 4, 3, seed)
    t = 0.55 + 0.35 * (n - 0.5) * 2
    if kind == 'portrait':
        t = np.clip(0.8 - 0.25 * Y / h + 0.2 * (n - 0.5), 0, 1)
        sh = 1 - np.clip(np.hypot((X - w * .5) / (w * .42), (Y - h * 1.05) / (h * .38)), 0, 1) ** 4
        t = np.where(np.hypot((X - w * .5) / (w * .42), (Y - h * 1.05) / (h * .38)) < 1, 0.12 + 0.15 * (X / w), t)
        hd = np.hypot((X - w * .5) / (w * .17), (Y - h * .4) / (h * .24))
        t = np.where(hd < 1, 0.4 + 0.35 * (1 - hd) * 0 + 0.25 * (X / w - 0.3) + 0.1 * hd, t)
    elif kind == 'landscape':
        t = np.clip(0.95 - 0.35 * Y / h, 0, 1)
        t = np.where(np.hypot(X - w * .7, Y - h * .28) < h * .1, 1.0, t)
        r1 = h * .55 + np.sin(X / w * 9 + seed) * h * .05 + np.sin(X / w * 23) * h * .02
        r2 = h * .72 + np.sin(X / w * 6 + 2 + seed) * h * .06
        t = np.where(Y > r1, 0.38 + 0.2 * (n - .5), t); t = np.where(Y > r2, 0.12 + 0.1 * (n - .5), t)
    elif kind == 'crowd':
        t = np.clip(0.65 + 0.3 * (n - .5), 0, 1)
        for i in range(260):
            x, y, r = rng.random() * w, h * (0.25 + 0.8 * rng.random() ** 0.7), rng.uniform(.018, .04) * w
            m = np.zeros((h, w), np.uint8); cv2.circle(m, (int(x), int(y)), int(r), 255, -1, cv2.LINE_AA)
            t = np.where(m > 127, 0.12 + 0.25 * rng.random(), t)
    elif kind == 'building':
        t = np.clip(0.92 - 0.3 * Y / h, 0, 1)
        x = 0
        while x < w:
            bw = rng.uniform(.08, .2) * w; bh = rng.uniform(.3, .85) * h
            m = mrect(w, h, x, h - bh, x + bw, h)
            t = np.where(m > .5, 0.22 + 0.2 * rng.random(), t)
            for wy in np.arange(h - bh + 18, h - 10, 26):
                for wx in np.arange(x + 10, x + bw - 14, 22):
                    if rng.random() < .6: t[int(wy):int(wy) + 12, int(wx):int(wx) + 10] = 0.85
            x += bw + 4
    elif kind == 'chart':
        t = np.full((h, w), 0.92, np.float32)
        k = 7
        for i in range(k):
            bh = h * (0.12 + 0.8 * (i / k) ** 2)
            t[int(h - bh):int(h * .96), int(w * (0.06 + i * .13)):int(w * (0.06 + i * .13 + .09))] = 0.15
    else:
        t = np.clip(0.5 + 0.9 * (n - .5) * 2, 0, 1)
    vig = np.clip(np.hypot((X - w / 2) / (w * .75), (Y - h / 2) / (h * .75)), 0, 1)
    return np.clip(t - 0.18 * vig ** 2, 0, 1).astype(np.float32)

def textcols(rgb, x0, x1, y0, y1, rng, ink=INK, a=0.78):
    """column of text-like bars (no letters)"""
    y = y0
    H, W = rgb.shape[:2]
    while y < y1 - 8:
        if rng.random() < 0.09:
            y += 14; continue
        ln = rng.integers(1, 7)
        for k in range(ln):
            if y > y1 - 8: break
            L = (x1 - x0) * (1 if k < ln - 1 else rng.uniform(.2, .8))
            rgb[int(y):int(y) + 5, int(x0):int(x0 + L)] = rgb[int(y):int(y) + 5, int(x0):int(x0 + L)] * (1 - a) + hexc(ink) * a
            y += 12
        y += 8
    return rgb

def newsprint(name, W, H, seed, base):
    rng = np.random.default_rng(seed)
    pr = paper_fibres(H, W, seed + 2, base)
    # yellowed stains
    st = noise2d(H, W, 200, 3, seed + 9)
    pr = pr * (1 - 0.1 * st[..., None] * np.array([0.0, 0.5, 1.0]))
    tone = np.ones((H, W), np.float32); box_mask = np.zeros((H, W), np.float32)
    m = 50; ncol = int(rng.integers(4, 7)); colw = (W - 2 * m - (ncol - 1) * 22) / ncol
    headh = int(rng.integers(120, 190))
    photos = []; kinds = ['portrait', 'landscape', 'crowd', 'building', 'chart', 'blobs']
    occ = np.zeros((ncol, 3), bool)  # coarse grid rows
    ytop = m + headh + 40; rowh = (H - m - ytop) / 3
    for _ in range(int(rng.integers(2, 4))):
        c0 = int(rng.integers(0, ncol - 1)); span = int(rng.integers(1, min(3, ncol - c0) + 1)); r0 = int(rng.integers(0, 3)); rs = int(rng.integers(1, 3 - r0 + 1))
        if occ[c0:c0 + span, r0:r0 + rs].any(): continue
        occ[c0:c0 + span, r0:r0 + rs] = True
        x0 = m + c0 * (colw + 22); x1 = x0 + span * colw + (span - 1) * 22; y0 = ytop + r0 * rowh; y1 = y0 + rs * rowh - 30
        photos.append((int(x0), int(y0), int(x1), int(y1), kinds[int(rng.integers(0, len(kinds)))]))
    for (x0, y0, x1, y1, k) in photos:
        tone[y0:y1, x0:x1] = photo(k, x1 - x0, y1 - y0, int(rng.integers(1, 9999)))
        box_mask[y0:y1, x0:x1] = 1
    cov = halftone(tone, cell=float(rng.choice([6.0, 7.0, 8.0])), angle=45, rough=0.12, seed=seed, gain=0.6) * box_mask
    rgb = pr * (1 - cov[..., None]) + hexc(INK) * cov[..., None] * 0.95
    # text columns in free cells + caption bars
    for c in range(ncol):
        x0 = m + c * (colw + 22); x1 = x0 + colw
        for r in range(3):
            y0 = ytop + r * rowh; y1 = y0 + rowh - 14
            free = not occ[c, r]
            if free: rgb = textcols(rgb, x0, x1, y0, y1, rng)
            if not free: pass
        if c < ncol - 1:
            rgb[m + headh + 20:H - m, int(x1 + 10):int(x1 + 12)] = rgb[m + headh + 20:H - m, int(x1 + 10):int(x1 + 12)] * 0.5 + hexc(INK) * 0.5 * 0.7
    for (x0, y0, x1, y1, k) in photos:   # caption bars + frame
        rgb[y1 + 6:y1 + 11, x0:x1] = rgb[y1 + 6:y1 + 11, x0:x1] * .3 + hexc(INK) * .7
        rgb[y0 - 2:y0, x0:x1] = hexc(INK) * .85; rgb[y1:y1 + 2, x0:x1] = hexc(INK) * .85
        rgb[y0:y1, x0 - 2:x0] = hexc(INK) * .85; rgb[y0:y1, x1:x1 + 2] = hexc(INK) * .85
    # headline: thick bars, red block, rule
    hw = W - 2 * m
    bw = int(hw * rng.uniform(.55, .8))
    rgb[m:m + int(headh * .5), m:m + bw] = rgb[m:m + int(headh * .5), m:m + bw] * .12 + hexc(INK) * .88
    rgb[m + int(headh * .6):m + int(headh * .8), m:m + int(bw * .72)] = hexc(INK) * .8 + rgb[m + int(headh * .6):m + int(headh * .8), m:m + int(bw * .72)] * .2
    rgb[m:m + headh, m + bw + 24:W - m] = rgb[m:m + headh, m + bw + 24:W - m] * .08 + hexc(RED) * .92
    for k in range(4):
        yy = m + 24 + k * 24
        rgb[yy:yy + 8, m + bw + 44:W - m - 20] = hexc(WHITE) * .7 + rgb[yy:yy + 8, m + bw + 44:W - m - 20] * .3
    rgb[m + headh + 8:m + headh + 12, m:W - m] = hexc(INK) * .9
    rgb[m + headh + 16:m + headh + 18, m:W - m] = hexc(INK) * .9
    # fold line + ink fibres
    fx = int(W * rng.uniform(.4, .6)); rgb[:, fx:fx + 3] *= 0.9; rgb[:, fx + 3:fx + 7] *= 1.0
    rgb = np.clip(rgb * (0.95 + 0.1 * noise2d(H, W, 3, 1, seed + 5))[..., None], 0, 1)
    alpha = torn_mask(W, H, seed, inset=30)
    return save_rgb(rgb, alpha, name, q=78)

def graph_paper():
    W, H = 1500, 1100; seed = 301; rng = np.random.default_rng(seed)
    rgb = paper_fibres(H, W, seed, '#E9E4D8')
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    for step, a in ((10, 0.22), (50, 0.5)):
        gx = (X % step) < 1.4; gy = (Y % step) < 1.4
        rgb = solid_over(rgb, (gx | gy).astype(np.float32), DRED, a * 0.9)
    ox, oy = 110, 980
    rgb = solid_over(rgb, np.maximum(mline(W, H, (ox, 40), (ox, oy + 20), 5), mline(W, H, (ox - 20, oy), (W - 60, oy), 5)), INK, 0.9)
    for k in range(1, 12):
        rgb = solid_over(rgb, mline(W, H, (ox + k * 110, oy - 8), (ox + k * 110, oy + 10), 3), INK, .8)
    pts = [(ox + k * 110, oy - 6 * 2 ** k * 1.0 * 1.0) for k in range(0, 11)]
    xs = np.linspace(0, 10, 120); curve = [(ox + x * 110, oy - 12 * 2 ** x * 0.95) for x in xs if oy - 12 * 2 ** x * .95 > 50]
    rgb = solid_over(rgb, mpath(W, H, curve, 8), RED, 0.95)
    for k in range(0, 9):
        px, py = ox + k * 110, oy - 12 * 2 ** k * .95
        if py > 50: rgb = solid_over(rgb, mell(W, H, px, py, 12, 12), DRED, 1.0)
    line = [(ox, oy - 40), (ox + 1050, oy - 40 - 1050 * 0.55)]
    rgb = solid_over(rgb, mpath(W, H, line, 6), INK, .9)
    for k in range(0, 10):
        px = ox + k * 110; rgb = solid_over(rgb, mrect(W, H, px - 8, oy - 40 - k * 110 * .55 - 8, px + 8, oy - 40 - k * 110 * .55 + 8), INK, 1.0)
    rgb = np.clip(rgb * (0.96 + 0.08 * noise2d(H, W, 3, 1, seed))[..., None], 0, 1)
    return save_rgb(rgb, torn_mask(W, H, seed, 30), 'graph-paper.webp', q=78)

def map_():
    W, H = 1500, 1100; seed = 302
    rgb = paper_fibres(H, W, seed, '#DCCDAF')
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    n = noise2d(H, W, 380, 4, seed) + 0.25 * (np.hypot(X - W / 2, Y - H / 2) / W < .4)
    land = (n > 0.55).astype(np.float32)
    # sea: line hatch near coast, tone elsewhere
    dist = cv2.distanceTransform((land < .5).astype(np.uint8), cv2.DIST_L2, 5)
    sea = (1 - land)
    rgb = solid_over(rgb, sea * np.clip(0.18 + 0.2 * noise2d(H, W, 90, 2, seed + 4), 0, 1), '#6F7F86', 0.5)
    for k in range(1, 6):
        ring = ((np.abs(dist - k * 14) < 1.6) & (land < .5)).astype(np.float32)
        rgb = solid_over(rgb, ring, INK, 0.45 - 0.05 * k)
    rgb = solid_over(rgb, land * np.clip(0.3 * noise2d(H, W, 60, 3, seed + 7), 0, 1), '#B9955F', 0.5)
    cnt = cv2.findContours((land * 255).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]
    cm = np.zeros((H, W), np.uint8); cv2.drawContours(cm, cnt, -1, 255, 4, cv2.LINE_AA)
    rgb = solid_over(rgb, cm.astype(np.float32) / 255, INK, 0.85)
    # inner contour lines (hills)
    for lv, a in ((0.6, .35), (0.65, .35), (0.7, .35)):
        cc = cv2.findContours(((n > lv) * 255).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]
        cm = np.zeros((H, W), np.uint8); cv2.drawContours(cm, cc, -1, 255, 2, cv2.LINE_AA)
        rgb = solid_over(rgb, cm.astype(np.float32) / 255, DRED, a)
    # graticule
    for gx in range(120, W, 250): rgb = solid_over(rgb, mline(W, H, (gx, 0), (gx + 30, H), 2), INK, .3)
    for gy in range(100, H, 220): rgb = solid_over(rgb, mline(W, H, (0, gy), (W, gy - 20), 2), INK, .3)
    # dashed red route
    rt = spline([(180, 800), (420, 620), (640, 700), (860, 480), (1100, 520), (1290, 300)], 20)
    for i in range(0, len(rt) - 4, 8):
        rgb = solid_over(rgb, mpath(W, H, rt[i:i + 5], 7), RED, .95)
    rgb = solid_over(rgb, mell(W, H, 1290, 300, 16, 16), DRED, 1)
    # compass rose (no letters)
    cx, cy = 1260, 880
    rgb = solid_over(rgb, np.clip(mell(W, H, cx, cy, 110, 110) - mell(W, H, cx, cy, 104, 104), 0, 1), INK, .8)
    for ang, L in ((0, 140), (90, 100), (180, 100), (270, 100)):
        a = math.radians(ang - 90); tip = (cx + L * math.cos(a), cy + L * math.sin(a))
        p1 = (cx + 26 * math.cos(a + 1.57), cy + 26 * math.sin(a + 1.57)); p2 = (cx + 26 * math.cos(a - 1.57), cy + 26 * math.sin(a - 1.57))
        rgb = solid_over(rgb, mpoly(W, H, [tip, p1, p2]), RED if ang == 0 else INK, .9)
    rgb = np.clip(rgb * (0.95 + 0.1 * noise2d(H, W, 3, 1, seed))[..., None], 0, 1)
    # folds
    for fx in (W // 3, 2 * W // 3):
        rgb[:, fx:fx + 3] *= 0.86
    rgb[H // 2:H // 2 + 3] *= 0.88
    return save_rgb(rgb, torn_mask(W, H, seed, 30), 'map.webp', q=78)

def ledger():
    W, H = 1300, 1500; seed = 303; rng = np.random.default_rng(seed)
    rgb = paper_fibres(H, W, seed, '#E6E0CC')
    # ruled lines
    for y in range(160, H - 60, 52):
        rgb[y:y + 2] = rgb[y:y + 2] * .55 + hexc('#5C6E85') * .45
    cols = [90, 130, 700, 860, 1020, 1180]
    for x in cols:
        rgb[110:H - 40, x:x + 3] = rgb[110:H - 40, x:x + 3] * .4 + hexc(RED) * .6
    rgb[110:114, 90:W - 60] = hexc(DRED) * .8 + rgb[110:114, 90:W - 60] * .2
    rgb[118:120, 90:W - 60] = hexc(DRED) * .8 + rgb[118:120, 90:W - 60] * .2
    # header bars
    for a, b in zip(cols[1:-1], cols[2:]):
        rgb[50:70, a + 15:b - 15] = rgb[50:70, a + 15:b - 15] * .2 + hexc(INK) * .8
    # digits in cells
    dg = np.zeros((H, W), np.uint8)
    for r, y in enumerate(range(150, H - 100, 52)):
        for ci, (a, b) in enumerate(zip(cols[1:-1], cols[2:])):
            if rng.random() < (0.9 if ci else 0.5):
                s = str(int(rng.integers(1, 9))) + ''.join(str(int(rng.integers(0, 10))) for _ in range(int(rng.integers(1, 6 if ci else 3))))
                if ci: s = s[:-3] + '.' + s[-3:] if len(s) > 4 else s
                (tw, th), _ = cv2.getTextSize(s, cv2.FONT_HERSHEY_SCRIPT_SIMPLEX, 1.0, 2)
                cv2.putText(dg, s, (int(b - 18 - tw), y + 40), cv2.FONT_HERSHEY_SCRIPT_SIMPLEX, 1.0, 255, 2, cv2.LINE_AA)
    rgb = solid_over(rgb, cv2.GaussianBlur(dg.astype(np.float32) / 255, (0, 0), .6), '#1F2A44', .88)
    # red totals underline + binding strip (halftone)
    rgb = solid_over(rgb, mrect(W, H, 600, H - 190, W - 100, H - 186), INK, .9)
    rgb = solid_over(rgb, mrect(W, H, 600, H - 178, W - 100, H - 175), INK, .9)
    strip = np.ones((H, W), np.float32); strip[:, :70] = 0.25 + 0.2 * noise2d(H, 70, 40, 2, seed)
    cov = halftone(strip, cell=6.5, angle=45, seed=seed) * (np.arange(W)[None, :] < 70)
    rgb = rgb * (1 - cov[..., None]) + hexc(INK) * cov[..., None] * .95
    rgb = solid_over(rgb, mell(W, H, 600, 600, 130, 130) * 0.0, INK, 0)
    # coffee-ish stain
    rgb = np.clip(rgb * (0.95 + 0.1 * noise2d(H, W, 3, 1, seed))[..., None], 0, 1)
    return save_rgb(rgb, torn_mask(W, H, seed, 28), 'ledger.webp', q=78)

def coffee_ring():
    W = H = 900; seed = 304
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32); cx = cy = 450
    th = np.arctan2(Y - cy, X - cx); d = np.hypot(X - cx, Y - cy)
    R = 330 + 18 * np.sin(th * 2 + 1) + 10 * np.sin(th * 5) + 24 * (noise2d(H, W, 80, 2, seed) - .5)
    prof = np.exp(-((d - R) / 15.0) ** 2) * (0.5 + 0.5 * noise2d(H, W, 40, 3, seed + 1)) + 0.09 * (d < R)
    prof = np.clip(prof * (0.9 + 0.3 * np.cos(th - 0.8)), 0, 1)
    # splash drops
    rng = np.random.default_rng(seed)
    for i in range(14):
        a = rng.uniform(0, 6.28); rr = rng.uniform(380, 430); r = rng.uniform(4, 14)
        prof = np.maximum(prof, mell(W, H, cx + rr * math.cos(a), cy + rr * math.sin(a), r, r) * 0.55)
    prof = np.clip(prof * np.clip(1.15 - d / 480, 0, 1), 0, 1)
    rgb = np.ones((H, W, 3), np.float32) * hexc('#6B4A2F')
    a = np.clip(prof * 0.8, 0, 1)
    ys, xs = np.where(a > 0.02)
    c = (rgb * 255).astype(np.uint8)
    im = Image.fromarray(np.dstack([c, (a * 255).astype(np.uint8)]), 'RGBA')
    im = im.crop((xs.min() - 6, ys.min() - 6, xs.max() + 6, ys.max() + 6)); im.save(out('coffee-ring.webp'), 'WEBP', quality=80, method=6)
    return im.size

def kraft_strip():
    W, H = 1500, 900; seed = 305
    rgb = np.ones((H, W, 3), np.float32) * hexc('#C9A678')
    fib = noise2d(H, W, 2.0, 2, seed); mt = noise2d(H, W, 90, 3, seed + 1); sk = noise2d(H, W, 1.0, 1, seed + 2)
    rgb = rgb * (1 + 0.1 * (mt - .5) + 0.13 * (fib - .5) + 0.05 * (sk - .5))[..., None]
    # horizontal grain streaks
    streak = noise2d(H, W, 1.0, 1, seed + 3); streak = cv2.GaussianBlur(streak, (0, 0), 1) * 0 + cv2.blur(np.random.default_rng(seed).random((H, W)).astype(np.float32), (45, 1))
    rgb = rgb * (0.94 + 0.12 * streak)[..., None]
    alpha = np.zeros((H, W), np.float32)
    def strip(y0, y1, ang, jseed):
        pts = rot_pts([(20, y0), (W - 20, y0), (W - 20, y1), (20, y1)], W / 2, H / 2, ang)
        return jag_mask(mpoly(W, H, pts), jseed, 1.2)
    s1 = strip(120, 380, -4, 11); s2 = strip(470, 760, 3, 12)
    alpha = np.maximum(s1, s2)
    # darker second strip + halftone stripes printed on first
    rgb = rgb * (1 - 0.12 * s2[..., None] * 0) 
    tone = np.ones((H, W), np.float32)
    band = np.sin(np.clip((np.arange(W)[None, :] + np.arange(H)[:, None]) / 38.0, 0, 1e9)) > 0
    tone = np.where(band & (s1 > .5) & (np.abs(np.arange(H)[:, None] - 250) < 40 + 0 * np.arange(W)[None, :]), 0.3, 1.0).astype(np.float32)
    cov = halftone(tone, cell=7.0, angle=45, seed=seed) * s1
    rgb = rgb * (1 - cov[..., None]) + hexc(INK) * cov[..., None] * 0.9
    # red stripe on 2nd
    rb = (np.abs(np.arange(H)[:, None] - 615) < 28).astype(np.float32) * s2
    rgb = solid_over(rgb, rb, RED, 0.8)
    # tape pieces: translucent
    tp = mpoly(W, H, [(560, 40), (700, 60), (730, 520), (590, 540), (610, 300)])
    tp = jag_mask(tp, 13, 1.0)
    tape = np.ones((H, W, 3), np.float32) * hexc('#E8DCA8')
    # use alpha composite for tape: keep kraft visible under it
    rgb = rgb * (1 - 0.55 * tp[..., None]) + tape * 0.55 * tp[..., None]
    alpha = np.maximum(alpha, tp * 0.85)
    return save_rgb(rgb, alpha, 'kraft-strip.webp', rim_px=3, q=78)

def pascal_paper():
    W, H = 1500, 1300; seed = 306
    rgb = paper_fibres(H, W, seed, '#E2D4B6')
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    rgb = solid_over(rgb, np.clip(noise2d(H, W, 180, 3, seed) - 0.45, 0, 1) * 1.6, '#B8946A', 0.5)
    ed = np.clip(np.minimum(np.minimum(X, W - X), np.minimum(Y, H - Y)) / 160, 0, 1)
    rgb = rgb * (0.78 + 0.22 * ed[..., None])
    cw = 136; ch = 120; rows = 6
    for r in range(rows):
        for k in range(r + 1):
            cx = W / 2 + (k - r / 2) * (cw + 12); cy = 190 + r * (ch + 24)
            m = mrect(W, H, cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2, 22)
            m2 = mrect(W, H, cx - cw / 2 + 5, cy - ch / 2 + 5, cx + cw / 2 - 5, cy + ch / 2 - 5, 18)
            rgb = solid_over(rgb, np.clip(m - m2, 0, 1), INK, .85)
            rgb = solid_over(rgb, m2, '#EFE6CF', 0.35)
    # red guide dots left/right of triangle edges
    rgb = np.clip(rgb * (0.95 + 0.1 * noise2d(H, W, 3, 1, seed))[..., None], 0, 1)
    return save_rgb(rgb, torn_mask(W, H, seed, 30, amp=1.1), 'pascal-paper.webp', q=78)

def pencil():
    W, H = 1500, 170; c = Cv(W, H, 307); cy = 85
    x0, x1, tip = 60, 1170, 1440
    # body hexagonal: 3 facets
    c.put(mrect(W, H, 300, cy - 66, x1, cy - 22), 0.82, red=0.45)
    c.put(mrect(W, H, 300, cy - 22, x1, cy + 22), 0.6, red=0.7)
    c.put(mrect(W, H, 300, cy + 22, x1, cy + 66), 0.3, red=0.55)
    c.put(mrect(W, H, 300, cy - 66, x1, cy + 66), c.tone[:, 600:601].repeat(W, 1) * 0 + c.tone, ol=3)
    # ferrule
    c.put(mrect(W, H, 200, cy - 66, 300, cy + 66), np.where(((c.X // 8) % 2 == 0), 0.7, 0.45) * (1 - 0.4 * np.abs(c.Y - cy) / 66), ol=3)
    # eraser
    c.put(mrect(W, H, x0, cy - 62, 200, cy + 62, 26), 0.78 - 0.25 * np.abs(c.Y - cy) / 62, red=0.55, ol=3)
    # wood cone
    c.put(mpoly(W, H, [(x1, cy - 66), (x1 + 190, cy - 20), (x1 + 190, cy + 20), (x1, cy + 66)]), 0.88 - 0.4 * (c.Y - cy + 66) / 132, ol=3)
    c.put(mpoly(W, H, [(x1 + 190, cy - 21), (tip, cy), (x1 + 190, cy + 21)]), 0.1, ol=2)
    return c.finish('pencil.webp', long=1500, cell=6.5, rim_px=4)

def ruler():
    W, H = 1500, 230; seed = 308
    rgb = paper_fibres(H, W, seed, '#EBDDB8')
    rgb = rgb * (1 - 0.1 * noise2d(H, W, 30, 3, seed)[..., None] * np.array([0, .6, 1.2]))
    rgb = np.clip(rgb, 0, 1)
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    rgb = rgb * (0.88 + 0.12 * np.clip(1 - Y / H * 0.6, 0, 1))[..., None]
    x0 = 50; mm = 7.0
    for k in range(0, 201):
        x = x0 + k * mm
        if x > W - 30: break
        L = 70 if k % 10 == 0 else (48 if k % 5 == 0 else 28)
        rgb = solid_over(rgb, mrect(W, H, x - 1, 0, x + 1.4, L), INK, .9)
        if k % 10 == 0 and k > 0:
            s = str(k // 10); (tw, th), _ = cv2.getTextSize(s, cv2.FONT_HERSHEY_DUPLEX, 1.1, 2)
            dg = np.zeros((H, W), np.uint8); cv2.putText(dg, s, (int(x - tw / 2), 130), cv2.FONT_HERSHEY_DUPLEX, 1.1, 255, 2, cv2.LINE_AA)
            rgb = solid_over(rgb, dg.astype(np.float32) / 255, INK, .9)
    rgb = solid_over(rgb, mrect(W, H, 0, H - 14, W, H), '#6B5A3D', .6)
    alpha = jag_mask(mrect(W, H, 12, 6, W - 12, H - 6), 308, 0.3)
    return save_rgb(rgb, alpha, 'ruler.webp', rim_px=4, q=82)

def paper_sheet():
    W, H = 1200, 1600; seed = 309
    rgb = paper_fibres(H, W, seed, '#F1EFEA')
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    # soft folds (two horizontal creases) + corner curl shade
    for fy in (H / 3, 2 * H / 3):
        rgb = rgb * (1 - 0.07 * np.exp(-((Y - fy) / 6) ** 2) + 0.03 * np.exp(-((Y - fy - 14) / 20) ** 2))[..., None]
    rgb = rgb * (0.94 + 0.06 * np.clip(1 - np.hypot(X / W - .35, Y / H - .3), 0, 1))[..., None]
    curl = np.clip(1 - (np.hypot(W - X, H - Y) / 220), 0, 1)
    rgb = rgb * (1 - 0.18 * curl ** 2)[..., None]
    pts = [(14, 10), (W - 10, 16), (W - 16, H - 12), (12, H - 8)]
    alpha = mpoly(W, H, pts)
    # curled bottom-right corner cut
    alpha = alpha * (1 - mpoly(W, H, [(W - 150, H), (W, H - 150), (W, H)]))
    flap = mpoly(W, H, [(W - 150, H - 12), (W - 12, H - 150), (W - 130, H - 130)])
    rgb = solid_over(rgb, flap, '#D8D3CB', .9)
    alpha = np.maximum(alpha, flap)
    return save_rgb(rgb, alpha, 'paper-sheet.webp', long=1600, rim_px=0, q=82)

def paperclip():
    W, H = 640, 1300; c = Cv(W, H, 310)
    # wire path of a gem clip
    pts = [(420, 330), (420, 1000), (340, 1100), (220, 1100), (140, 1000), (140, 230), (260, 110), (380, 110), (470, 220),
           (470, 1010), (390, 1210), (250, 1210), (180, 1140)]
    pts2 = [(250, 330)] + [(250, 330)]
    path = [(420, 960), (420, 1000)]
    outer = spline([(420, 330), (420, 1040), (330, 1130), (230, 1130), (150, 1040), (150, 230), (250, 130), (350, 130), (440, 220), (440, 230)], 14)
    inner = spline([(290, 330), (290, 920), (330, 970), (370, 920), (370, 260)], 14)
    # build one continuous wire: inner loop -> outer loops
    wire = spline([(300, 330), (300, 900), (340, 940), (380, 900), (380, 250), (310, 190), (240, 250), (240, 1000), (330, 1180), (440, 1100), (470, 1000), (470, 300), (400, 80), (260, 70), (130, 160), (110, 300), (110, 1000)], 14)
    for w, v in ((36, 0.1), (26, 0.45), (12, 0.8)):
        off = (w == 12) * -4
        c.put(mpath(W, H, [(x + off, y + off) for x, y in wire], w), v, cover=(w == 36))
    c.put(mpath(W, H, [(x - 5, y - 5) for x, y in wire], 5), 1.0, cover=False)
    return c.finish('paperclip.webp', long=1300, cell=6.0, rim_px=4)

def sticky_blank():
    W = H = 1000; seed = 311
    rgb = paper_fibres(H, W, seed, '#EBD98D')
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    rgb = rgb * (1 - 0.06 * (Y / H) - 0.04 * noise2d(H, W, 120, 2, seed))[..., None]
    # adhesive strip top, slightly darker
    rgb = solid_over(rgb, np.clip((Y < 120).astype(np.float32) * 1, 0, 1), '#DCC878', .45)
    rgb = solid_over(rgb, ((Y > 118) & (Y < 122)).astype(np.float32), '#C4AE60', .5)
    # curled bottom: gradient darker then lighter at edge
    cv = np.clip((Y - 800) / 200, 0, 1)
    rgb = rgb * (1 - 0.18 * cv ** 1.5)[..., None]
    rgb = rgb * (1 + 0.1 * np.exp(-((Y - 975) / 8) ** 2))[..., None]
    # halftone shadow under curl (printed look)
    t = np.where(cv > 0, 1 - 0.55 * cv ** 2, 1).astype(np.float32)
    cov = halftone(t, cell=6.5, angle=45, seed=seed) * 0.35
    rgb = rgb * (1 - cov[..., None]) + hexc(INK) * cov[..., None] * .5
    m = mpoly(W, H, [(30, 24), (W - 26, 20), (W - 20, H - 40), (W - 120, H - 26), (40, H - 20)])
    rgb = np.clip(rgb, 0, 1)
    return save_rgb(rgb, jag_mask(m, 311, 0.1), 'sticky-blank.webp', long=1000, rim_px=0, q=82)

ALL = {'newsprint-1': lambda: newsprint('newsprint-1.webp', 1400, 1000, 311, '#E4DFD6'),
       'newsprint-2': lambda: newsprint('newsprint-2.webp', 1100, 1400, 322, '#E7E2D0'),
       'newsprint-3': lambda: newsprint('newsprint-3.webp', 1400, 900, 333, '#DDD7CD'),
       'newsprint-4': lambda: newsprint('newsprint-4.webp', 1250, 1250, 344, '#E9E5DB'),
       'graph-paper': graph_paper, 'map': map_, 'ledger': ledger, 'coffee-ring': coffee_ring, 'kraft-strip': kraft_strip,
       'pascal-paper': pascal_paper, 'pencil': pencil, 'ruler': ruler, 'paper-sheet': paper_sheet, 'paperclip': paperclip,
       'sticky-blank': sticky_blank}
if __name__ == '__main__':
    for n in (sys.argv[1:] or ALL):
        print(n, ALL[n]())
