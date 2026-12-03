"""sunflower.webp + sunflower-spirals.json  (newscollage halftone print, Vogel model seeds). seed=7"""
import json, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *
from PIL import ImageDraw

SEED = 7
S = 1600; CX = CY = S / 2
SS = 2
N = 1100; ANG = math.radians(137.508)
RD = 520.0                       # disc radius
c = RD / math.sqrt(N)
rng = np.random.default_rng(SEED)

def seed_pos(n):
    r = c * math.sqrt(n + 0.5); t = n * ANG
    return CX + r * math.cos(t), CY + r * math.sin(t), r, t

T = Image.new('L', (S * SS, S * SS), 0)
d = ImageDraw.Draw(T)

def petal(cx, cy, ang, r0, r1, wid, tone, vein):
    pts = []
    L = r1 - r0
    for i in range(0, 21):
        u = i / 20
        w = wid * math.sin(math.pi * (u ** 0.62)) ** 0.8
        pts.append((u * L, w))
    pts = pts + [(x, -y) for x, y in reversed(pts[1:-1])]
    ca, sa = math.cos(ang), math.sin(ang)
    P = [((cx + (r0 + x) * ca - y * sa) * SS, (cy + (r0 + x) * sa + y * ca) * SS) for x, y in pts]
    d.polygon(P, fill=tone)
    a = (cx + (r0 + L * 0.08) * ca) * SS, (cy + (r0 + L * 0.08) * sa) * SS
    b = (cx + (r0 + L * 0.93) * ca) * SS, (cy + (r0 + L * 0.93) * sa) * SS
    d.line([a, b], fill=vein, width=int(5 * SS))
    for k in (-0.42, 0.42):
        a2 = (cx + (r0 + L * 0.12) * ca - k * wid * sa) * SS, (cy + (r0 + L * 0.12) * sa + k * wid * ca) * SS
        b2 = (cx + (r0 + L * 0.8) * ca - k * wid * 0.55 * sa) * SS, (cy + (r0 + L * 0.8) * sa + k * wid * 0.55 * ca) * SS
        d.line([a2, b2], fill=vein, width=int(2.5 * SS))

NP = 34
for i in range(NP):
    a = (i + 0.5) / NP * 2 * math.pi + rng.normal(0, 0.03)
    petal(CX, CY, a, RD * 0.80, RD * 1.42 + rng.normal(0, 14), 44, 135, 80)
for i in range(NP):
    a = i / NP * 2 * math.pi + rng.normal(0, 0.03)
    petal(CX, CY, a, RD * 0.86, RD * 1.32 + rng.normal(0, 16), 46, 205 + int(rng.integers(-15, 12)), 120)

d.ellipse([(CX - RD - 12) * SS, (CY - RD - 12) * SS, (CX + RD + 12) * SS, (CY + RD + 12) * SS], fill=40)
for n in range(N - 1, -1, -1):
    x, y, r, t = seed_pos(n)
    f = r / RD
    base = 105 + 85 * f ** 1.3 - 30 * math.exp(-(f * 4) ** 2)
    base += rng.normal(0, 7)
    sz = c * 1.77 * 0.52 * (0.55 + 0.45 * min(1, f * 5))
    ang = t
    def ell(cx_, cy_, a_, b_, fill):
        pts = [((cx_ + a_ * math.cos(u) * math.cos(ang) - b_ * math.sin(u) * math.sin(ang)) * SS,
                (cy_ + a_ * math.cos(u) * math.sin(ang) + b_ * math.sin(u) * math.cos(ang)) * SS)
               for u in np.linspace(0, 2 * math.pi, 28)]
        d.polygon(pts, fill=int(np.clip(fill, 0, 255)))
    ell(x, y, sz * 1.08, sz * 0.9, base * 0.55)
    ell(x - 1.5, y - 2, sz * 0.95, sz * 0.78, base)
    ell(x - 3.5, y - 5, sz * 0.5, sz * 0.38, base + 70)

tone = np.asarray(T.resize((S, S), Image.LANCZOS), np.float32) / 255
tone = blur(tone, 0.6)

sil = (tone > 0.04).astype(np.float32)
sil = cv2.morphologyEx(sil, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
sil = jag_mask(sil, SEED + 10, 0.8)
alpha, rim = rim_alpha(sil, 5)

paper = paper_fibres(S, S, SEED + 3, PAPER)
rgb, cov = print_halftone(np.clip(tone * 1.08, 0, 1), paper, INK, cell=7.0, angle=45, seed=SEED)
rgb = rgb * (1 - rim[..., None]) + hexc(WHITE) * rim[..., None]

size, (x0, y0, s) = save_cutout(rgb, alpha, 'sunflower.webp', long=1600, margin=8)
W, H = size

def poly(ns):
    pl = []
    for n in ns:
        x, y, _, _ = seed_pos(n)
        pl.append([round((x - x0) * s, 1), round((y - y0) * s, 1)])
    return pl

sp34 = [poly(range(k, N, 34)) for k in range(34)]
sp55 = [poly(range(k, N, 55)) for k in range(55)]
json.dump({"width": W, "height": H, "cx": round((CX - x0) * s, 1), "cy": round((CY - y0) * s, 1),
           "seeds": N, "spirals34": sp34, "spirals55": sp55},
          open(out('sunflower-spirals.json'), 'w'), separators=(',', ':'))

for fam, col, key in ((sp34, (200, 30, 30), 'CHK'), (sp55, (30, 60, 200), 'CHK55')):
    chk = Image.open(out('sunflower.webp')).convert('RGB')
    dd = ImageDraw.Draw(chk)
    for pl in fam:
        dd.line([tuple(p) for p in pl], fill=col, width=4)
    chk.save(os.environ.get(key, '/tmp/sf-%s.png' % key))
print('sunflower', size)
