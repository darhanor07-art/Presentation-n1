"""traffic-light.webp - dark housing, red/yellow/green lamps with 45deg halftone shading (newscollage.halftone). seed=101"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *

W, H = 900, 1500; SEED = 101
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
cx = W / 2
def rr(x0, y0, x1, y1, r):
    dx = np.maximum(np.maximum(x0 + r - X, X - (x1 - r)), 0); dy = np.maximum(np.maximum(y0 + r - Y, Y - (y1 - r)), 0)
    return np.clip(r - np.hypot(dx, dy) + 0.5, 0, 1)
pole = rr(cx - 36, 1100, cx + 36, H - 20, 14)
house = rr(180, 60, 720, 1180, 70)
lamps = [(300, '#B65255'), (620, '#C9BE2E'), (940, '#6D9468')]
rgb = paper_fibres(H, W, SEED, PAPER)
# housing: halftone of dark tone with highlight on the left edge
ht = 0.12 + 0.30 * np.clip(1 - (X - 190) / 120, 0, 1) ** 2 * house
cov = halftone(np.clip(ht, 0, 1), cell=7.0, angle=45, rough=0.1, seed=SEED, gain=0.6)
rgb_h = hexc(INK) * cov[..., None] + paper_fibres(H, W, SEED + 1, '#3A3938') * (1 - cov[..., None])
rgb = np.where(house[..., None] > 0.5, rgb_h, rgb)
pt = 0.30 + 0.25 * np.clip(1 - np.abs(X - cx + 10) / 30, 0, 1)
covp = halftone(pt, cell=7.0, angle=45, rough=0.1, seed=SEED + 2, gain=0.6)
rgb = np.where(pole[..., None] > 0.5, paper_fibres(H, W, SEED + 3, PAPER) * (1 - covp[..., None]) + hexc(INK) * covp[..., None], rgb)
mask = np.maximum(house, pole)
for i, (ly, col) in enumerate(lamps):
    d = np.hypot(X - cx, Y - ly)
    lamp = np.clip(105 - d + 0.5, 0, 1)
    # visor hood above the lamp
    hood = np.clip(((d < 138) & (Y < ly - 60 + 0.0) & (d > 95)).astype(np.float32) , 0, 1)
    lit = i == 0
    base = hexc(col) if lit else hexc(col) * 0.45 + hexc(INK) * 0.55
    tone_l = 0.55 + 0.35 * np.clip(1 - d / 105, 0, 1) ** 0.8 - 0.28 * np.clip(((X - cx) * 0.5 + (Y - ly) * 0.85) / 105, 0, 1)
    if not lit:
        tone_l = tone_l * 0.55
    cv_ = halftone(np.clip(tone_l, 0, 1), cell=7.0, angle=45, rough=0.1, seed=SEED + 10 + i, gain=0.5)
    lamp_rgb = base * (1 - 0.0) * (1 - 0.65 * cv_[..., None]) + hexc(INK) * 0.65 * cv_[..., None]
    if lit:
        lamp_rgb = np.clip(lamp_rgb * 1.15 + 0.03, 0, 1)
    hl = np.exp(-(((X - (cx - 38)) ** 2 + (Y - (ly - 42)) ** 2) / (2 * 14 ** 2))) * (0.7 if lit else 0.25)
    lamp_rgb = lamp_rgb * (1 - hl[..., None]) + hexc(WHITE) * hl[..., None]
    rgb = rgb * (1 - lamp[..., None]) + lamp_rgb * lamp[..., None]
    rim_l = np.clip(lamp - np.clip(98 - d + 0.5, 0, 1), 0, 1)
    rgb = rgb * (1 - 0.8 * rim_l[..., None]) + hexc('#3A3938') * 0.8 * rim_l[..., None]
    rgb = np.where(hood[..., None] > 0, hexc('#2A2A29'), rgb)
mask = jag_mask(mask, SEED + 20, 0.25)
alpha, rim = rim_alpha(mask, 5)
rgb = rgb * (1 - rim[..., None]) + hexc(WHITE) * rim[..., None]
size, _ = save_cutout(rgb, alpha, 'traffic-light.webp', long=1500, margin=8)
print('traffic', size)
